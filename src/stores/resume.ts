import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import type {
  ResumeData, ResumeModule, ResumeConfig, AvatarConfig, ThemePreset, ModuleItem, ModuleType,
  ResumeDocument, ResumePage, ResumeElement, ElementType, ResumeTemplate, ResumeVersion, PersonalFieldConfig,
  PersonalFieldGroup, PersonalFieldType,
} from '../types'
import { migrateResumeDataToDocument } from '../types'
import { loadAiConfig as _loadAiConfig, saveAiConfig as _saveAiConfig, getDefaultAiConfig, type AiConfig } from '../utils/ai'
import { sanitizeRichTextFields } from '../utils/sanitizeHtml'

// ===== Helper: generate UUID =====
function uuid(): string {
  return 'xxxx-xxxx-4xxx'.replace(/[x]/g, () => Math.floor(Math.random() * 16).toString(16))
}

// ===== Helper: hex color manipulation =====
function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  if (!result) return null
  return {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16),
  }
}
function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((x) => {
    const hex = Math.max(0, Math.min(255, Math.round(x))).toString(16)
    return hex.length === 1 ? '0' + hex : hex
  }).join('')
}
function adjustColor(hex: string, amount: number): string {
  const rgb = hexToRgb(hex)
  if (!rgb) return hex
  const factor = 1 + amount
  return rgbToHex(
    rgb.r * factor + (amount > 0 ? 255 : 0) * Math.abs(amount) * (amount > 0 ? 1 : 0.3),
    rgb.g * factor + (amount > 0 ? 255 : 0) * Math.abs(amount) * (amount > 0 ? 1 : 0.3),
    rgb.b * factor + (amount > 0 ? 255 : 0) * Math.abs(amount) * (amount > 0 ? 1 : 0.3),
  )
}
export function generateColorScale(baseColor: string): Record<string, string> {
  return {
    50: adjustColor(baseColor, 0.92),
    100: adjustColor(baseColor, 0.78),
    200: adjustColor(baseColor, 0.55),
    300: adjustColor(baseColor, 0.35),
    400: adjustColor(baseColor, 0.15),
    500: baseColor,
    600: adjustColor(baseColor, -0.18),
    700: adjustColor(baseColor, -0.32),
  }
}

// ===== Default Personal Fields Config =====
function createDefaultPersonalFields(): PersonalFieldConfig[] {
  return [
    { id: 'pf_name',     key: 'name',     label: '姓名',   icon: '',            visible: true,  order: 0, isBuiltin: true, group: 'basic' },
    { id: 'pf_position', key: 'position', label: '职位',   icon: 'Briefcase',   visible: true,  order: 1, isBuiltin: true, group: 'basic' },
    { id: 'pf_phone',    key: 'phone',    label: '电话',   icon: 'Phone',       visible: true,  order: 0, isBuiltin: true, group: 'contact' },
    { id: 'pf_email',    key: 'email',    label: '邮箱',   icon: 'Mail',        visible: true,  order: 1, isBuiltin: true, group: 'contact' },
    { id: 'pf_location', key: 'location', label: '所在地', icon: 'MapPin',      visible: true,  order: 2, isBuiltin: false, group: 'contact' },
    { id: 'pf_link',     key: 'link',     label: '个人网站', icon: 'Globe',     visible: true,  order: 3, isBuiltin: false, group: 'contact' },
    { id: 'pf_summary',  key: 'summary',  label: '个人简介', icon: '',          visible: true,  order: 2, isBuiltin: true, group: 'basic' },
  ]
}

// 为缺少 group/type 的旧字段补齐默认值（兼容历史数据）
function normalizePersonalField(f: PersonalFieldConfig): PersonalFieldConfig {
  if (!f.group) {
    if (['name', 'position', 'summary'].includes(f.key)) f.group = 'basic'
    else if (['phone', 'email', 'location', 'link'].includes(f.key)) f.group = 'contact'
    else f.group = 'extra'
  }
  if (!f.type) f.type = 'text'
  // 出生年月使用日期选择器
  if (f.key === 'birthDate') f.type = 'date'
  return f
}

// ===== 常用字段目录（供字段管理器一键添加）=====
export interface PresetFieldDef {
  key: string
  label: string
  icon: string
  group: PersonalFieldGroup
  type: PersonalFieldType
  options?: string[]
}

export const PRESET_FIELDS: PresetFieldDef[] = [
  { key: 'gender',         label: '性别',     icon: 'User',        group: 'extra', type: 'select', options: ['男', '女', '保密'] },
  { key: 'expectedSalary', label: '期望薪资', icon: 'Banknote',    group: 'extra', type: 'text' },
  { key: 'expectedCity',  label: '期望城市', icon: 'MapPin',      group: 'extra', type: 'text' },
  { key: 'jobStatus',     label: '求职状态', icon: 'Briefcase',   group: 'extra', type: 'select', options: ['在职-考虑机会', '在职-急切求职', '离职-随时到岗', '应届生-可实习'] },
  { key: 'age',           label: '年龄',     icon: 'Calendar',    group: 'extra', type: 'text' },
  { key: 'birthDate',     label: '出生年月', icon: 'Cake',        group: 'extra', type: 'date' },
  { key: 'nativePlace',   label: '籍贯',     icon: 'MapPin',      group: 'extra', type: 'text' },
  { key: 'politicalStatus', label: '政治面貌', icon: 'Flag',      group: 'extra', type: 'select', options: ['群众', '共青团员', '中共党员（含预备）', '民主党派'] },
  { key: 'ethnicity',     label: '民族',     icon: 'Users',       group: 'extra', type: 'text' },
  { key: 'marriage',      label: '婚姻状况', icon: 'Heart',       group: 'extra', type: 'select', options: ['未婚', '已婚', '保密'] },
  { key: 'availableDate', label: '到岗时间', icon: 'Clock',       group: 'extra', type: 'text' },
  { key: 'workYears',     label: '工作年限', icon: 'Briefcase',   group: 'extra', type: 'text' },
  { key: 'wechat',        label: '微信',     icon: 'MessageCircle', group: 'extra', type: 'text' },
  { key: 'qq',            label: 'QQ',       icon: 'Hash',        group: 'extra', type: 'text' },
]

// ===== Content Version for Migration =====
// Bump this when updating default template content format
const CURRENT_CONTENT_VERSION = 2

// 安全序列化：避免循环引用导致 persist 静默失败（默认 debug=false 时错误会被吞掉）
function getCircularReplacer() {
  const seen = new WeakSet()
  return (_key: string, value: any) => {
    if (typeof value === 'object' && value !== null) {
      if (seen.has(value)) return undefined
      seen.add(value)
    }
    return value
  }
}

// ===== Shared Default Resume Data =====
// Single source of truth for default template content
// Organized following the "codefather" resume structure:
// 个人信息 → 教育经历 → 专业技能 → 工作经历 → 项目经历 → 个人优势
const DEFAULT_RESUME_CONTENT = {
  name: '邹京龙',
  position: 'AI Agent 应用开发工程师 / 全栈开发工程师',
  phone: '【联系电话】',
  email: '【邮箱】',
  location: '【所在城市】',
  portfolio: 'github.com/zoujinglong666',
  github: 'github.com/zoujinglong666',
  summary: '全栈开发背景，近一年聚焦 Agent 工程：**Function Calling 工具编排**、**Router→LLM→Reflection**、**三层记忆**、**混合检索 RAG**、**SSE 流式对话**与**多 provider 容灾**。其中 **ding-bot 群聊助手**、**WenYuan 企业知识库**为公司项目，其余为个人开源项目；核心链路均有源码可核验。',

  education: [
    {
      school: '【毕业院校】', degree: '【学历】', major: '【专业】',
      dateRange: '【入学年月】~【毕业年月】',
      description: '【主修课程 / 研究方向 / 荣誉奖项 / 校园项目】'
    },
  ],

  // 专业技能：「类别 + 关键词」格式
  skills: [
    { name: 'AI 应用开发', content: '**Agent 编排**（Function Calling / JSON Schema 工具定义、多轮工具调用循环、意图决策与槽位抽取、Plan-and-Solve、Router Agent→LLM→Reflection、上下文压缩与最大迭代控制）；**Prompt Engineering**（结构化 Prompt、稳定前缀设计、system-prompt 分层）；**MCP 插件接入**；**LangGraph 节点化编排**' },
    { name: '记忆系统', content: '**语义记忆 / 情景记忆 / 程序性记忆**三层长期记忆、离线巩固与衰减、provisional 规则管理员验证、记忆注入上限 **20 条 / 25KB**' },
    { name: 'RAG', content: '结构感知**父子块**（子块 **300–500 token**）、**BM25 + 向量双引擎**、**RRF 1/(60+rank)** 融合、**Cross-Encoder 精排**、**Multi-Query / HyDE** 改写、**ACL 前置过滤**、带引用生成、增量索引' },
    { name: 'LLM 工程', content: '**OpenAI / Claude / GLM / DeepSeek / Agnes / OpenRouter** 多 provider 适配、**SSE 流式响应**（jijin-agent / agent-low-code）、**thinking / reasoning 事件**、**429 容灾降级**、前缀缓存优化' },
    { name: '全栈', content: '**Vue 3 + TS + Vite + Element Plus + Pinia**、**NestJS + TypeORM / Prisma + PostgreSQL / MySQL / MongoDB / Redis**、**Python FastAPI**、uni-app、Flutter' },
    { name: '工程与质量', content: '**Monorepo**、**Docker Compose**、**Swagger**、**Jest / E2E**、证据化评测与 CI 门禁（自建 **50 条**任务集、**precision ≥ 0.9**）、错误码体系、限流与输入校验' },
  ],

  experience: [
    {
      company: '【公司名称】科技有限公司', position: 'AI Agent 应用开发工程师 / 全栈开发工程师',
      dateRange: '20XX.XX ~ 2026.XX',
      description: '• 负责公司 AI Agent 应用核心链路研发：**ding-bot 群聊助手**与 **WenYuan 企业知识库检索服务**，覆盖需求分析、方案设计、开发验证到部署上线全流程\n• **ding-bot**：设计意图决策与三层长期记忆（语义 atoms / 情景 episodes / 程序性 procedures），顶层 Prompt 注入上限 **20 条 / 25KB**；Agnes 主模型 + **429** 自动切 OpenRouter 容灾；自建 **50 条**脱敏任务集，CI 检索 **precision ≥ 0.9**，FAIL / ERROR 退出码为 1\n• **WenYuan**：从 0→1 打通解析→结构感知切块→BM25+向量双引擎索引→RRF 融合→Cross-Encoder 精排→ACL 前置过滤→带引用生成；子块 **300–500 token**，评测覆盖 Recall@K / MRR / nDCG@K / RAGAS，压测 **1/2/4/8/16** 并发与 p50/p95/p99\n• 沉淀 Agent 工程化能力：多 provider 适配、SSE 流式、证据化评测门禁与错误码 / 限流体系；将 AI Coding 融入需求拆解、Review 与 Debug，形成「**人主导架构与约束、AI 辅助执行验证**」的协作模式'
    },
  ],

  // 项目经历：仅 AI 项目（真实 GitHub 仓库）
  projects: [
    {
      name: '钉钉群 AI 助手 · ding-bot',
      role: '公司项目 · 后端研发（Python）',
      dateRange: '2026.12 持续更新',
      description: '仓库：github.com/zoujinglong666/ding-bot\n• **群聊 Agent 端到端链路**：群消息 → 意图决策（槽位抽取 / 工具规划 / Plan-and-Solve）→ memory_router 三层记忆 → Prompt 注入（**20 条 / 25KB**）→ Agnes 主模型 + **429** 切 OpenRouter → 审计日志与评测；覆盖输入、规划、工具、状态、容灾、评测六层\n• 从「意图即路由」升级为「**意图决策**」：意图识别 + 结构化槽位抽取 + 工具规划，支持多任务 Plan-and-Solve，处理机器人自身回复误判与 tool_call 内部标记泄漏\n• 参考 Anthropic《The Components of Agent Memory》设计**三层长期记忆**：语义记忆 atoms / 情景记忆 episodes / 程序性记忆 procedures，由 memory_router 统一收口；**03:30** 离线巩固、**30 天**衰减、provisional 规则管理员验证\n• **双模型容灾**：主模型 Agnes，**429** 时同请求内自动切 OpenRouter 重试，冷却后回切，双不可用降级规则话术\n• DevOps 联动：GitLab 代码检索、提交审查、创建 MR（重复命令复用已打开 MR）、Jenkins 构建播报；**30 秒**回看 **120 秒**群历史补偿漏投消息\n• **证据化测试**：自建 **50 条**脱敏任务集，CI 检索 **precision ≥ 0.9**，FAIL / ERROR 退出码为 1，副作用用例登记 NOT_RUN 不计通过',
      link: 'github.com/zoujinglong666/ding-bot'
    },
    {
      name: '企业知识库检索服务 · WenYuan',
      role: '公司项目 · 后端研发（Python / FastAPI）',
      dateRange: '2026.11',
      description: '仓库：github.com/zoujinglong666/WenYuan\n• **私有化 RAG 检索链路 Owner**：从 0→1 打通 解析 → 结构感知切块 → BM25+向量双引擎索引 → RRF 融合 → Cross-Encoder 精排 → ACL 前置过滤 → 带引用生成，覆盖 Data / Retrieval / Filter / Citation 四层\n• 私有化内网部署的完整 RAG 链路：解析 → 切块 → 双引擎索引 → 混合召回 → 精排 → 带引用生成\n• 混合检索：MinerU 3.x + DOCX/PPTX/XLSX 原生解析降级链；结构感知父子块（子块 **300–500 token** 检索、父块章节级喂 LLM）；ES BM25（cjk）+ Qdrant / BGE-M3 向量；**RRF 1/(60+rank)** 融合；bge-reranker-v2-m3 精排\n• 权限感知：**ACL 前置过滤、默认拒绝**，避免无权内容进入 prompt；响应含 citations（文件名 / 标题路径 / 页码）\n• LangGraph 将改写、召回、精排、生成拆成可独立观测节点；支持 Multi-Query / HyDE / 历史改写\n• 增量索引：稳定 doc_id + content_hash，内容不变跳过解析与向量化；MinIO + PostgreSQL 存储；多 provider LLM 路由与前缀缓存：采用稳定前缀设计（DeepSeek 标称输入成本可降 **98%**，为平台能力说明、非本项目实测）\n• 评估覆盖 **Recall@K / MRR / nDCG@K / RAGAS**，压测 p50/p95/p99 与 **1/2/4/8/16** 并发梯度',
      link: 'github.com/zoujinglong666/WenYuan'
    },
    {
      name: 'AI Agent × 低代码大屏系统 2.0 · agent-low-code',
      role: '独立开发（TypeScript）',
      dateRange: '2026.07',
      description: '仓库：github.com/zoujinglong666/agent-low-code\n• **Agent 大屏生成链路**：用户意图 → Router Agent → LLM Adapter（OpenAI / Claude / GLM）→ Schema CRUD + 环检测 → 组件 / 数据 / 事件绑定 → Reflection 修正 → 快照 Diff；Monorepo 拆四包并统一 **46 个错误码**契约\n• 设计 **Router Agent → LLM → Reflection** 的 AI 编排链路，LLM 适配器支持 OpenAI / Claude / GLM（GPT-4o）\n• 低代码画布：Schema CRUD 与循环检测、组件节点 / 数据绑定 / 事件绑定、拖拽边界处理；版本快照与差异对比；**MCP 插件模块**\n• Monorepo 拆分 design-system / shared / frontend / backend，共享类型包统一组件节点、意图、事件、动作、快照枚举与 **46 个错误码**\n• 技术栈：Vue 3 + Vite + Element Plus + Tailwind + ECharts + Pinia；NestJS + Prisma + MySQL 8 + MongoDB 7 + Redis 7.2；Docker Compose、Swagger、SSE',
      link: 'github.com/zoujinglong666/agent-low-code'
    },
    {
      name: 'Fund Guardian 基金持仓守护 · jijin-agent',
      role: '独立开发（TypeScript）',
      dateRange: '2026.05',
      description: '仓库：github.com/zoujinglong666/jijin-agent\n• **定时风控链路**：@nestjs/schedule **5 分钟**触发 → 持仓 / 行为 / 新闻数据采集 → 风险综合评分（集中度 **40%** + 波动 **30%** + 行为 **20%** + 事件 **10%**）→ 人格画像 + 后悔模拟 → DeepSeek SSE 流式输出；E2E 覆盖全模块\n• NestJS 10 + PostgreSQL 16 + TypeORM；JWT + bcrypt（**salt rounds 12**）、**3 层限流**、Winston 日志；@nestjs/schedule 驱动 Agent 每 **5 分钟**定时风险扫描\n• DeepSeek API 流式 SSE 对话（deepseek-v4-pro）；模块化拆分持仓、行为、风险、后悔模拟、成长指标、新闻事件、LLM、Chat、Agent\n• 风险综合评分 = 集中度 **40%** + 波动性 **30%** + 行为 **20%** + 事件 **10%**，三级阈值（safe 低于 40 / warning 40–70 / danger ≥70）；**6 类**投资人格画像；**3 种**反事实后悔模拟；新闻事件抓取与板块匹配\n• Jest + supertest E2E 测试覆盖持仓 / 行为 / 风险 / 后悔 / 成长 / 新闻各模块',
      link: 'github.com/zoujinglong666/jijin-agent'
    },
    {
      name: '高考志愿 Agent · gaokao-agent',
      role: '独立开发（Next.js）',
      dateRange: '2026.06｜已上线',
      description: '仓库：github.com/zoujinglong666/gaokao-agent｜在线地址：gaokao-agent-orcin.vercel.app\n• **志愿 Agent 推理链路**：Query → **23 个** Function Calling 工具 → 最多 **10 轮** Tool Use 循环 → 工具结果回写驱动下一轮 → 上下文 Compaction（超过 **16 条**保留 system + 近 **8 条** + **50 字**摘要）→ 志愿表生成；reasoning 事件可视化\n• 定义 **23 个** Function Calling 工具（ChatCompletionTool[]，JSON Schema 参数）：院校搜索、历年分数线、分数位次换算、选科兼容性校验、专业组调剂风险分析、冲/稳/保志愿推荐、志愿表生成、联网搜索等\n• 最多 **10 轮**工具调用循环；流式路径下 tool_calls 按 index 聚合避免分片丢失；非流式工具失败自动重试 **1 次**；工具结果写回消息历史驱动下一轮推理\n• 上下文压缩：超过 **16 条**消息时保留 system + 最近 **8 条** + 早期摘要（每条取前 **50 字**）；默认 deepseek-v4-pro，thinking/reasoner 模型开启 thinking 与 reasoning_effort: high\n• reasoning 事件包含 thinking / tool_call / tool_result / final 四类并可视化；输入校验 + 限流 + 401/429/500/503 错误分类',
      link: 'github.com/zoujinglong666/gaokao-agent'
    }
  ],

  // 其他作品（紧凑列表）
  otherWorks: [
    { name: '作品集与开源主页', content: 'github.com/zoujinglong666｜代码、项目源码与技术细节' },
    { name: '其他开源作品（技术栈 + 亮点）', content: '**resume-editer**（Vue / Vercel，resume-editer-p8g3.vercel.app）｜**wxpusher**（Vue / Vercel，wxpusher.vercel.app）｜**print-template-generator**（Vue）｜**silent-print-by-Godex**（TypeScript）｜**Flutter 系列**：HeartDays / ranqi_flutter / auto_pdf_flutter 等' },
  ],

  // 个人优势：「能力标签：量化事实」格式
  strengths: [
    { title: '自主交付 + Agent 工程闭环', content: '**2 个公司 AI 项目 + 3 个个人开源项目**，负责核心链路设计与开发，其中 **1 个已部署上线**并提供在线访问地址；从工具定义、循环编排、记忆分层到流式输出与容灾降级均有源码可核验' },
    { title: 'RAG 深度', content: '混合召回 + **RRF 1/(60+rank)** + Cross-Encoder 精排 + **ACL 前置过滤** + 引用溯源，明确「先召回后过滤会造成无权内容进入 prompt」的工程边界' },
    { title: '全栈落地', content: '前端 Vue 生态、服务端 NestJS / FastAPI、关系型与向量数据库、Docker 部署均可独立完成' },
    { title: '质量意识', content: '证据化评测（自建 **50 条**脱敏任务集、**CI precision ≥ 0.9**）、E2E 覆盖、错误码与限流体系，强调可验证而非「跑通即可」' },
  ]
}

// ===== Default Module Items (codefather-style resume) =====
function createDefaultModules(): ResumeModule[] {
  const d = DEFAULT_RESUME_CONTENT
  return [
    {
      id: `mod_personal_001`, type: 'personal', title: '个人信息',
      visible: true, order: 0,
      items: [{ id: `item_p_001`, name: d.name, phone: d.phone, email: d.email, location: d.location, position: d.position, link: d.portfolio, summary: d.summary, personalFields: createDefaultPersonalFields() }]
    },
    {
      id: `mod_edu_001`, type: 'education', title: '教育经历',
      visible: true, order: 1,
      items: d.education.map((edu, i) => ({ id: `item_e_00${i + 1}`, ...edu }))
    },
    {
      id: `mod_skill_001`, type: 'skill', title: '专业技能',
      visible: true, order: 2,
      displayMode: 'list',
      items: d.skills.map((sk, i) => ({ id: `item_sk_00${i + 1}`, name: sk.name, content: sk.content }))
    },
    {
      id: `mod_exp_001`, type: 'experience', title: '工作经历',
      visible: true, order: 3,
      items: d.experience.map((exp, i) => ({ id: `item_xp_00${i + 1}`, ...exp }))
    },
    {
      id: `mod_proj_001`, type: 'project', title: '项目经历',
      visible: true, order: 4,
      items: d.projects.map((prj, i) => ({ id: `item_prj_00${i + 1}`, ...prj }))
    },
    {
      id: `mod_work_001`, type: 'custom', title: '其他个人作品',
      visible: true, order: 5,
      items: d.otherWorks.map((w, i) => ({ id: `item_ow_00${i + 1}`, title: w.name, content: w.content }))
    },
    {
      id: `mod_str_001`, type: 'strength', title: '个人优势',
      visible: true, order: 6,
      items: d.strengths.map((s, i) => ({ id: `item_str_00${i + 1}`, title: s.title, content: s.content }))
    },
  ]
}

// ===== 空白简历结构（首屏「从空白开始」使用） =====
// 结构与 createDefaultModules 保持一致，但所有字段为空，
// 让用户逐项填写自己的真实经历（可再通过「添加模块」扩展）。
function createBlankModules(): ResumeModule[] {
  return [
    {
      id: `mod_personal_001`, type: 'personal', title: '个人信息',
      visible: true, order: 0,
      items: [{
        id: `item_p_001`, name: '', position: '', phone: '', email: '', location: '', link: '', summary: '',
        personalFields: createDefaultPersonalFields(),
      }],
    },
    {
      id: `mod_edu_001`, type: 'education', title: '教育经历',
      visible: true, order: 1,
      items: [{ id: `item_e_001`, school: '', degree: '', major: '', dateRange: '', description: '' }],
    },
    {
      id: `mod_skill_001`, type: 'skill', title: '专业技能',
      visible: true, order: 2,
      displayMode: 'list',
      items: [{ id: `item_sk_001`, name: '', content: '' }],
    },
    {
      id: `mod_exp_001`, type: 'experience', title: '工作经历',
      visible: true, order: 3,
      items: [{ id: `item_xp_001`, company: '', position: '', dateRange: '', description: '' }],
    },
    {
      id: `mod_proj_001`, type: 'project', title: '项目经历',
      visible: true, order: 4,
      items: [{ id: `item_prj_001`, name: '', role: '', dateRange: '', description: '', link: '' }],
    },
  ]
}

// ===== Default Document for New Model (AI Agent Engineer Template) =====
// Uses DEFAULT_RESUME_CONTENT as single source of truth
function createDefaultDocument(): ResumeDocument {
  const now = Date.now()
  let order = 0
  const d = DEFAULT_RESUME_CONTENT

  // Helper to create an element
  function el(type: ElementType, opts: Partial<ResumeElement> = {}): ResumeElement {
    return {
      id: `el_${now}_${order.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      parentId: null,
      order: order++,
      visible: true,
      layout: { mode: 'flow' },
      style: {},
      ...opts,
    }
  }

  // Helper to create a module with child items
  function mod(title: string, moduleType: ModuleType, children: ResumeElement[]): ResumeElement[] {
    const moduleId = `mod_${now}_${Math.random().toString(36).slice(2, 6)}`
    const moduleEl = el('module', {
      id: moduleId,
      content: title,
      title: title,
      moduleType,
    })
    // Assign parentId for children
    children.forEach(c => { c.parentId = moduleId })
    return [moduleEl, ...children]
  }

  // Helper: item with HTML content
  function itemHtml(html: string): ResumeElement {
    return el('item', { html })
  }


  // ════════════════════════════════════════════════
  // Build the full AI Agent Engineer resume
  // ════════════════════════════════════════════════

  const elements: ResumeElement[] = [
    // ── Name & Position (Heading) ──
    el('heading', {
      content: d.name,
      style: { fontWeight: 'bold', color: '#1a1a2e', marginBottom: 0 },
    }),
    el('text', {
      content: d.position,
      style: { fontSize: 16, color: '#0f7e6c', marginTop: 4, marginBottom: 12 },
    }),

    // ── Contact Info ──
    el('text', {
      content: `📱 ${d.phone}  |  ✉️ ${d.email}  |  📍 ${d.location}`,
      style: { fontSize: 12, color: '#666', marginBottom: 16 },
    }),

    // ── Divider ──
    el('divider'),

    // ── Personal Summary ──
    ...mod('个人总结', 'custom', [
      itemHtml(`<div style="font-size:var(--font-size-base);line-height:1.7;color:#444">${d.summary}</div>`),
    ]),

    // ── Education ──
    ...mod('教育经历', 'education', d.education.map(edu => itemHtml(
      `<div style="margin-bottom:10px">
        <div style="display:flex;justify-content:space-between;align-items:baseline">
          <strong style="font-size:var(--font-size-lg);color:#1a1a2e">${edu.school}</strong>
          <span style="font-size:var(--font-size-sm);color:#888">${edu.dateRange}</span>
        </div>
        <div style="font-size:var(--font-size-sm);color:#555;margin:2px 0">${edu.degree} · ${edu.major}</div>
        <ul style="font-size:var(--font-size-sm);color:#555;line-height:1.7;margin-top:6px;padding-left:18px">
          ${edu.description.split('\n').map(line => `<li>${line.replace(/^•\s*/, '')}</li>`).join('')}
        </ul>
      </div>`
    ))),

    // ── Work Experience ──
    ...mod('工作经历', 'experience', d.experience.map(exp => itemHtml(
      `<div style="margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;align-items:baseline">
          <div><strong style="font-size:var(--font-size-lg);color:#1a1a2e">${exp.company}</strong><span style="font-size:var(--font-size-sm);color:#666;margin-left:8px">${exp.position}</span></div>
          <span style="font-size:var(--font-size-sm);color:#888">${exp.dateRange}</span>
        </div>
        <ul style="font-size:var(--font-size-sm);color:#444;line-height:1.75;margin-top:8px;padding-left:18px">
          ${exp.description.split('\n\n').map(block => `<li>${block.replace(/\n/g, '<br/>').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}</li>`).join('')}
        </ul>
      </div>`
    ))),

    // ── Projects ──
    ...mod('项目经历', 'project', d.projects.map(prj => itemHtml(
      `<div style="margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;align-items:baseline">
          <strong style="font-size:var(--font-size-lg);color:#1a1a2e">${prj.name}</strong>
          <span style="font-size:var(--font-size-sm);color:#888">${prj.dateRange}</span>
        </div>
        <div style="font-size:var(--font-size-sm);color:#0f7e6c;margin:2px 0">${prj.role}</div>
        <ul style="font-size:var(--font-size-sm);color:#444;line-height:1.7;margin-top:6px;padding-left:18px">
          ${prj.description.split('\n\n').pop()?.split('\n').map(line => line.startsWith('•') ? `<li>${line.slice(1).trim()}</li>` : '').filter(Boolean).join('') || ''}
        </ul>
      </div>`
    ))),

    // ── Skills (list mode: 类别：关键词) ──
    ...mod('专业技能', 'skill', d.skills.map(sk => itemHtml(
      `<div style="font-size:var(--font-size-sm);line-height:1.7;color:#444;margin-bottom:4px">
        <strong style="color:#1a1a2e">${sk.name}：</strong>${sk.content}
      </div>`
    ))),

    // ── Other Works (compact list) ──
    ...mod('其他个人作品', 'custom', d.otherWorks.map(w => itemHtml(
      `<div style="font-size:var(--font-size-sm);line-height:1.7;color:#444;margin-bottom:3px">
        <strong style="color:#1a1a2e">${w.name}</strong> · ${w.content}
      </div>`
    ))),

    // ── Strengths (能力标签：量化事实) ──
    ...mod('个人优势', 'strength', d.strengths.map(s => itemHtml(
      `<div style="font-size:var(--font-size-sm);line-height:1.7;color:#444;margin-bottom:4px">
        <strong style="color:#1a1a2e">${s.title}：</strong>${s.content}
      </div>`
    ))),
  ]

  return {
    meta: { version: '2.0', lastSaved: new Date().toISOString() },
    pages: [{
      id: 'page-1',
      elements,
      config: {
        width: 210, height: 297,
        marginTop: 12, marginRight: 12, marginBottom: 12, marginLeft: 12,
        background: '#ffffff',
      },
    }],
    theme: { id: 'indigo', name: 'Indigo', primaryColor: '#312E81', accentColor: '#6366F1' },
    globals: { elementDefaults: {} },
    schemaVersion: 2,
  }
}
export const THEME_PRESETS: ThemePreset[] = [
  {
    name: '青瓦', id: 'default',
    primaryColor: '#2D5F7C', accentColor: '#4A90B8',
    bgColor: '#F5F8FA', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#6B7B8D', borderColor: '#D8E2EA'
  },
  {
    name: '松烟', id: 'green',
    primaryColor: '#3A6B52', accentColor: '#5A9A78',
    bgColor: '#F4F8F5', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#6A7F72', borderColor: '#CDD9D2'
  },
  {
    name: '朱砂', id: 'wine',
    primaryColor: '#9B3A4A', accentColor: '#C25A6A',
    bgColor: '#FAF5F6', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#7D6B70', borderColor: '#E5D4D8'
  },
  {
    name: '墨石', id: 'dark',
    primaryColor: '#3D3D4E', accentColor: '#6366F1',
    bgColor: '#F5F5F8', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#6E6E80', borderColor: '#D8D8E2'
  },
  {
    name: '暮橘', id: 'orange',
    primaryColor: '#B45A1E', accentColor: '#D97706',
    bgColor: '#FFF9F0', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#7A6B5E', borderColor: '#F0DFC8'
  },
  {
    name: '鸢尾', id: 'indigo',
    primaryColor: '#4B48A0', accentColor: '#6366F1',
    bgColor: '#F6F5FF', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#7070A8', borderColor: '#DCDBF0'
  },
  {
    name: '竹青', id: 'teal',
    primaryColor: '#2D7D72', accentColor: '#14B8A6',
    bgColor: '#F2FAF8', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#6A8A85', borderColor: '#C8E0DC'
  },
  {
    name: '胭脂', id: 'rose',
    primaryColor: '#B03A5A', accentColor: '#E11D48',
    bgColor: '#FFF5F7', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#8A6B75', borderColor: '#F0D4DA'
  },
  {
    name: '藏蓝', id: 'navy',
    primaryColor: '#2A5090', accentColor: '#3B82F6',
    bgColor: '#F3F6FC', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#6A7FA0', borderColor: '#CCD8EC'
  },
  {
    name: '檀木', id: 'brown',
    primaryColor: '#6B4E3D', accentColor: '#A1887F',
    bgColor: '#F9F6F4', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#7A6E68', borderColor: '#E0D8D2'
  },
  {
    name: '黛蓝', id: 'slate',
    primaryColor: '#334155', accentColor: '#64748B',
    bgColor: '#F6F8FA', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#64748B', borderColor: '#D6DEE7'
  },
  {
    name: '石墨', id: 'graphite',
    primaryColor: '#2B2B2B', accentColor: '#555555',
    bgColor: '#F6F6F6', surfaceColor: '#FFFFFF',
    textPrimary: '#2B2B2B', textSecondary: '#6B6B6B', borderColor: '#DBDBDB'
  },
  {
    name: '深海', id: 'ocean',
    primaryColor: '#155E75', accentColor: '#0891B2',
    bgColor: '#F1F9FB', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#5F8896', borderColor: '#C7E1E8'
  },
  {
    name: '钴蓝', id: 'cobalt',
    primaryColor: '#1E4FA3', accentColor: '#2563EB',
    bgColor: '#F2F6FD', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#6178A0', borderColor: '#CBD9F0'
  },
  {
    name: '天青', id: 'sky',
    primaryColor: '#0369A1', accentColor: '#0EA5E9',
    bgColor: '#F0F8FE', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#5C86A0', borderColor: '#C6E0F2'
  },
  {
    name: '松柏', id: 'pine',
    primaryColor: '#1F5D46', accentColor: '#10B981',
    bgColor: '#F1F9F5', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#5F8676', borderColor: '#C7E3D6'
  },
  {
    name: '橄榄', id: 'olive',
    primaryColor: '#5A6B2D', accentColor: '#7B8C3A',
    bgColor: '#F8F9F1', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#77805F', borderColor: '#DDE2CC'
  },
  {
    name: '琥珀', id: 'amber',
    primaryColor: '#A16207', accentColor: '#D97706',
    bgColor: '#FDFAF0', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#867758', borderColor: '#ECE0C4'
  },
  {
    name: '赤陶', id: 'terracotta',
    primaryColor: '#9A3412', accentColor: '#C2410C',
    bgColor: '#FDF6F2', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#8A6A5E', borderColor: '#EED7CB'
  },
  {
    name: '绛紫', id: 'plum',
    primaryColor: '#6D28D9', accentColor: '#8B5CF6',
    bgColor: '#F8F5FE', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#7A6E96', borderColor: '#DFD5F2'
  },
  {
    name: '梅红', id: 'magenta',
    primaryColor: '#A21A73', accentColor: '#DB2777',
    bgColor: '#FDF4FA', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#8A6480', borderColor: '#EFD3E6'
  },
  {
    name: '青碧', id: 'cyan',
    primaryColor: '#0E7490', accentColor: '#06B6D4',
    bgColor: '#F0FAFC', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#5F8A93', borderColor: '#C6E5EB'
  },
  {
    name: '青灰', id: 'steel',
    primaryColor: '#3F5261', accentColor: '#607789',
    bgColor: '#F5F7F9', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#66788A', borderColor: '#D5DDE4'
  },
  {
    name: '枫叶', id: 'maple',
    primaryColor: '#B91C1C', accentColor: '#DC2626',
    bgColor: '#FEF4F4', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#8A6666', borderColor: '#F0D2D2'
  },
  {
    name: '黄栌', id: 'gold',
    primaryColor: '#8A6D0E', accentColor: '#CA8A04',
    bgColor: '#FCFAF0', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#847653', borderColor: '#EAE0C2'
  },
  {
    name: '靛青', id: 'denim',
    primaryColor: '#3730A3', accentColor: '#4F46E5',
    bgColor: '#F4F4FD', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#6E6E9E', borderColor: '#D5D4EF'
  },
  {
    name: '碧螺', id: 'emerald',
    primaryColor: '#047857', accentColor: '#059669',
    bgColor: '#F0FAF5', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#5F8776', borderColor: '#C6E4D5'
  },
  {
    name: '沙褐', id: 'sand',
    primaryColor: '#7C5E3B', accentColor: '#A87C4F',
    bgColor: '#FAF7F2', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#7E7160', borderColor: '#E4DBCC'
  },
  {
    name: '莓紫', id: 'mulberry',
    primaryColor: '#86198F', accentColor: '#A21CAF',
    bgColor: '#FBF4FC', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#82688A', borderColor: '#EAD3EE'
  },
  {
    name: '墨绿', id: 'forest',
    primaryColor: '#14532D', accentColor: '#15803D',
    bgColor: '#F1F8F3', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#5D7A66', borderColor: '#C9E2D0'
  },

  // ===== 中国传统色（国色） =====
  {
    name: '胭脂', id: 'guose-yanzhi',
    primaryColor: '#9D2933', accentColor: '#C03A4B',
    bgColor: '#FBF4F5', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#8A676C', borderColor: '#EFD7DB'
  },
  {
    name: '海棠红', id: 'guose-haitang',
    primaryColor: '#DB5A6B', accentColor: '#E87C8C',
    bgColor: '#FEF5F7', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#8A6B73', borderColor: '#F2D8DE'
  },
  {
    name: '殷红', id: 'guose-yanhong',
    primaryColor: '#BD1A2D', accentColor: '#D6444F',
    bgColor: '#FBF3F4', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#8A666B', borderColor: '#EFD4D7'
  },
  {
    name: '茜色', id: 'guose-qianse',
    primaryColor: '#CB3A56', accentColor: '#DD5E77',
    bgColor: '#FBF4F6', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#8A6B73', borderColor: '#F0D8DF'
  },
  {
    name: '妃色', id: 'guose-feise',
    primaryColor: '#CC4B2C', accentColor: '#E2683F',
    bgColor: '#FBF5F2', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#8A6E65', borderColor: '#EFD8CE'
  },
  {
    name: '橘红', id: 'guose-juhong',
    primaryColor: '#C75E00', accentColor: '#E87A1E',
    bgColor: '#FBF6F1', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#8A7360', borderColor: '#EFDBCA'
  },
  {
    name: '杏黄', id: 'guose-xinghuang',
    primaryColor: '#C8901E', accentColor: '#E2A63F',
    bgColor: '#FBF8F1', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#8A7A60', borderColor: '#EFE3CA'
  },
  {
    name: '缃色', id: 'guose-xiangse',
    primaryColor: '#B8920E', accentColor: '#D6B238',
    bgColor: '#FBF9F0', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#8A8260', borderColor: '#EFE7C6'
  },
  {
    name: '黛', id: 'guose-dai',
    primaryColor: '#4A4266', accentColor: '#6A5F8C',
    bgColor: '#F5F4FA', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#6E6A8A', borderColor: '#DCDAEA'
  },
  {
    name: '黛紫', id: 'guose-daizi',
    primaryColor: '#574266', accentColor: '#75618A',
    bgColor: '#F6F4F9', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#746A82', borderColor: '#E0D7E8'
  },
  {
    name: '青莲', id: 'guose-qinglian',
    primaryColor: '#801DAE', accentColor: '#9B50C4',
    bgColor: '#FAF4FC', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#806A8A', borderColor: '#ECD8F2'
  },
  {
    name: '雪青', id: 'guose-xueqing',
    primaryColor: '#6F5FA8', accentColor: '#9183D4',
    bgColor: '#F5F4FB', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#6E6A8E', borderColor: '#DCD7EE'
  },
  {
    name: '石青', id: 'guose-shiqing',
    primaryColor: '#1685A9', accentColor: '#2BA3C9',
    bgColor: '#F0F8FB', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#5F8693', borderColor: '#C6E2EC'
  },
  {
    name: '群青', id: 'guose-qunqing',
    primaryColor: '#3A6EA5', accentColor: '#5C8CC2',
    bgColor: '#F2F6FB', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#607A9A', borderColor: '#CAD9ED'
  },
  {
    name: '靛蓝', id: 'guose-dianlan',
    primaryColor: '#065279', accentColor: '#1C7BA6',
    bgColor: '#F0F6FA', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#5F7E93', borderColor: '#C6DEEC'
  },
  {
    name: '竹青', id: 'guose-zhuqing',
    primaryColor: '#4E7A4A', accentColor: '#6E9A68',
    bgColor: '#F2F8F2', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#5F7E5F', borderColor: '#CDE0CD'
  },
  {
    name: '水色', id: 'guose-shuise',
    primaryColor: '#5E847C', accentColor: '#7FA69E',
    bgColor: '#F2F8F7', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#6A857F', borderColor: '#CDE3E0'
  },
  {
    name: '紫檀', id: 'guose-zitan',
    primaryColor: '#4C221B', accentColor: '#6E3A2E',
    bgColor: '#FAF5F4', surfaceColor: '#FFFFFF',
    textPrimary: '#333333', textSecondary: '#7A665E', borderColor: '#EAD8D4'
  }
]

// ===== Font Presets (字体预设) =====
// 集中管理可选字体，简历编辑器与「字体测试」对比对话框共用。
export interface FontPreset {
  name: string   // 显示名
  value: string  // 应用到 --font-family 的 CSS 值
}
export const FONT_PRESETS: FontPreset[] = [
  { name: '系统默认', value: 'system-ui, -apple-system, sans-serif' },
  { name: '微软雅黑', value: "'Microsoft YaHei', 'PingFang SC', sans-serif" },
  { name: '苹方', value: "'PingFang SC', sans-serif" },
  { name: '思源黑体', value: "'Source Han Sans SC', 'Noto Sans SC', sans-serif" },
  { name: '宋体', value: "'Songti SC', 'SimSun', serif" },
  { name: '思源宋体', value: "'Source Han Serif SC', 'Noto Serif SC', serif" },
  { name: '黑体', value: "'SimHei', 'Heiti SC', sans-serif" },
  { name: '楷体', value: "'Kaiti SC', 'KaiTi', serif" },
  { name: '仿宋', value: "'FangSong', 'STFangsong', serif" },
  { name: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { name: 'Helvetica', value: "'Helvetica Neue', Helvetica, Arial, sans-serif" },
  { name: 'Roboto', value: 'Roboto, sans-serif' },
  { name: 'Georgia', value: 'Georgia, serif' },
  { name: 'Times New Roman', value: "'Times New Roman', Times, serif" },
  { name: 'Garamond', value: "'EB Garamond', Garamond, serif" },
  { name: 'Calibri', value: "Calibri, 'Segoe UI', sans-serif" },
]

// ===== History State for Undo/Redo =====
interface HistoryState {
  config: ResumeConfig
  avatar: AvatarConfig
  modules: ResumeModule[]
}

export const useResumeStore = defineStore('resume', () => {
  // ---- State ----
  const config = ref<ResumeConfig>({
    theme: 'default', primaryColor: '#2D5F7C', fontFamily: 'system-ui, -apple-system, sans-serif',
    fontSize: 14, lineHeight: 1.6, pageMargin: 20, titleStyle: 'underline',
    marginTop: 12, marginRight: 12, marginBottom: 12, marginLeft: 12,
    moduleGap: 16, itemGap: 8, underlineWidth: 2
  })
  const avatar = ref<AvatarConfig>({ url: '', shape: 'circle', width: 72, height: 72 })
  const modules = ref<ResumeModule[]>(createDefaultModules())
  // 首屏「示例 / 空白 / 模板」三选一：false 表示新用户尚未选择，需要弹出选择层
  const startModeChosen = ref(false)
  // 主动唤起选择层（不持久化）：用于设置里「切换开始方式」，避免改动 startModeChosen
  // 造成下次刷新又自动弹出
  const showStartMode = ref(false)
  const contentVersion = ref<number>(CURRENT_CONTENT_VERSION)
  const lastSaved = ref<string>('')

  // ---- New: Panel Coordination State ----
  const selectedModuleId = ref<string | null>(null)
  const selectedItemId = ref<string | null>(null)
  const currentPhase = ref<'fill' | 'style' | 'export'>('fill')
  const saveStatus = ref<'saved' | 'saving' | 'unsaved'>('saved')
  const saveFlashAt = ref(0)
  let saveTimer: ReturnType<typeof setTimeout> | null = null

  // ---- New: Document Model (Phase 1 Refactor) ----
  const docRef = ref<ResumeDocument | null>(null)
  const useNewModel = ref(false)
  const selectedElementId = ref<string | null>(null)
  const recycleBin = ref<ResumeElement[]>([])

  // ---- AI 全局上下文：目标岗位 + JD（供 DescWithToolbar / AiPanel 对齐复用，持久化）----
  const targetRole = ref<string>('')
  const jobDescription = ref<string>('')

  // ---- Templates ----
  const templates = ref<ResumeTemplate[]>([])

  // ---- Onboarding（起手式引导浮层） ----
  // 首次进入编辑器且内容为空白时，显示"3 步起手式"引导卡。
  // 用 localStorage 持久标记，避免每次刷新都弹。
  const ONBOARDING_KEY = 'resume-editor-onboarded'
  const showOnboarding = ref(false)
  function maybeShowOnboarding() {
    if (typeof localStorage === 'undefined') return
    const done = localStorage.getItem(ONBOARDING_KEY)
    if (done) { showOnboarding.value = false; return }
    // 全新空白简历（完成度 0）才弹
    showOnboarding.value = overallCompletion.value === 0
  }
  function dismissOnboarding() {
    showOnboarding.value = false
    try { localStorage.setItem(ONBOARDING_KEY, '1') } catch { /* ignore */ }
  }
  // 重新查看起手式引导（Settings 调用）：清除「已看过」标记并立即弹出
  function reopenOnboarding() {
    try { localStorage.removeItem(ONBOARDING_KEY) } catch { /* ignore */ }
    showOnboarding.value = true
  }

  // 是否显示画布上的 A4 分页线（纯 UI 偏好，独立于主数据持久化）
  const PAGE_BREAKS_KEY = 'resume-editor-show-page-breaks'
  const showPageBreaks = ref(true)
  try {
    const v = localStorage.getItem(PAGE_BREAKS_KEY)
    if (v !== null) showPageBreaks.value = v !== '0'
  } catch { /* ignore */ }
  function togglePageBreaks() {
    showPageBreaks.value = !showPageBreaks.value
    try { localStorage.setItem(PAGE_BREAKS_KEY, showPageBreaks.value ? '1' : '0') } catch { /* ignore */ }
  }

  // AI 配置（全局单例，Settings 与 AiPanel 共享，避免状态分裂）
  const aiConfig = ref<AiConfig | null>(_loadAiConfig())
  function saveAiConfig(cfg: AiConfig) {
    aiConfig.value = { ...cfg }
    _saveAiConfig(cfg)
  }
  function getDefaultAiConfigFor(provider: AiConfig['provider']) {
    return getDefaultAiConfig(provider)
  }

  // 跨组件请求打开对话框的标志（onboarding 浮层 → App / GuidePanel 响应）
  const requestOpenTemplateGallery = ref(false)
  const requestOpenAiOptimize = ref(false)
  const requestOpenAiPanel = ref(false)
  // 请求 AI 面板打开并跳转到指定功能 tab（如 PhaseBar 的「AI 优化」→ 'jd-optimize'）
  const requestAiTab = ref<string>('')
  // 移动端：请求关闭右侧面板（编辑/AI 抽屉），回到全屏画布
  const requestCloseRightPanel = ref(false)

  // ---- Resume Versions (multi-resume per job) ----
  const versions = ref<ResumeVersion[]>([])
  const activeVersionId = ref<string | null>(null)

  // ---- Undo/Redo State ----
  const history = ref<HistoryState[]>([])
  const historyIndex = ref(-1)
  const maxHistory = 50
  const isUndoRedo = ref(false)

  // ---- Computed ----
  const canUndo = computed(() => historyIndex.value > 0)
  const canRedo = computed(() => historyIndex.value < history.value.length - 1)

  const visibleModules = computed(() =>
    modules.value.filter(m => m.visible).sort((a, b) => a.order - b.order)
  )

  const charCount = computed(() => {
    let count = 0
    modules.value.forEach(m => m.items.forEach(item => {
      Object.entries(item).forEach(([k, v]) => {
        if (k !== 'id' && typeof v === 'string') count += v.length
      })
    }))
    return count
  })

  // ---- New: Completion Tracking ----
  const completionByModule = computed(() => {
    const result: Record<string, { filled: number; total: number }> = {}
    modules.value.forEach(mod => {
      let filled = 0; let total = 0
      mod.items.forEach(item => {
        Object.entries(item).forEach(([k, v]) => {
          if (k !== 'id' && typeof v === 'string') {
            total++
            if (v.trim().length > 0) filled++
          }
        })
      })
      result[mod.id] = { filled, total }
    })
    return result
  })

  const overallCompletion = computed(() => {
    let filled = 0; let total = 0
    Object.values(completionByModule.value).forEach(m => {
      filled += m.filled
      total += m.total
    })
    return total > 0 ? Math.round((filled / total) * 100) : 0
  })

  const emptyModuleCount = computed(() => {
    return Object.values(completionByModule.value).filter(m => m.filled < m.total).length
  })

  const selectedModule = computed(() =>
    modules.value.find(m => m.id === selectedModuleId.value) || null
  )

  // ---- New: Document Model Computed (Phase 1) ----
  const currentPage = computed<ResumePage | null>(() => {
    if (!docRef.value || docRef.value.pages.length === 0) return null
    return docRef.value.pages[0]
  })

  const getElements = computed<ResumeElement[]>(() => {
    if (!currentPage.value) return []
    // Only return top-level elements (children rendered inside their parent module)
    return [...currentPage.value.elements]
      .filter(el => el.parentId === null)
      .sort((a, b) => a.order - b.order)
  })

  const selectedElement = computed<ResumeElement | null>(() => {
    if (!selectedElementId.value || !docRef.value) return null
    for (const page of docRef.value.pages) {
      const found = page.elements.find(el => el.id === selectedElementId.value)
      if (found) return found
    }
    return null
  })

  // ---- History Management ----
  function pushHistory() {
    if (isUndoRedo.value) return
    const state: HistoryState = {
      config: JSON.parse(JSON.stringify(config.value)),
      avatar: JSON.parse(JSON.stringify(avatar.value)),
      modules: JSON.parse(JSON.stringify(modules.value))
    }
    // Remove future states if we're in the middle
    if (historyIndex.value < history.value.length - 1) {
      history.value = history.value.slice(0, historyIndex.value + 1)
    }
    history.value.push(state)
    if (history.value.length > maxHistory) {
      history.value.shift()
    } else {
      historyIndex.value++
    }
  }

  function undo() {
    if (!canUndo.value) return
    isUndoRedo.value = true
    historyIndex.value--
    const state = history.value[historyIndex.value]
    config.value = JSON.parse(JSON.stringify(state.config))
    avatar.value = JSON.parse(JSON.stringify(state.avatar))
    modules.value = JSON.parse(JSON.stringify(state.modules))
    applyCssVarsFromConfig()
    isUndoRedo.value = false
  }

  function redo() {
    if (!canRedo.value) return
    isUndoRedo.value = true
    historyIndex.value++
    const state = history.value[historyIndex.value]
    config.value = JSON.parse(JSON.stringify(state.config))
    avatar.value = JSON.parse(JSON.stringify(state.avatar))
    modules.value = JSON.parse(JSON.stringify(state.modules))
    applyCssVarsFromConfig()
    isUndoRedo.value = false
  }

  function applyCssVarsFromConfig() {
    const preset = THEME_PRESETS.find(t => t.id === config.value.theme)
    if (preset) {
      applyCssVars(preset)
    } else {
      document.documentElement.style.setProperty('--primary-color', config.value.primaryColor)
      const scale = generateColorScale(config.value.primaryColor)
      Object.entries(scale).forEach(([key, val]) => {
        document.documentElement.style.setProperty(`--primary-${key}`, val)
      })
    }
    document.documentElement.style.setProperty('--font-family', config.value.fontFamily)
    document.documentElement.style.setProperty('--font-size', `${config.value.fontSize}px`)
    document.documentElement.style.setProperty('--line-height', String(config.value.lineHeight))
    document.documentElement.style.setProperty('--page-margin', `${config.value.pageMargin}px`)
    document.documentElement.style.setProperty('--title-style', config.value.titleStyle || 'underline')
  }

  // Watch for changes and push to history (debounced)
  let historyTimer: ReturnType<typeof setTimeout> | null = null
  watch([config, avatar, modules], () => {
    if (historyTimer) clearTimeout(historyTimer)
    saveStatus.value = 'unsaved'
    historyTimer = setTimeout(() => {
      pushHistory()
      lastSaved.value = new Date().toISOString()
      saveStatus.value = 'saved'
      // 自动保存后给出提示（状态栏「已保存到本地 ✓」）
      saveFlashAt.value = Date.now()
    }, 500)
  }, { deep: true })

  // Initialize history with default state
  pushHistory()

  // ---- Actions ----

  function applyTheme(presetId: string) {
    const preset = THEME_PRESETS.find(t => t.id === presetId)
    if (!preset) return
    config.value.theme = presetId
    config.value.primaryColor = preset.primaryColor
    applyCssVars(preset)
  }

  function applyCssVars(theme: ThemePreset) {
    const root = document.documentElement
    root.style.setProperty('--primary-color', theme.primaryColor)
    root.style.setProperty('--accent-color', theme.accentColor)
    root.style.setProperty('--bg-color', theme.bgColor)
    root.style.setProperty('--surface-color', theme.surfaceColor)
    root.style.setProperty('--text-primary', theme.textPrimary)
    root.style.setProperty('--text-secondary', theme.textSecondary)
    root.style.setProperty('--border-color', theme.borderColor)

    // Generate and apply primary color scale dynamically
    const primaryScale = generateColorScale(theme.primaryColor)
    Object.entries(primaryScale).forEach(([key, val]) => {
      root.style.setProperty(`--primary-${key}`, val)
    })

    // Generate accent scale
    const accentScale = generateColorScale(theme.accentColor)
    root.style.setProperty('--accent-400', accentScale[400])
    root.style.setProperty('--accent-500', accentScale[500])
    root.style.setProperty('--accent-50', accentScale[50])
  }

  function setPrimaryColor(color: string) {
    config.value.primaryColor = color
    document.documentElement.style.setProperty('--primary-color', color)
    const scale = generateColorScale(color)
    Object.entries(scale).forEach(([key, val]) => {
      document.documentElement.style.setProperty(`--primary-${key}`, val)
    })
  }

  function setTitleStyle(style: string) {
    config.value.titleStyle = style as ResumeConfig['titleStyle']
    document.documentElement.style.setProperty('--title-style', style)
  }

  // ---- 版式预设（Layout Preset）：一键切换整体版式，底层仍是 flow 布局，导出稳定 ----
  interface LayoutPreset {
    id: string
    name: string
    desc: string
    fontSize: number
    lineHeight: number
    pageMargin: number
    titleStyle: ResumeConfig['titleStyle']
  }
  const LAYOUT_PRESETS: LayoutPreset[] = [
    { id: 'standard', name: '标准', desc: '通用平衡版式', fontSize: 14, lineHeight: 1.6, pageMargin: 20, titleStyle: 'underline' },
    { id: 'compact', name: '紧凑一页', desc: '字号更小、间距更紧，塞满一页', fontSize: 12, lineHeight: 1.45, pageMargin: 14, titleStyle: 'underline' },
    { id: 'loose', name: '宽松', desc: '字号更大、留白更多，易读', fontSize: 15, lineHeight: 1.75, pageMargin: 24, titleStyle: 'leftbar' },
    { id: 'academic', name: '学术小字', desc: '密集排版，适合科研/学术 CV', fontSize: 11, lineHeight: 1.4, pageMargin: 18, titleStyle: 'underline' },
  ]
  function applyLayoutPreset(id: string) {
    const p = LAYOUT_PRESETS.find(x => x.id === id)
    if (!p) return
    config.value.fontSize = p.fontSize
    config.value.lineHeight = p.lineHeight
    config.value.pageMargin = p.pageMargin
    config.value.marginTop = p.pageMargin
    config.value.marginRight = p.pageMargin
    config.value.marginBottom = p.pageMargin
    config.value.marginLeft = p.pageMargin
    setTitleStyle(p.titleStyle)
    applyCssVarsFromConfig()
    pushHistory()
  }

  function setFontFamily(font: string) {
    config.value.fontFamily = font
    document.documentElement.style.setProperty('--font-family', font)
  }

  // 外观默认配置（用于「恢复默认设置」）
  const DEFAULT_APPEARANCE: ResumeConfig = {
    theme: 'default', primaryColor: '#2D5F7C', fontFamily: 'system-ui, -apple-system, sans-serif',
    fontSize: 14, lineHeight: 1.6, pageMargin: 20, titleStyle: 'underline',
    marginTop: 12, marginRight: 12, marginBottom: 12, marginLeft: 12,
    moduleGap: 16, itemGap: 8, underlineWidth: 2
  }

  // 恢复外观默认设置：主题 / 标题样式 / 字体排版 / 间距全部回到初始状态
  function resetAppearance() {
    const d = DEFAULT_APPEARANCE
    config.value.theme = d.theme
    config.value.primaryColor = d.primaryColor
    config.value.fontFamily = d.fontFamily
    config.value.fontSize = d.fontSize
    config.value.lineHeight = d.lineHeight
    config.value.pageMargin = d.pageMargin
    config.value.marginTop = d.marginTop
    config.value.marginRight = d.marginRight
    config.value.marginBottom = d.marginBottom
    config.value.marginLeft = d.marginLeft
    config.value.titleStyle = d.titleStyle
    config.value.moduleGap = d.moduleGap
    config.value.itemGap = d.itemGap
    config.value.underlineWidth = d.underlineWidth
    applyCssVarsFromConfig()
  }

  function updateModule(moduleId: string, patch: Partial<ResumeModule>) {
    const mod = modules.value.find(m => m.id === moduleId)
    if (mod) Object.assign(mod, patch)
  }

  function updateItem(moduleId: string, itemId: string, field: string, value: string) {
    const mod = modules.value.find(m => m.id === moduleId)
    if (!mod) return
    const item = mod.items.find(i => i.id === itemId)
    if (item) item[field] = value
  }

  function addItem(moduleId: string, afterItemId?: string) {
    const mod = modules.value.find(m => m.id === moduleId)
    if (!mod) return
    const defaults: Record<string, string> = {
      personal: '{"name":"","phone":"","email":"","location":"","position":"","summary":""}',
      education: '{"school":"","degree":"","major":"","dateRange":"","description":""}',
      experience: '{"company":"","position":"","dateRange":"","description":""}',
      project: '{"name":"","role":"","dateRange":"","description":"","link":""}',
      skill: '{"name":"","content":""}',
      strength: '{"title":"","content":""}',
      custom: '{"title":"","content":""}',
    }
    const newItem: ModuleItem = { id: `item_${uuid()}`, ...JSON.parse(defaults[mod.type] || '{}') }
    if (mod.type === 'personal') {
      newItem.personalFields = createDefaultPersonalFields()
    }
    if (afterItemId) {
      const idx = mod.items.findIndex(i => i.id === afterItemId)
      if (idx >= 0) {
        mod.items.splice(idx + 1, 0, newItem)
        return
      }
    }
    mod.items.push(newItem)
  }

  // ---- Delete Undo (status-bar toast) ----
  interface LastDeleted {
    kind: 'module' | 'item'
    label: string
    moduleId: string
    snapshot: ResumeModule | ModuleItem
    index?: number
  }
  const lastDeleted = ref<LastDeleted | null>(null)
  const undoToastAt = ref(0)

  function itemTitle(item: ModuleItem): string {
    return item.name || item.title || item.school || item.company || item.position || ''
  }

  function removeItem(moduleId: string, itemId: string) {
    const mod = modules.value.find(m => m.id === moduleId)
    if (!mod) return
    const idx = mod.items.findIndex(i => i.id === itemId)
    if (idx < 0) return
    const item = mod.items[idx]
    lastDeleted.value = {
      kind: 'item',
      label: itemTitle(item) || '条目',
      moduleId,
      snapshot: JSON.parse(JSON.stringify(item)),
      index: idx,
    }
    mod.items = mod.items.filter(i => i.id !== itemId)
    undoToastAt.value = Date.now()
  }

  function undoLastDelete() {
    const d = lastDeleted.value
    if (!d) return
    if (d.kind === 'module') {
      const mod = d.snapshot as ResumeModule
      if (!modules.value.some(m => m.id === mod.id)) {
        modules.value = [...modules.value, mod]
        modules.value.sort((a, b) => a.order - b.order)
      }
    } else {
      const mod = modules.value.find(m => m.id === d.moduleId)
      if (mod) {
        const item = d.snapshot as ModuleItem
        const at = Math.min(d.index ?? mod.items.length, mod.items.length)
        mod.items.splice(at, 0, item)
      }
    }
    lastDeleted.value = null
  }

  function duplicateItem(moduleId: string, itemId: string) {
    const mod = modules.value.find(m => m.id === moduleId)
    if (!mod) return
    const source = mod.items.find(i => i.id === itemId)
    if (!source) return
    const copy: ModuleItem = { id: `item_${uuid()}`, ...JSON.parse(JSON.stringify(source)) }
    const idx = mod.items.findIndex(i => i.id === itemId)
    mod.items.splice(idx + 1, 0, copy)
  }

  function moveItem(moduleId: string, itemId: string, direction: 'up' | 'down') {
    const mod = modules.value.find(m => m.id === moduleId)
    if (!mod) return
    const idx = mod.items.findIndex(i => i.id === itemId)
    if (idx < 0) return
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1
    if (targetIdx < 0 || targetIdx >= mod.items.length) return
    const temp = mod.items[idx]
    mod.items[idx] = mod.items[targetIdx]
    mod.items[targetIdx] = temp
  }

  function removeModule(moduleId: string) {
    const mod = modules.value.find(m => m.id === moduleId)
    if (!mod) return
    lastDeleted.value = {
      kind: 'module',
      label: mod.title || '模块',
      moduleId,
      snapshot: JSON.parse(JSON.stringify(mod)),
    }
    modules.value = modules.value.filter(m => m.id !== moduleId)
    if (selectedModuleId.value === moduleId) selectedModuleId.value = null
    undoToastAt.value = Date.now()
  }

  function addModule(type: ModuleType, title?: string): string | null {
    const typeNames: Record<ModuleType, string> = {
      personal: '个人信息', education: '教育经历', experience: '工作经历',
      project: '项目经历', skill: '技能特长', strength: '个人优势', custom: '自定义模块'
    }
    const defaultItems: Record<ModuleType, string> = {
      personal: '{"name":"","phone":"","email":"","location":"","position":"","summary":""}',
      education: '{"school":"","degree":"","major":"","dateRange":"","description":""}',
      experience: '{"company":"","position":"","dateRange":"","description":""}',
      project: '{"name":"","role":"","dateRange":"","description":"","link":""}',
      skill: '{"name":"","level":""}',
      strength: '{"title":"","content":""}',
      custom: '{"title":"","content":""}',
    }
    const newMod: ResumeModule = {
      id: `mod_${uuid()}`,
      type,
      title: title || typeNames[type],
      visible: true,
      order: modules.value.length,
      items: [{
        id: `item_${uuid()}`,
        ...JSON.parse(defaultItems[type]),
        ...(type === 'personal' ? { personalFields: createDefaultPersonalFields() } : {})
      }]
    }
    modules.value.push(newMod)
    return newMod.id
  }

  function toggleModuleVisibility(moduleId: string) {
    const mod = modules.value.find(m => m.id === moduleId)
    if (mod) mod.visible = !mod.visible
  }

  function toggleModuleTitle(moduleId: string) {
    const mod = modules.value.find(m => m.id === moduleId)
    if (mod) mod.hideTitle = !mod.hideTitle
  }

  function reorderModules(newOrder: ResumeModule[]) {
    newOrder.forEach((m, idx) => {
      const original = modules.value.find(o => o.id === m.id)
      if (original) original.order = idx
    })
  }

  function setAvatar(url: string, shape: 'circle' | 'rounded') {
    avatar.value = { url, shape, width: avatar.value.width ?? 72, height: avatar.value.height ?? 72 }
  }
  function setAvatarSize(width: number, height: number) {
    avatar.value = { ...avatar.value, width, height }
  }

  // ---- New: Panel Coordination Actions ----
  function selectModule(moduleId: string | null) {
    selectedModuleId.value = moduleId
    selectedItemId.value = null
  }
  function selectItem(itemId: string | null) {
    selectedItemId.value = itemId
  }

  function setPhase(phase: 'fill' | 'style' | 'export') {
    currentPhase.value = phase
  }

  function markSaving() {
    saveStatus.value = 'saving'
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      saveStatus.value = 'saved'
    }, 800)
  }

  // 立即保存到本地（Ctrl/Cmd + S），并触发状态栏提示
  function saveNow() {
    saveStatus.value = 'saving'
    try {
      ;(useResumeStore() as any).$persist?.()
    } catch {
      // persist 失败时退回到自动保存节拍
    }
    lastSaved.value = new Date().toISOString()
    saveStatus.value = 'saved'
    saveFlashAt.value = Date.now()
  }

  // ---- Data Persistence ----
  function exportData(): ResumeData {
    return {
      meta: { version: '1.0', lastSaved: new Date().toISOString() },
      config: { ...config.value },
      avatar: { ...avatar.value },
      modules: JSON.parse(JSON.stringify(modules.value))
    }
  }

  function importData(data: ResumeData) {
    config.value = data.config
    // 旧数据可能缺少四边距字段，统一兜底为 12mm
    const c = config.value as ResumeConfig
    if (typeof c.marginTop !== 'number') c.marginTop = 12
    if (typeof c.marginRight !== 'number') c.marginRight = 12
    if (typeof c.marginBottom !== 'number') c.marginBottom = 12
    if (typeof c.marginLeft !== 'number') c.marginLeft = 12
    // 旧数据可能缺少头像宽高，兜底为 72px
    const av = data.avatar
    if (!av || typeof av.width !== 'number') av.width = 72
    if (!av || typeof av.height !== 'number') av.height = av.width ?? 72
    avatar.value = av
    // 纵深防御：导入的 JSON 不可信（可能来自他人分享），入库前清洗富文本字段
    sanitizeRichTextFields(data.modules)
    modules.value = data.modules
    lastSaved.value = data.meta.lastSaved
    // Apply theme CSS vars
    applyCssVarsFromConfig()
    // 若当前为新模型，同步把 modules 迁移进 docRef，保证两套渲染路径内容一致
    // （套用模板/导入 JSON 后画布不会空白）
    if (useNewModel.value && docRef.value) {
      migrateToNewModel()
    }
  }

  // ===== 首屏开始方式：示例 / 空白 / 模板 =====
  function chooseStartMode(mode: 'sample' | 'blank' | 'template') {
    if (mode === 'blank') {
      modules.value = createBlankModules()
    } else if (mode === 'sample') {
      modules.value = createDefaultModules()
    } else if (mode === 'template') {
      // 内容仍为示例，由 UI 打开模板库供用户挑选
      requestOpenTemplateGallery.value = true
    }
    startModeChosen.value = true
  }

  function resetToDefault() {
    config.value = { ...config.value }
    avatar.value = { ...avatar.value }
    modules.value = createDefaultModules()
    contentVersion.value = CURRENT_CONTENT_VERSION
    applyTheme('default')
  }

  // ---- New: Document Model Actions (Phase 1) ----

  function initDocument() {
    docRef.value = createDefaultDocument()
    useNewModel.value = true
  }

  function migrateToNewModel() {
    // Always rebuild from current modules to ensure latest data is migrated
    const oldData: ResumeData = {
      meta: { version: '1.0', lastSaved: lastSaved.value || new Date().toISOString() },
      config: config.value,
      avatar: avatar.value,
      modules: modules.value,
    }
    docRef.value = migrateResumeDataToDocument(oldData, THEME_PRESETS)
    useNewModel.value = true
  }

  function toggleModel() {
    if (useNewModel.value) {
      useNewModel.value = false
    } else {
      // 总是用当前 modules 重建，避免显示旧的、与 modules 不同步的 docRef（表现为「只有标题没内容」）
      migrateToNewModel()
    }
  }

  function addElement(type: ElementType, parentId?: string | null, props?: Partial<ResumeElement>) {
    if (!docRef.value) return
    const page = docRef.value.pages[0]
    if (!page) return
    const ts = Date.now().toString(36)
    const rand = Math.random().toString(36).slice(2, 6)
    const newEl: ResumeElement = {
      id: `el_${ts}_${rand}`,
      type,
      parentId: parentId ?? null,
      order: page.elements.length,
      visible: true,
      layout: { mode: 'flow' as const },
      style: {},
      ...props,
    }
    page.elements.push(newEl)
    selectedElementId.value = newEl.id
  }

  function updateElement(id: string, updates: Partial<ResumeElement>) {
    if (!docRef.value) return
    for (const page of docRef.value.pages) {
      const el = page.elements.find(e => e.id === id)
      if (el) { Object.assign(el, updates); break }
    }
  }

  function removeElement(id: string) {
    if (!docRef.value) return
    for (const page of docRef.value.pages) {
      const idx = page.elements.findIndex(e => e.id === id)
      if (idx !== -1) {
        page.elements.splice(idx, 1)
        if (selectedElementId.value === id) selectedElementId.value = null
        break
      }
    }
  }

  function selectElement(id: string | null) {
    selectedElementId.value = id
  }

  // ---- Template Actions ----
  function saveAsTemplate(name: string) {
    const now = new Date().toISOString()
    const tpl: ResumeTemplate = {
      id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim() || `模板 ${templates.value.length + 1}`,
      createdAt: now,
      updatedAt: now,
      data: exportData(),
    }
    templates.value.push(tpl)
  }

  function deleteTemplate(id: string) {
    templates.value = templates.value.filter(t => t.id !== id)
  }

  function loadTemplate(id: string) {
    const tpl = templates.value.find(t => t.id === id)
    if (!tpl) return
    importData(tpl.data)
    lastSaved.value = tpl.updatedAt
  }

  function loadDefaultTemplate() {
    resetToDefault()
  }

  // ---- Resume Version Actions (multi-resume per job) ----
  function saveVersion(name: string): string {
    const id = `ver_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    const now = new Date().toISOString()
    versions.value.push({
      id,
      name: name.trim() || `版本 ${versions.value.length + 1}`,
      data: exportData(),
      createdAt: now,
      updatedAt: now,
    })
    activeVersionId.value = id
    return id
  }

  function updateActiveVersion() {
    const id = activeVersionId.value
    if (!id) return
    const v = versions.value.find(x => x.id === id)
    if (v) {
      v.data = exportData()
      v.updatedAt = new Date().toISOString()
    }
  }

  function loadVersion(id: string) {
    const v = versions.value.find(x => x.id === id)
    if (!v) return
    importData(v.data)
    activeVersionId.value = id
    applyCssVarsFromConfig()
  }

  function deleteVersion(id: string) {
    versions.value = versions.value.filter(x => x.id !== id)
    if (activeVersionId.value === id) activeVersionId.value = null
  }

  function renameVersion(id: string, name: string) {
    const v = versions.value.find(x => x.id === id)
    if (v) v.name = name.trim() || v.name
  }

  // ---- Personal Field Management ----
  function getPersonalItem(mod?: ResumeModule | null): ModuleItem | null {
    const m = mod || modules.value.find(x => x.type === 'personal')
    if (!m || !m.items.length) return null
    const item = m.items[0]
    // Ensure personalFields exists
    if (!item.personalFields || !Array.isArray(item.personalFields)) {
      item.personalFields = createDefaultPersonalFields()
    }
    return item
  }

  function getPersonalFields(mod?: ResumeModule | null): PersonalFieldConfig[] {
    const item = getPersonalItem(mod)
    if (!item || !item.personalFields) return []
    return [...item.personalFields]
      .map(normalizePersonalField)
      .sort((a, b) => (a.group || '').localeCompare(b.group || '') || a.order - b.order)
  }

  // 返回尚未添加的常用字段（供字段管理器展示"一键添加"）
  function getAvailablePresets(): PresetFieldDef[] {
    const item = getPersonalItem()
    if (!item || !item.personalFields) return [...PRESET_FIELDS]
    const keys = new Set(item.personalFields.map(f => f.key))
    return PRESET_FIELDS.filter(p => !keys.has(p.key))
  }

  // 一键添加常用字段（已存在则忽略）
  function addPresetField(key: string) {
    const preset = PRESET_FIELDS.find(p => p.key === key)
    if (!preset) return
    const personalMod = modules.value.find(x => x.type === 'personal')
    if (!personalMod) return
    const item = getPersonalItem(personalMod)
    if (!item) return
    const fields = item.personalFields as PersonalFieldConfig[]
    if (fields.some(f => f.key === preset.key)) return
    const order = fields.filter(f => (f.group || 'extra') === preset.group).length
    const newField: PersonalFieldConfig = {
      id: `pf_${preset.key}`,
      key: preset.key,
      label: preset.label,
      icon: preset.icon,
      visible: true,
      order,
      isBuiltin: false,
      group: preset.group,
      type: preset.type,
      options: preset.options,
    }
    fields.push(newField)
    item[preset.key] = ''
  }

  function addPersonalField(label: string, icon?: string) {
    const personalMod = modules.value.find(x => x.type === 'personal')
    if (!personalMod) return
    const item = getPersonalItem(personalMod)
    if (!item) return
    const fields = item.personalFields as PersonalFieldConfig[]
    const key = `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`
    const newField: PersonalFieldConfig = {
      id: `pf_${key}`,
      key,
      label: label.trim() || '自定义字段',
      icon: icon || '',
      visible: true,
      order: fields.filter(f => (f.group || 'extra') === 'extra').length,
      isBuiltin: false,
      group: 'extra',
      type: 'text',
    }
    fields.push(newField)
    // Also add the key to the item data
    item[key] = ''
  }

  function removePersonalField(fieldId: string) {
    const personalMod = modules.value.find(x => x.type === 'personal')
    if (!personalMod) return
    const item = getPersonalItem(personalMod)
    if (!item) return
    const fields = item.personalFields as PersonalFieldConfig[]
    const idx = fields.findIndex(f => f.id === fieldId)
    if (idx < 0) return
    const field = fields[idx]
    fields.splice(idx, 1)
    // Remove data key from item
    delete item[field.key]
  }

  // 恢复被删除的默认（内置）字段：仅补齐当前缺失的默认字段，不破坏现有自定义字段与布局
  function resetPersonalFields() {
    const personalMod = modules.value.find(x => x.type === 'personal')
    if (!personalMod) return
    const item = getPersonalItem(personalMod)
    if (!item) return
    const fields = item.personalFields as PersonalFieldConfig[]
    const defaults = createDefaultPersonalFields()
    for (const def of defaults) {
      if (!fields.some(f => f.id === def.id)) {
        fields.push({ ...def })
      }
    }
  }

  function reorderPersonalFields(newOrder: PersonalFieldConfig[]) {
    const personalMod = modules.value.find(x => x.type === 'personal')
    if (!personalMod) return
    const item = getPersonalItem(personalMod)
    if (!item) return
    const fields = item.personalFields as PersonalFieldConfig[]
    newOrder.forEach((f, idx) => {
      const original = fields.find(o => o.id === f.id)
      if (original) original.order = idx
    })
  }

  function togglePersonalFieldVisibility(fieldId: string) {
    const personalMod = modules.value.find(x => x.type === 'personal')
    if (!personalMod) return
    const item = getPersonalItem(personalMod)
    if (!item) return
    const fields = item.personalFields as PersonalFieldConfig[]
    const field = fields.find(f => f.id === fieldId)
    if (field) field.visible = !field.visible
  }

  function updatePersonalFieldIcon(fieldId: string, icon: string) {
    const personalMod = modules.value.find(x => x.type === 'personal')
    if (!personalMod) return
    const item = getPersonalItem(personalMod)
    if (!item) return
    const fields = item.personalFields as PersonalFieldConfig[]
    const field = fields.find(f => f.id === fieldId)
    if (field) field.icon = icon
  }

  function updatePersonalFieldLabel(fieldId: string, label: string) {
    const personalMod = modules.value.find(x => x.type === 'personal')
    if (!personalMod) return
    const item = getPersonalItem(personalMod)
    if (!item) return
    const fields = item.personalFields as PersonalFieldConfig[]
    const field = fields.find(f => f.id === fieldId)
    if (field) field.label = label
  }

  return {
    // Phase 1 新文档模型状态
    config, avatar, modules, lastSaved,
    docRef, useNewModel, selectedElementId, recycleBin,
    targetRole, jobDescription,
    lastDeleted, undoToastAt, undoLastDelete,
    selectedModuleId, selectedItemId, currentPhase, saveStatus, saveFlashAt,
    selectedModule,
    // Phase 1 新 computed
    currentPage, getElements, selectedElement,
    visibleModules, charCount,
    completionByModule, overallCompletion, emptyModuleCount,
    canUndo, canRedo,
    selectModule, selectItem, setPhase, markSaving, saveNow,
    applyTheme, applyCssVars, applyCssVarsFromConfig, setPrimaryColor, setTitleStyle, setFontFamily, resetAppearance,
    LAYOUT_PRESETS, applyLayoutPreset,
    updateModule, updateItem, addItem, removeItem,
    duplicateItem, moveItem, removeModule, addModule,
    toggleModuleVisibility, toggleModuleTitle, reorderModules, setAvatar, setAvatarSize,
    undo, redo,
    exportData, importData, resetToDefault,
    // 首屏开始方式
    startModeChosen, showStartMode, chooseStartMode,
    // Phase 1 新 actions
    initDocument, migrateToNewModel, toggleModel, addElement, updateElement, removeElement, selectElement,
    // Template actions
    templates, saveAsTemplate, deleteTemplate, loadTemplate, loadDefaultTemplate,
    // Resume version actions
    versions, activeVersionId, saveVersion, updateActiveVersion, loadVersion, deleteVersion, renameVersion,
    // Personal field management
    getPersonalItem, getPersonalFields,
    addPersonalField, removePersonalField, reorderPersonalFields, resetPersonalFields,
    togglePersonalFieldVisibility, updatePersonalFieldIcon, updatePersonalFieldLabel,
    getAvailablePresets, addPresetField,
    // Onboarding
    showOnboarding, maybeShowOnboarding, dismissOnboarding, reopenOnboarding,
    showPageBreaks, togglePageBreaks,
    aiConfig, saveAiConfig, getDefaultAiConfigFor,
    requestOpenTemplateGallery, requestOpenAiOptimize, requestOpenAiPanel, requestAiTab,
    requestCloseRightPanel,
  }
}, {
  persist: {
    key: 'resume-editor-data',
    storage: localStorage,
    debug: true,
    serializer: {
      serialize: (data: any) => JSON.stringify(data, getCircularReplacer()),
      deserialize: (data: string) => {
        try { return JSON.parse(data) } catch { return {} }
      },
    },
    pick: ['config', 'avatar', 'modules', 'lastSaved', 'selectedModuleId', 'currentPhase', 'docRef', 'useNewModel', 'selectedElementId', 'templates', 'contentVersion', 'versions', 'activeVersionId', 'targetRole', 'jobDescription', 'startModeChosen'],
    afterHydrate: (ctx: any) => {
      // 安全边界：localStorage 内容可能被恶意导入文件污染，恢复后先清洗富文本字段
      // （渲染出口仍会再洗一次，此处为纵深防御，避免脏数据留在 store 里被导出传播）
      sanitizeRichTextFields(ctx.store.modules)
      sanitizeRichTextFields(ctx.store.docRef)

      // 迁移旧数据：保留用户已有内容，仅在为空时补默认，并升级版本号
      // 已有本地数据的老用户不弹「开始方式」选择，避免打扰
      // （全新用户 localStorage 里没有这份 key，才会看到三选一）
      try {
        if (!ctx.store.startModeChosen && localStorage.getItem('resume-editor-data')) {
          ctx.store.startModeChosen = true
        }
      } catch {
        // 隐私模式等场景下 localStorage 不可用，忽略即可
      }

      const version = ctx.store.contentVersion ?? 0
      if (version < CURRENT_CONTENT_VERSION) {
        if (!ctx.store.modules || ctx.store.modules.length === 0) {
          ctx.store.modules = createDefaultModules()
        }
        ctx.store.contentVersion = CURRENT_CONTENT_VERSION
      }

      // 新模型数据自愈：若开启了新模型，且 modules 有内容，则总是用权威数据源
      // modules 重建 docRef，避免恢复出旧的 / 不完整的 docRef（如只有标题、items 为空）
      // 导致画布「有标题没内容」。docRef 本就是 modules 的派生快照，重建幂等且安全。
      if (ctx.store.useNewModel && ctx.store.modules?.length) {
        ctx.store.migrateToNewModel()
      }

      // 立即落盘，避免下次刷新因版本号/自愈结果未持久化而再次触发
      ctx.store.$persist()
    }
  }
})
