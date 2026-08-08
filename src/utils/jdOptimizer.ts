/**
 * JD 优化工作流（参考 resume-jd-optimizer-cn 的 SKILL.md 工作流）
 *
 * 阶段：
 *   1) 解析 JD     —— 拆岗位 / 硬性门槛 / 核心职责 / 技能 / 工具 / 加分项 / 淘汰风险 / 关键词权重
 *   2) 证据映射   —— 把每一条 JD 要求映射到简历原文，标记 已覆盖/弱覆盖/未覆盖/可追问/不建议硬凑
 *   3) 缺口追问   —— 仅追问会改变结论的关键缺口（≤8 题）
 *   4) 简历重写   —— 生成 JD 定制版，按模块逐项回填自由编排模块
 *
 * 硬规则（来自 skill 的「先遵守的硬规则」）：
 *   - 不编造公司 / 岗位 / 项目 / 证书 / 工具 / 职责 / 数据
 *   - 关键词须绑定真实行动与成果，不堆词
 *   - 每条重写须可被面试追问验证
 *   - 信息不足且影响关键结论时，先追问，不猜测补齐
 */

import type { AiConfig, AiMessage } from './ai'
import { chatCompletion } from './ai'
import type { ResumeModule } from '../types'

export interface JdParseResult {
  role: string
  hardRequirements: string[]
  coreDuties: string[]
  coreSkills: string[]
  tools: string[]
  bonuses: string[]
  eliminationRisks: string[]
  keywords: { keyword: string; weight: 'high' | 'mid' | 'low' }[]
  raw: string
}

export interface EvidenceMapping {
  keyword: string
  status: 'covered' | 'weak' | 'missing' | 'askable' | 'skip'
  evidence: string
  suggestion?: string
}

export interface JdOptimizeRewriteItem {
  id: string
  title?: string
  // 逐条优化后的条目文本，与模块 items 顺序一致
  items: string[]
}

export interface JdOptimizeResult {
  // 每个模块重写结果（id 与现有模块一致），用于回填
  modules: JdOptimizeRewriteItem[]
  // 整体改进行动清单
  actionPlan: string[]
  // 新增模块建议（如 JD 要求但简历完全没有的技能维度）
  suggestedModules?: { title: string; type: string; content: string }[]
}

const STATUS_LABEL: Record<EvidenceMapping['status'], string> = {
  covered: '已覆盖',
  weak: '弱覆盖',
  missing: '未覆盖',
  askable: '可追问',
  skip: '不建议硬凑',
}

export function evidenceStatusLabel(s: EvidenceMapping['status']): string {
  return STATUS_LABEL[s]
}

// ───────────────────────────────────────────────────────────
// 系统提示词（硬规则 + 角色），作为 skill 的「系统层指令」
// ───────────────────────────────────────────────────────────
const HARD_RULES = `你是简历优化顾问，严格遵循「JD 驱动的中文简历优化规范」。

硬规则（不可违反）：
1. 只使用用户简历原文、用户补充回答，以及明确标注的合理估算。
2. 绝不编造公司、岗位、项目、证书、工具、职责、数据或 AI 经历。
3. 信息标记「已确认 / 待确认 / 模型推断」，仅「已确认」可进最终简历。
4. 信息不足且影响关键结论时，先索补信息，再提 ≤8 个高价值问题，不猜测补齐。
5. 不为关键词堆词；关键词须绑定真实行动 / 成果。
6. 每条重写经历须可被面试追问验证。
7. 动词强度阶梯：支持/协助 < 参与 < 负责 < 推动 < 主导（不得因「高级」请求虚升职级/结果）。
8. 用户要求造假时，立即停止生成，仅拒绝并提供真实替代方案。`

// ───────────────────────────────────────────────────────────
// 阶段 1：解析 JD
// ───────────────────────────────────────────────────────────
export async function parseJd(
  config: AiConfig,
  jdText: string,
  targetJob?: string,
  signal?: AbortSignal,
): Promise<JdParseResult> {
  const messages: AiMessage[] = [
    {
      role: 'system',
      content: `${HARD_RULES}\n\n你是 JD 解析专家。请结构化拆解岗位 JD，输出 JSON（不要包含 markdown 代码块标记）：
{
  "role": "岗位名称",
  "hardRequirements": ["硬性门槛1", "..."],
  "coreDuties": ["核心职责1", "..."],
  "coreSkills": ["核心技能1", "..."],
  "tools": ["工具/平台1", "..."],
  "bonuses": ["加分项1", "..."],
  "eliminationRisks": ["淘汰风险1", "..."],
  "keywords": [{"keyword":"关键词","weight":"high|mid|low"}, ...]
}`,
    },
    {
      role: 'user',
      content: `${targetJob ? `目标职位：${targetJob}\n\n` : ''}职位描述（JD）：\n${jdText}`,
    },
  ]

  const res = await chatCompletion(config, messages, signal)
  try {
    const parsed = JSON.parse(res.content.replace(/```json?\s*|\s*```/g, '').trim())
    return {
      role: parsed.role || targetJob || '',
      hardRequirements: parsed.hardRequirements || [],
      coreDuties: parsed.coreDuties || [],
      coreSkills: parsed.coreSkills || [],
      tools: parsed.tools || [],
      bonuses: parsed.bonuses || [],
      eliminationRisks: parsed.eliminationRisks || [],
      keywords: parsed.keywords || [],
      raw: res.content,
    }
  } catch {
    return {
      role: targetJob || '',
      hardRequirements: [],
      coreDuties: [],
      coreSkills: [],
      tools: [],
      bonuses: [],
      eliminationRisks: [],
      keywords: [],
      raw: res.content,
    }
  }
}

// ───────────────────────────────────────────────────────────
// 阶段 2：证据映射（JD 要求 ↔ 简历原文）
// ───────────────────────────────────────────────────────────
export async function mapEvidence(
  config: AiConfig,
  jd: JdParseResult,
  resumeText: string,
  signal?: AbortSignal,
): Promise<EvidenceMapping[]> {
  const jdSummary = [
    `岗位：${jd.role}`,
    `硬性门槛：${jd.hardRequirements.join('；')}`,
    `核心职责：${jd.coreDuties.join('；')}`,
    `核心技能：${jd.coreSkills.join('；')}`,
    `工具平台：${jd.tools.join('；')}`,
    `加分项：${jd.bonuses.join('；')}`,
  ].join('\n')

  const messages: AiMessage[] = [
    {
      role: 'system',
      content: `${HARD_RULES}\n\n你是证据映射专家。把每条 JD 要求映射到简历原文。
输出 JSON（不要包含 markdown 代码块标记）：
{
  "mappings": [
    {
      "keyword": "JD 要求/关键词",
      "status": "covered|weak|missing|askable|skip",
      "evidence": "简历中对应的原文句子或'无证据'",
      "suggestion": "若为 weak/missing/askable，给出针对性改进建议（可选）"
    }
  ]
}
status 含义：covered=已覆盖，weak=弱覆盖，missing=未覆盖，askable=可通过追问补强，skip=不建议硬凑。`,
    },
    {
      role: 'user',
      content: `【JD 拆解】\n${jdSummary}\n\n【简历原文】\n${resumeText}`,
    },
  ]

  const res = await chatCompletion(config, messages, signal)
  try {
    const parsed = JSON.parse(res.content.replace(/```json?\s*|\s*```/g, '').trim())
    return (parsed.mappings || []) as EvidenceMapping[]
  } catch {
    return []
  }
}

// ───────────────────────────────────────────────────────────
// 阶段 3：缺口追问（仅关键缺口，≤8 题）
// ───────────────────────────────────────────────────────────
export async function askFollowups(
  config: AiConfig,
  jd: JdParseResult,
  mappings: EvidenceMapping[],
  signal?: AbortSignal,
): Promise<string[]> {
  const gaps = mappings
    .filter(m => m.status === 'missing' || m.status === 'askable' || m.status === 'weak')
    .map(m => `- ${m.keyword}（${evidenceStatusLabel(m.status)}）：${m.suggestion || ''}`)
    .join('\n')

  if (!gaps) return []

  const messages: AiMessage[] = [
    {
      role: 'system',
      content: `${HARD_RULES}\n\n你是素材追问专家。只追问会改变简历结论的关键缺口，最多 8 题。
输出 JSON：{ "questions": ["问题1", "..."] }（不要包含 markdown 代码块标记）`,
    },
    {
      role: 'user',
      content: `【岗位】${jd.role}\n\n【关键缺口】\n${gaps}\n\n请提出补充素材的问题，用于强化简历与 JD 的匹配。`,
    },
  ]

  const res = await chatCompletion(config, messages, signal)
  try {
    const parsed = JSON.parse(res.content.replace(/```json?\s*|\s*```/g, '').trim())
    return (parsed.questions || []).slice(0, 8)
  } catch {
    return []
  }
}

// ───────────────────────────────────────────────────────────
// 阶段 4：简历重写（按模块回填自由编排模块）
// ───────────────────────────────────────────────────────────
export async function rewriteResume(
  config: AiConfig,
  jd: JdParseResult,
  resumeText: string,
  extraContext: string,
  signal?: AbortSignal,
): Promise<JdOptimizeResult> {
  const jdSummary = [
    `岗位：${jd.role}`,
    `硬性门槛：${jd.hardRequirements.join('；')}`,
    `核心职责：${jd.coreDuties.join('；')}`,
    `核心技能：${jd.coreSkills.join('；')}`,
    `工具平台：${jd.tools.join('；')}`,
    `加分项：${jd.bonuses.join('；')}`,
  ].join('\n')

  const messages: AiMessage[] = [
    {
      role: 'system',
      content: `${HARD_RULES}\n\n你是简历重写专家。基于 JD 与真实经历，逐模块重写，生成 JD 定制版。
要求：
- 输入以 [MODULE:<模块id>|<标题>] 标记，保持模块数量、id、顺序不变。
- 每个模块的 items 数组长度与顺序必须与原模块一致，逐条优化（动词开头、量化成果、自然出现 JD 关键词）。
- 仅在「已确认」事实基础上重写，不编造。
- 若 JD 要求某维度但简历完全缺失，可在 suggestedModules 给出新增建议（非编造，仅基于 JD 要求）。
仅返回 JSON（不要包含 markdown 代码块标记）：
{
  "modules": [{"id":"模块id","items":["优化后条目1","优化后条目2"]}, ...],
  "actionPlan": ["整体改进行动建议1", "..."],
  "suggestedModules": [{"title":"建议新增模块名","type":"skill|strength|custom","content":"一句话说明"}, ...]
}`,
    },
    {
      role: 'user',
      content: `【JD 拆解】\n${jdSummary}\n\n【简历（按模块）】\n${resumeText}\n\n${extraContext ? `【补充素材】\n${extraContext}\n\n` : ''}请生成 JD 定制版简历。`,
    },
  ]

  const res = await chatCompletion(config, messages, signal)
  try {
    const parsed = JSON.parse(res.content.replace(/```json?\s*|\s*```/g, '').trim())
    return {
      modules: parsed.modules || [],
      actionPlan: parsed.actionPlan || [],
      suggestedModules: parsed.suggestedModules || [],
    }
  } catch {
    return { modules: [], actionPlan: [res.content.slice(0, 300)], suggestedModules: [] }
  }
}

// 从简历模块构建带 id 的文本（供 AI 解析/映射/重写）
export function buildModuleTextWithIds(modules: ResumeModule[]): string {
  return modules
    .filter(m => m.visible)
    .map(m => {
      const lines = m.items
        .map((it, idx) => {
          const rec = it as Record<string, unknown>
          const text = (rec.description ?? rec.content ?? rec.title ?? rec.name ?? '') as string
          return `${idx + 1}. ${text}`
        })
        .join('\n')
      return `[MODULE:${m.id}|${m.title}]\n${lines}`
    })
    .join('\n\n')
}
