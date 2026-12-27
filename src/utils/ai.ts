/**
 * AI Service Layer — 统一接入多种 LLM API
 * 支持 OpenAI / Claude / 自定义端点
 */

import type { ResumeModule } from '../types'

export interface AiConfig {
  provider: 'deepseek' | 'openai' | 'claude' | 'sensenova' | 'agnes' | 'custom'
  apiKey: string
  baseUrl: string
  model: string
  temperature?: number
  maxTokens?: number
  // DeepSeek-V4 深度思考（文档：https://api-docs.deepseek.com/zh-cn/）
  enableThinking?: boolean
  reasoningEffort?: 'low' | 'medium' | 'high'
}

export interface AiMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface AiResponse {
  content: string
  usage?: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
  }
}

// Default configs per provider
const PROVIDER_DEFAULTS: Record<string, Partial<AiConfig>> = {
  deepseek: {
    baseUrl: 'https://api.deepseek.com',
    // 文档：https://api-docs.deepseek.com/zh-cn/ —— deepseek-v4-flash 即最新 DeepSeek-V4-Flash-0731
    model: 'deepseek-v4-flash',
    temperature: 0.7,
    maxTokens: 4096,
    enableThinking: true,
    reasoningEffort: 'high',
  },
  openai: {
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    temperature: 0.7,
    maxTokens: 2000,
  },
  claude: {
    baseUrl: 'https://api.anthropic.com/v1',
    model: 'claude-3-5-sonnet-20241022',
    temperature: 0.7,
    maxTokens: 2000,
  },
  sensenova: {
    baseUrl: 'https://token.sensenova.cn/v1',
    model: 'sensenova-6.7-flash-lite',
    temperature: 0.7,
    maxTokens: 4096,
  },
  agnes: {
    // Agnes 2.5 Flash：OpenAI 兼容 Chat Completions，当前免费（输入/输出 $0/1M）。
    // 文档：https://wiki.agnes-ai.com/llms.txt
    baseUrl: 'https://apihub.agnes-ai.com/v1',
    model: 'agnes-2.5-flash',
    temperature: 0.7,
    maxTokens: 4096,
  },
  custom: {
    baseUrl: '',
    model: '',
    temperature: 0.7,
    maxTokens: 2000,
  },
}

// Load/save AI config from localStorage
const AI_CONFIG_KEY = 'resume-editor-ai-config'

// SenseNova 同源代理前缀（绕过浏览器 CORS preflight）。
// 默认 dev 下走 Vite 代理 /api/sensenova；生产可设 VITE_SENSENOVA_PROXY 指向同源网关。
const SENSENOVA_PROXY = import.meta.env.DEV
  ? (import.meta.env.VITE_SENSENOVA_PROXY || '/api/sensenova')
  : (import.meta.env.VITE_SENSENOVA_PROXY || '')

// Agnes 同源代理前缀（绕过浏览器 CORS preflight，与 SenseNova 同模式）。
// 默认 dev 下走 Vite 代理 /api/agnes；生产可设 VITE_AGNES_PROXY 指向同源网关。
const AGNES_PROXY = import.meta.env.DEV
  ? (import.meta.env.VITE_AGNES_PROXY || '/api/agnes')
  : (import.meta.env.VITE_AGNES_PROXY || '')

/**
 * 解析实际请求的 base URL：
 * - SenseNova / Agnes 且配置了代理前缀、且使用默认官方端点时，改写为同源代理路径（避开 CORS）；
 * - 其余 provider / 用户自定义了 baseUrl / 未配置代理时，使用用户配置的 baseUrl。
 */
function resolveRequestBase(provider: AiConfig['provider'], baseUrl: string): string {
  const isDefaultSensenova = provider === 'sensenova' && baseUrl === PROVIDER_DEFAULTS.sensenova.baseUrl
  if (isDefaultSensenova && SENSENOVA_PROXY) {
    return SENSENOVA_PROXY.replace(/\/+$/, '')
  }
  const isDefaultAgnes = provider === 'agnes' && baseUrl === PROVIDER_DEFAULTS.agnes.baseUrl
  if (isDefaultAgnes && AGNES_PROXY) {
    return AGNES_PROXY.replace(/\/+$/, '')
  }
  return baseUrl.replace(/\/+$/, '')
}

export function loadAiConfig(): AiConfig | null {
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    // 解析失败则回退到下方自动载入逻辑
  }
  // 未配置时：若本地 .env.local 提供了 VITE_AGNES_KEY，自动载入 Agnes 免费默认配置。
  // 注意：仅作为内存默认返回，不写入 localStorage，避免在用户主动保存前泄露 Key。
  const envKey = import.meta.env.VITE_AGNES_KEY
  if (envKey) {
    return { ...getDefaultAiConfig('agnes'), apiKey: String(envKey) }
  }
  return null
}

export function saveAiConfig(config: AiConfig): void {
  localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(config))
}

export function getDefaultAiConfig(provider: AiConfig['provider']): AiConfig {
  return {
    provider,
    apiKey: '',
    ...PROVIDER_DEFAULTS[provider],
  } as AiConfig
}

/**
 * 解析实际生效的 API Key：直接取用户填写的 Key。
 * 项目不内置任何 Key，必须由用户自行申请并填写。
 * 供 UI 校验与请求发送统一复用，避免两处逻辑不一致。
 */
export function resolveApiKey(config: AiConfig): string {
  return config.apiKey
}

/** 是否存在可生效的 Key（即用户已填写） */
export function hasEffectiveKey(config: AiConfig | null | undefined): boolean {
  return !!config && !!resolveApiKey(config)
}

// Core chat completion function
// 传入 onChunk 时启用流式输出（仅 OpenAI 兼容接口生效）
export async function chatCompletion(
  config: AiConfig,
  messages: AiMessage[],
  signal?: AbortSignal,
  onChunk?: (delta: string) => void,
): Promise<AiResponse> {
  // 空 Key 校验：用户未填写时提示先配置
  const effectiveKey = resolveApiKey(config)
  if (!effectiveKey) {
    throw new Error('请先配置 AI API Key')
  }

  if (config.provider === 'claude') {
    return claudeCompletion(config, messages, signal, onChunk)
  }

  // Default: OpenAI-compatible API (works with OpenAI, custom endpoints, etc.)
  return openaiCompletion(config, messages, signal, onChunk)
}

// 构造 OpenAI 兼容请求体；DeepSeek 额外支持深度思考参数（官方文档）
function buildOpenAiBody(
  config: AiConfig,
  messages: AiMessage[],
  stream: boolean,
): string {
  const body: Record<string, unknown> = {
    model: config.model,
    messages,
    temperature: config.temperature ?? 0.7,
    max_tokens: config.maxTokens ?? 2000,
    stream,
  }

  if (config.provider === 'deepseek' && config.enableThinking) {
    body.thinking = { type: 'enabled' }
    body.reasoning_effort = config.reasoningEffort ?? 'high'
  }

  return JSON.stringify(body)
}

async function openaiCompletion(
  config: AiConfig,
  messages: AiMessage[],
  signal?: AbortSignal,
  onChunk?: (delta: string) => void,
): Promise<AiResponse> {
  const apiKey = resolveApiKey(config)
  // SenseNova 浏览器直连会被 CORS preflight 拦截；dev 或部署可经同源代理转发。
  const base = resolveRequestBase(config.provider, config.baseUrl)
  const url = `${base}/chat/completions`
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: buildOpenAiBody(config, messages, !!onChunk),
    signal,
  })

  if (!res.ok) {
    const err = await res.text().catch(() => '')
    throw new Error(`AI API 请求失败 (${res.status}): ${err}`)
  }

  // 非流式：直接返回完整内容
  if (!onChunk) {
    const data = await res.json()
    return {
      content: data.choices?.[0]?.message?.content ?? '',
      usage: data.usage ? {
        promptTokens: data.usage.prompt_tokens,
        completionTokens: data.usage.completion_tokens,
        totalTokens: data.usage.total_tokens,
      } : undefined,
    }
  }

  // 流式：逐块读取 SSE（data: {...}），实时回调 delta
  const reader = res.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let full = ''
  let usage: AiResponse['usage']

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      const t = line.trim()
      if (!t.startsWith('data:')) continue
      const payload = t.slice(5).trim()
      if (payload === '[DONE]') continue
      try {
        const json = JSON.parse(payload)
        const delta: string = json.choices?.[0]?.delta?.content ?? ''
        if (delta) {
          full += delta
          onChunk(delta)
        }
        if (json.usage) usage = json.usage
      } catch {
        // 忽略不完整分片
      }
    }
  }

  return {
    content: full,
    usage: usage ? {
      promptTokens: usage.promptTokens,
      completionTokens: usage.completionTokens,
      totalTokens: usage.totalTokens,
    } : undefined,
  }
}

async function claudeCompletion(
  config: AiConfig,
  messages: AiMessage[],
  signal?: AbortSignal,
  _onChunk?: (delta: string) => void,
): Promise<AiResponse> {
  const url = `${config.baseUrl.replace(/\/+$/, '')}/messages`

  // Extract system message
  const systemMsg = messages.find(m => m.role === 'system')
  const chatMessages = messages
    .filter(m => m.role !== 'system')
    .map(m => ({ role: m.role, content: m.content }))

  const body: Record<string, unknown> = {
    model: config.model,
    messages: chatMessages,
    max_tokens: config.maxTokens ?? 2000,
    temperature: config.temperature ?? 0.7,
  }
  if (systemMsg) body.system = systemMsg.content

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(body),
    signal,
  })

  if (!res.ok) {
    const err = await res.text().catch(() => '')
    throw new Error(`Claude API 请求失败 (${res.status}): ${err}`)
  }

  const data = await res.json()
  return {
    content: data.content?.[0]?.text ?? '',
    usage: data.usage ? {
      promptTokens: data.usage.input_tokens,
      completionTokens: data.usage.output_tokens,
      totalTokens: (data.usage.input_tokens || 0) + (data.usage.output_tokens || 0),
    } : undefined,
  }
}

// ===== High-level AI Functions for Resume Editing =====

/** AI 生成简历内容 */
export async function aiGenerateContent(
  config: AiConfig,
  prompt: string,
  context?: string,
  signal?: AbortSignal,
  onChunk?: (delta: string) => void,
): Promise<string> {
  const messages: AiMessage[] = [
    {
      role: 'system',
      content: `你是一位专业的简历顾问和写作专家。你的任务是帮助用户编写高质量的简历内容。
要求：
- 使用专业、简洁的中文
- 突出量化成果和具体数据
- 使用 STAR 法则（情境-任务-行动-结果）
- 适合 ATS（简历筛选系统）的格式
- 每个要点以动词开头
${context ? `\n当前简历上下文：\n${context}` : ''}`,
    },
    { role: 'user', content: prompt },
  ]

  const response = await chatCompletion(config, messages, signal, onChunk)
  return response.content
}

/** AI 润色已有内容 */
export async function aiPolishContent(
  config: AiConfig,
  content: string,
  instruction?: string,
  signal?: AbortSignal,
  onChunk?: (delta: string) => void,
): Promise<string> {
  const messages: AiMessage[] = [
    {
      role: 'system',
      content: `你是简历润色专家。请优化以下简历内容，使其更加专业、有说服力。
规则：
- 保持原始含义不变
- 使用更强有力的动词
- 增加量化数据（如果原文有数据则保留并优化表达）
- 使语言更加精炼
- 适合中文简历的表达习惯
${instruction ? `\n用户特别要求：${instruction}` : ''}`,
    },
    { role: 'user', content: `请润色以下内容：\n\n${content}` },
  ]

  const response = await chatCompletion(config, messages, signal, onChunk)
  return response.content
}

/** AI 扩写已有内容（在保留原意基础上补充细节、量化与动作） */
export async function aiExpandContent(
  config: AiConfig,
  content: string,
  instruction?: string,
  signal?: AbortSignal,
  onChunk?: (delta: string) => void,
): Promise<string> {
  const messages: AiMessage[] = [
    {
      role: 'system',
      content: `你是简历写作专家。请在保留原文核心信息的前提下，扩写并丰富以下内容：
规则：
- 保留原文已有的事实与数据，不得虚构或夸大
- 补充更具体的动作、方法与影响（可合理推断职责范围内的细节）
- 强化量化成果表达（如能补全维度则补全，无法补全则保持原数据）
- 使用更有力的动词开头，适合中文简历与 ATS
- 输出为连贯的段落或要点，不要重复原文原句
${instruction ? `\n用户特别要求：${instruction}` : ''}`,
    },
    { role: 'user', content: `请扩写以下内容：\n\n${content}` },
  ]

  const response = await chatCompletion(config, messages, signal, onChunk)
  return response.content
}

/** AI 缩写/精简已有内容（去冗余、保重点与数据） */
export async function aiShortenContent(
  config: AiConfig,
  content: string,
  instruction?: string,
  signal?: AbortSignal,
  onChunk?: (delta: string) => void,
): Promise<string> {
  const messages: AiMessage[] = [
    {
      role: 'system',
      content: `你是简历精简专家。请压缩以下内容，使其更精炼有力：
规则：
- 删除冗余修饰与套话，保留核心动作、量化成果与关键技能
- 不丢失任何真实数据与事实
- 每条尽量控制在 1-2 句，动词开头
- 适合中文简历与 ATS 扫描
${instruction ? `\n用户特别要求：${instruction}` : ''}`,
    },
    { role: 'user', content: `请缩写以下内容：\n\n${content}` },
  ]

  const response = await chatCompletion(config, messages, signal, onChunk)
  return response.content
}
export async function aiGenerateFromJD(
  config: AiConfig,
  jobTitle: string,
  company: string,
  jdText: string,
  signal?: AbortSignal,
  onChunk?: (delta: string) => void,
): Promise<string> {
  const messages: AiMessage[] = [
    {
      role: 'system',
      content: `你是简历写作专家。根据用户提供的职位描述（JD），生成匹配的工作经历描述。
规则：
- 生成 5-7 个工作要点
- 每个要点以动词开头
- 包含量化成果（用合理的数据）
- 匹配 JD 中的关键技能和要求
- 使用 STAR 法则
- 输出格式为纯文本，每行一个要点，以数字编号`,
    },
    {
      role: 'user',
      content: `职位：${jobTitle}\n公司：${company}\n\n职位描述：\n${jdText}\n\n请生成工作经历描述。`,
    },
  ]

  const response = await chatCompletion(config, messages, signal, onChunk)
  return response.content
}

/** AI 简历评分（AI-powered） */
export async function aiScoreResume(
  config: AiConfig,
  resumeText: string,
  targetJob?: string,
  signal?: AbortSignal,
): Promise<{ score: number; feedback: string; suggestions: string[] }> {
  const messages: AiMessage[] = [
    {
      role: 'system',
      content: `你是简历评审专家。请对以下简历进行专业评分和分析。
请返回 JSON 格式（不要包含 markdown 代码块标记）：
{
  "score": 0-100的整数,
  "feedback": "总体评价（2-3句话）",
  "suggestions": ["具体改进建议1", "具体改进建议2", ...],
  "strengths": ["亮点1", "亮点2", ...],
  "weaknesses": ["不足1", "不足2", ...]
}
评分维度：内容完整性、专业度、量化成果、关键词匹配、格式规范`,
    },
    {
      role: 'user',
      content: `${targetJob ? `目标职位：${targetJob}\n\n` : ''}简历内容：\n${resumeText}`,
    },
  ]

  const response = await chatCompletion(config, messages, signal)
  try {
    // Try to parse JSON from response
    const jsonStr = response.content.replace(/```json?\s*|\s*```/g, '').trim()
    return JSON.parse(jsonStr)
  } catch {
    return {
      score: 70,
      feedback: response.content.slice(0, 200),
      suggestions: [response.content],
    }
  }
}

// ===== AI 解析文本简历 → 结构化字段 =====

/** AI 解析文本简历后得到的结构化结果（字段对齐 ResumeModule schema） */
export interface ParsedResume {
  personal: {
    name?: string
    position?: string
    phone?: string
    email?: string
    location?: string
    link?: string
    summary?: string
    /** 额外的个人信息键值对，如 gender / age / wechat / github / blog 等 */
    extra?: Record<string, string>
  }
  education: Array<{
    school?: string
    degree?: string
    major?: string
    dateRange?: string
    description?: string
  }>
  experience: Array<{
    company?: string
    position?: string
    dateRange?: string
    description?: string
  }>
  project: Array<{
    name?: string
    role?: string
    dateRange?: string
    description?: string
    link?: string
  }>
  /** 个人优势：若干条要点 */
  strengths: string[]
  /** 专业技能：按「类别 + 多行内容」组织 */
  skills: Array<{ name?: string; content: string }>
}

/**
 * 将一段纯文本 / 半结构化简历解析为 ParsedResume 结构化对象。
 * 直接复用现有 chatCompletion（前端直连用户配置的 LLM）。
 */
export async function aiParseResume(
  config: AiConfig,
  text: string,
  signal?: AbortSignal,
): Promise<ParsedResume> {
  const messages: AiMessage[] = [
    {
      role: 'system',
      content: `你是一位专业的简历信息提取助手。用户会粘贴一段纯文本（可能带 Markdown 符号、占位符如【你的姓名】、[手机号] 等）的简历内容。
请从中提取结构化字段，并仅返回 JSON（不要包含 markdown 代码块标记、不要任何额外说明）。

字段约定（key 必须严格匹配，没有则省略或留空字符串）：
{
  "personal": {
    "name": "姓名",
    "position": "求职意向 / 头衔（如：AI Agent 应用开发工程师）",
    "phone": "手机号",
    "email": "邮箱",
    "location": "所在地 / 城市",
    "link": "个人网站 / 博客 / 主页链接",
    "summary": "一句话简介或个人概述（如有）",
    "extra": { "gender": "男/女", "age": "年龄(纯数字)", "wechat": "微信号", "github": "GitHub 链接", "blog": "博客链接", "其他键": "其他值" }
  },
  "education": [
    { "school": "学校", "degree": "学历(本科/硕士/博士)", "major": "专业", "dateRange": "起止时间(如 2019-09 ~ 2023-06)", "description": "排名/证书/奖项等多行文本" }
  ],
  "experience": [
    { "company": "公司", "position": "职位", "dateRange": "起止时间", "description": "工作职责与成果(保留多行与要点)" }
  ],
  "project": [
    { "name": "项目名", "role": "担任角色", "dateRange": "时间", "description": "项目描述(保留多行与要点)", "link": "项目链接/仓库" }
  ],
  "strengths": ["个人优势要点1", "个人优势要点2", ...],
  "skills": [
    { "name": "技能类别(如 前端开发)", "content": "该类别下的技能描述(可多行)" },
    ...
  ]
}

规则：
- 只提取文本中真实存在的信息，不要编造。占位符（【】[]() 等包裹的提示文字）视为缺失，留空或省略。
- 个人信息里 "男 | 25岁 | 微信：xxx | 博客：xxx | GitHub：xxx" 这类混排，请拆分到对应字段；gender/age/wechat/blog/github 放 extra。
- 工作/项目/教育 的 description 与 skills 的 content 保留原始换行（用 \\n 表示），不要合并成一段。
- strengths 是「个人优势」模块的若干独立要点；若原文是整段，请拆成 3-6 条。
- skills 优先按原文的「类别 + 列表」结构归类；若原文是 flat 列表，可归为一个 name 为空的类别。`,
    },
    {
      role: 'user',
      content: `请解析以下简历文本：\n\n${text}`,
    },
  ]

  // 简历解析输出较长，临时放大 maxTokens 上限，避免被截断导致 JSON 不完整。
  const parseConfig: AiConfig = { ...config, maxTokens: Math.max(config.maxTokens ?? 0, 6000) }
  const response = await chatCompletion(parseConfig, messages, signal)
  try {
    return extractJson<ParsedResume>(response.content)
  } catch {
    throw new Error('AI 返回的内容无法解析为结构化简历，请检查文本或重试。')
  }
}

// 从简历模块提取纯文本（供 AI 分析 / 优化使用）
export function buildResumeText(
  modules: ResumeModule[],
  withIds = false,
): string {
  return modules
    .filter(m => m.type !== 'personal')
    .map(m => {
      const lines = m.items
        .map((it, idx) => {
          const rec = it as Record<string, unknown>
          const text = (rec.description ?? rec.content ?? rec.title ?? rec.name ?? '') as string
          return `${idx + 1}. ${text}`
        })
        .join('\n')
      return withIds
        ? `[MODULE:${m.id}|${m.title}]\n${lines}`
        : `【${m.title}】\n${lines}`
    })
    .join('\n\n')
}

// 从模型返回中提取 JSON（兼容 ```json 代码块标记）
function extractJson<T>(raw: string): T {
  // 去除 markdown 代码块标记
  let s = raw.replace(/```json?\s*|\s*```/g, '').trim()
  // 截取首个 { 到末个 }，容忍模型在 JSON 前后输出的说明文字
  const start = s.indexOf('{')
  const end = s.lastIndexOf('}')
  if (start !== -1 && end > start) s = s.slice(start, end + 1)
  // 去除对象/数组内尾随逗号（模型偶尔会在截断处留下 ",）
  s = s.replace(/,(\s*[}\]])/g, '$1')
  try {
    return JSON.parse(s) as T
  } catch {
    // 末层兜底：尝试补全被截断的 JSON（缺尾随引号/括号时）
    const healed = tryHealJson(s)
    if (healed) return JSON.parse(healed) as T
    throw new Error('AI 返回的内容无法解析为结构化简历，请检查文本或重试。')
  }
}

/**
 * 尽力补全被截断的 JSON：
 * 模型因 max_tokens 截断时，字符串可能缺 closing quote 或整体缺 closing brace。
 * 仅在「看起来是被截断」（缺闭合）时补齐，避免误改合法 JSON。
 */
function tryHealJson(s: string): string | null {
  let work = s
  // 若以未闭合字符串结尾（奇数个未转义引号），补一个引号
  const quoteCount = (work.match(/"/g) || []).length
  if (quoteCount % 2 !== 0) work += '"'
  // 统计括号深度，补缺失的闭合括号
  let depth = 0
  let inStr = false
  let escaped = false
  for (const ch of work) {
    if (escaped) { escaped = false; continue }
    if (ch === '\\') { escaped = true; continue }
    if (ch === '"') { inStr = !inStr; continue }
    if (inStr) continue
    if (ch === '{' || ch === '[') depth++
    else if (ch === '}' || ch === ']') depth--
  }
  while (depth > 0) { work += '}'; depth-- }
  if (work === s) return null
  return work
}

/** AI 摘要 / 个人亮点句 */
export async function aiSummarizeResume(
  config: AiConfig,
  resumeText: string,
  targetJob?: string,
  signal?: AbortSignal,
): Promise<{ summary: string; highlight: string }> {
  const messages: AiMessage[] = [
    {
      role: 'system',
      content: `你是资深简历顾问。请根据用户简历内容生成两部分：
1) summary：一段 2-4 句的专业个人简介（professional summary），突出核心竞争力与量化成果，语气专业可信。
2) highlight：一句话亮点（不超过 30 字），高度凝练个人最大优势。
仅返回 JSON（不要包含 markdown 代码块标记）：
{"summary": "...", "highlight": "..."}`,
    },
    {
      role: 'user',
      content: `${targetJob ? `目标职位：${targetJob}\n\n` : ''}简历内容：\n${resumeText}`,
    },
  ]

  const response = await chatCompletion(config, messages, signal)
  try {
    return extractJson<{ summary: string; highlight: string }>(response.content)
  } catch {
    return { summary: response.content.slice(0, 500), highlight: '' }
  }
}

/** AI 简历与 JD 匹配度分析 */
export async function aiAnalyzeJDMatch(
  config: AiConfig,
  resumeText: string,
  jdText: string,
  targetJob?: string,
  signal?: AbortSignal,
): Promise<{ score: number; matched: string[]; missing: string[]; suggestions: string[] }> {
  const messages: AiMessage[] = [
    {
      role: 'system',
      content: `你是资深招聘官与简历优化专家。请对比简历与职位描述（JD），评估匹配度。
仅返回 JSON（不要包含 markdown 代码块标记）：
{
  "score": 0-100 的整数,
  "matched": ["简历已具备且与 JD 相关的关键词/能力1", "..."],
  "missing": ["JD 要求但简历缺失或偏弱的关键词/能力1", "..."],
  "suggestions": ["针对性改进建议1", "..."]
}`,
    },
    {
      role: 'user',
      content: `${targetJob ? `目标职位：${targetJob}\n\n` : ''}【简历】\n${resumeText}\n\n【职位描述 JD】\n${jdText}`,
    },
  ]

  const response = await chatCompletion(config, messages, signal)
  try {
    return extractJson<{ score: number; matched: string[]; missing: string[]; suggestions: string[] }>(response.content)
  } catch {
    return { score: 0, matched: [], missing: [], suggestions: [response.content.slice(0, 300)] }
  }
}

/** AI 一键优化整份简历（逐模块重写，保持条目数量与顺序） */
export async function aiOptimizeResume(
  config: AiConfig,
  resumeText: string,
  targetJob?: string,
  signal?: AbortSignal,
): Promise<{ modules: { id: string; items: string[] }[]; actionPlan: string[] }> {
  const messages: AiMessage[] = [
    {
      role: 'system',
      content: `你是简历优化专家。请通读整份简历，逐模块重写/润色所有描述，使其更专业、量化、有说服力。
要求：
- 输入中每个模块以 [MODULE:<模块id>|<标题>] 标记，请保持模块数量、id、顺序不变。
- 每个模块的 items 数组长度与顺序必须与原模块一致，逐条优化。
- 每条为一段纯文本（可含换行），不要加编号。
- 突出量化成果，动词开头，适合 ATS。
仅返回 JSON（不要包含 markdown 代码块标记）：
{
  "modules": [
    { "id": "模块id（与输入一致）", "items": ["优化后的条目1文本", "优化后的条目2文本"] },
    ...
  ],
  "actionPlan": ["整体改进行动建议1", "..."]
}`,
    },
    {
      role: 'user',
      content: `${targetJob ? `目标职位：${targetJob}\n\n` : ''}简历内容（按模块给出）：\n${resumeText}`,
    },
  ]

  const response = await chatCompletion(config, messages, signal)
  try {
    return extractJson<{ modules: { id: string; items: string[] }[]; actionPlan: string[] }>(response.content)
  } catch {
    return { modules: [], actionPlan: [response.content.slice(0, 300)] }
  }
}
