import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import type {
  ResumeData, ResumeModule, ResumeConfig, AvatarConfig, ThemePreset, ModuleItem, ModuleType,
  ResumeDocument, ResumePage, ResumeElement, ElementType, ResumeTemplate, ResumeVersion, PersonalFieldConfig,
  PersonalFieldGroup, PersonalFieldType, JdMatchResult,
} from '../types'
import { migrateResumeDataToDocument } from '../types'
import { loadAiConfig as _loadAiConfig, saveAiConfig as _saveAiConfig, getDefaultAiConfig, type AiConfig } from '../utils/ai'
import { dbStorage } from '../utils/localDb'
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
export function hexToRgbChannels(hex: string): string {
  const rgb = hexToRgb(hex)
  if (!rgb) return '30, 79, 163'
  return `${rgb.r}, ${rgb.g}, ${rgb.b}`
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
    { id: 'pf_link',     key: 'link',     label: 'GitHub / 作品集', icon: 'Globe', visible: true, order: 3, isBuiltin: false, group: 'contact' },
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
const CURRENT_CONTENT_VERSION = 26

// 默认外观（唯一出处：初始状态、恢复默认、旧模板迁移共用）
const DEFAULT_RESUME_CONFIG: ResumeConfig = {
  theme: 'cobalt', primaryColor: '#1E4FA3', fontFamily: 'system-ui, -apple-system, sans-serif',
  fontSize: 12.5, lineHeight: 1.5, pageMargin: 14, titleStyle: 'grad-band',
  marginTop: 12, marginRight: 14, marginBottom: 12, marginLeft: 14,
  moduleGap: 10, itemGap: 6, underlineWidth: 2
}

// 旧版内置示例模板残留特征（仅用于旧模板迁移，不是业务判断）
const LEGACY_TEMPLATE_MARKERS = ['金庸', '平一指', '老鱼公司', 'codefather.cn', 'dogyupi.com', 'github.com/liyupi']
function hasLegacyTemplateContent(modules: ResumeModule[] | undefined): boolean {
  if (!modules?.length) return false
  const text = JSON.stringify(modules)
  return LEGACY_TEMPLATE_MARKERS.some((marker) => text.includes(marker))
}

// 安全序列化：只剔除真正的循环引用，保留重复出现的对象（例如当前状态与版本快照共享引用时）。
// 旧实现用全局 WeakSet，导致加载某个版本后其快照数据被当成“重复引用”裁掉，只留下 meta。
function toSerializable(value: any, ancestors = new WeakSet()): any {
  if (value === null) return null
  if (typeof value === 'function' || typeof value === 'symbol') return undefined
  if (typeof value !== 'object') return value
  if (value instanceof Date) return value.toISOString()
  if (ancestors.has(value)) return undefined
  ancestors.add(value)
  try {
    if (Array.isArray(value)) {
      return value.map(item => {
        const cloned = toSerializable(item, ancestors)
        return cloned === undefined ? null : cloned
      })
    }
    const out: Record<string, any> = {}
    for (const [key, item] of Object.entries(value)) {
      const cloned = toSerializable(item, ancestors)
      if (cloned !== undefined) out[key] = cloned
    }
    return out
  } finally {
    ancestors.delete(value)
  }
}

// 生成无序列表富文本，供专业技能分组描述复用
function bulletList(items: string[]): string {
  return `<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>`
}

const SKILL_AI_ITEMS = [
  '熟悉 RAG 工程链路：文档解析与结构切分、父子块检索、Elasticsearch BM25 + Qdrant 向量双路召回、RRF 融合、Cross-Encoder 精排、ACL 权限过滤与引用溯源；熟悉检索效果量化评估与 ONNX int8 量化部署。',
  '熟悉 Agent 运行时与工具治理：Plan-and-Solve 任务规划、能力注册表与分层路由、工具参数 Schema 校验、失败归类、证据校验、写操作确认、SQLite StateDict 挂起与重放、MCP 只读接入、双模型故障切换、SSE 流式交互与 Outbox 对账。',
  '熟悉 LangGraph 编排与 Context Engineering，实践 Multi-Query、HyDE、问题改写、上下文组装、前缀缓存友好提示词组织、单路检索失败降级与无结果兜底。',
  '熟悉大模型与多模态应用：OpenAI / DeepSeek / Claude / GLM 等模型 API 接入、Function Calling / Tool Use、结构化输出、上下文与 Token 成本控制；图片分析、提示词反推、同款生成、图片编辑与视频生成等能力封装与异步任务状态推送；了解 Agent Skills、LoRA / QLoRA、AWQ 量化与 Ollama / vLLM 本地推理等生态。',
]

const SKILL_DEV_ITEMS = [
  '前端：掌握 Vue 3 / TypeScript / Composition API / UniApp，熟悉 Pinia、Vue Router、Vite、Element Plus、Tailwind CSS、ECharts，具备组件抽象、富文本交互与前端工程化能力。',
  '后端与数据：熟悉 Java 17 / Spring Boot 3 / Spring Security / MyBatis-Plus / MySQL / Flyway，能独立完成 REST API、权限控制、数据建模与数据库版本管理；熟悉 Python / FastAPI、NestJS / Prisma、MongoDB / Redis，能完成 SSE 流式响应与 Docker Compose 部署。',
  '工程可靠性：实践接口限流、幂等去重、审计脱敏、SSRF 防护、错误监控与性能优化；熟悉微信登录支付、腾讯云 COS 与 JWT。',
]

// 钉群智枢项目描述（同一内容只在项目模块展开，工作经历与个人优势不再重复细节）
const DING_BOT_DESCRIPTION = `<p><strong>项目背景：</strong>面向钉钉群协作场景，构建事件驱动的 Agent 运行时。@ 机器人可完成查人、查文档、查日程、群聊总结、待办/通知等任务；模型只负责意图理解与自然语言生成，事实获取全部经过工具与证据校验，避免编造、越权写操作与答非所问。</p><p><strong>核心工作：</strong></p><ol><li>设计六阶段 Agent 流水线（准入 → 意图 → 计划 → 覆盖 → 发送 → 降级）与单一发送出口，保证单条消息只发送一次、子问题全覆盖、模型故障显式告知。</li><li>建立能力注册表与分层路由：由能力注册表统一派生意图路由、工具白名单、快路径与提示词示例；快路径按「不可信来源默认拒绝 + 声明式 guard」执行，语义槽位缺失时交回意图模型。</li><li>实现计划执行与工具治理：工具参数 Schema 校验、别名归一与意图槽位补齐；工具失败统一归类且不计入证据；计划支持非法步骤局部隔离、依赖剪枝、同轮超时复用与并发预算控制。</li><li>实现写操作确认与消息可靠性：基于 SQLite StateDict 挂起待确认写操作，用户本人确认后重放同一次调用；出站使用 Outbox 状态机处理未知结果与对账，并以单实例文件锁避免重复回复；接入 MCP 只读能力（streamable HTTP / stdio、服务级白名单）。</li><li>构建群聊检索与分层记忆：群聊检索限定当前群、内存内排序并按 messageId 去重；长期记忆支持 FTS5/BM25、可选 embedding、时间近因与 RRF 融合，写入前对事实、数字与结论做证据锚定。</li></ol><p><strong>结果：</strong>真实模型 750 次路由验收中能力识别有效率 100%，能力与意图双写一致 375/375；核心不变量由自动化架构守卫与回放验证保障。</p><p class="tech-keywords"><strong>技术关键词：</strong>Python · 钉钉开放接口 · LLM API · Plan-and-Solve · MCP · GitLab · Jenkins · SQLite StateDict · FTS5/BM25 · RRF · Outbox · SSE · AST 架构守卫</p>`

// 问源项目描述
const WENYUAN_DESCRIPTION = `<p><strong>项目背景：</strong>面向企业制度、合同及操作文档问答场景，构建支持私有化内网部署的权限感知 RAG 知识库；回答返回文件名、章节、页码与原文片段引用，并通过 ACL 限制候选文档范围，防止越权检索与无依据回答。</p><p><strong>核心工作：</strong></p><ol><li>从 0→1 构建文档解析、结构切分、索引、检索与引用生成链路，支持结构感知切分、父子块检索与父块去重。</li><li>使用 LangGraph 编排问题改写（Multi-Query / HyDE）、召回、重排、上下文组装与生成节点，支持不同回答入口复用检索逻辑。</li><li>并行接入 Elasticsearch BM25 与 Qdrant 向量检索，以 RRF 融合候选排名，再经 bge-reranker-v2-m3 Cross-Encoder 精排，兼顾编号/制度名字面命中与口语化语义召回。</li><li>将用户、部门与角色 ACL 条件下推至 Elasticsearch / Qdrant 两路预过滤；实现单路径检索失败降级、无结果直接返回、前缀缓存友好 Prompt 组装与分阶段耗时观测。</li><li>支持 ONNX int8 量化与无 GPU 单机 CPU 私有化部署，适配内网环境资源约束。</li></ol><p><strong>结果：</strong>离线评测 Top1 90%、Top3 100%，并以 Recall@K / MRR / nDCG@K 评估检索与排序效果。</p><p class="tech-keywords"><strong>技术关键词：</strong>Python · FastAPI · LangGraph · Elasticsearch BM25 · Qdrant · bge-m3 · bge-reranker-v2-m3 · MinerU · RRF · ACL · 父子块 · ONNX · PostgreSQL · MinIO</p>`

const AGENT_LOW_CODE_DESCRIPTION = `<p><strong>项目背景：</strong>面向大屏搭建与可视化编辑场景，构建 AI 驱动的低代码大屏搭建平台。系统将自然语言交互与 Schema 驱动画布结合，用户可创建大屏、调整组件并配置数据绑定；模型生成与二次校验结果转换为 JSON Patch 增量操作，配合 SSE 实时推送执行阶段与画布变更，提升搭建效率与交互体验。</p><p><strong>指标与效果：</strong>以 Router Agent → LLM → Reflection 分阶段编排与二次校验约束模型输出，将修改建议转换为 JSON Patch 增量操作；SSE 推送意图识别、生成、反思校验和画布修改事件；Monorepo 共享组件模型、接口类型、事件契约与 46 个错误码，降低前后端契约漂移。</p><p><strong>我的职责：</strong></p><ol><li>从 0→1 搭建 AI 驱动低代码大屏平台，将自然语言交互与 Schema 驱动画布结合，支持大屏创建、组件增删修改、数据绑定及版本快照。</li><li>实现关键词意图路由、模型生成、二次模型校验（Reflection）的分阶段流程，将修改建议转换为 JSON Patch 增量操作，降低模型直接改写画布的不确定性。</li><li>基于 SSE 推送意图识别、生成、反思校验和画布修改事件，让前端实时展示执行阶段并接收增量变更。</li><li>抽象 OpenAI、Claude、GLM 模型适配器，在 Monorepo 中共享组件模型、接口类型、事件契约与错误码，统一多模型接入与前后端类型。</li><li>配套画布管理（Schema CRUD / 循环检测）、数据视图（MySQL / MongoDB / Redis）、版本快照及 Docker Compose 配置，支持可视化编辑、数据接入与本地部署，形成 AI 交互与可视化编辑结合的全栈实践。</li></ol><p class="tech-keywords"><strong>技术关键词：</strong>Vue 3 · TypeScript · Pinia · ECharts · NestJS · Prisma · MySQL · MongoDB · Redis · SSE · JSON Patch · OpenAI / Claude / GLM · Monorepo · Docker Compose</p>`

const WORK_EXPERIENCE_DESCRIPTION = `<p class="exp-product"><strong>负责产品：</strong>问源（企业文档 RAG 知识库）、钉群智枢（钉钉办公与研发协同 Agent）</p><ul><li>负责两款企业级 AI 应用的需求理解、架构设计、开发实现与部署验证，覆盖 RAG 知识库、Agent 运行时、模型接入、工具编排、权限控制与前端交互闭环。</li><li>协同前后端与测试完成联调、部署上线与线上问题排查，持续推动迭代优化。</li></ul>`

// ===== Shared Default Resume Data =====
// Single source of truth for default template content
// 结构：个人信息 → 教育经历 → 专业技能 → 工作经历 → 项目经历 → 其他个人作品 → 个人优势
const DEFAULT_RESUME_CONTENT = {
  name: '邹京龙',
  position: '求职意向：AI 应用开发工程师 / AI Agent 开发工程师',
  phone: '15170770329',
  email: '675350014@qq.com',
  location: '深圳',
  portfolio: 'github.com/zoujinglong666',
  github: 'github.com/zoujinglong666',
  summary: '聚焦企业级 AI Agent 与 RAG 工程落地，负责钉钉办公与研发协同 Agent 钉群智枢、权限感知 RAG 知识库问源的核心开发，并独立完成已上线 AI 内容创作小程序图灵绘境。熟练使用 Python / FastAPI 构建可上线的 Agent 与 RAG 服务，具备 Vue 3 / TypeScript、Java / Spring Boot 全栈交付能力，日常高频使用 Codex 等 AI 编程工具进行需求拆解、实现与验证。',

  education: [
    {
      school: '江西应用科技学院',
      degree: '本科',
      major: '软件工程',
      dateRange: '2017.09 ~ 2021.07',
      description: ''
    },
  ],

  // 专业技能：按分组标题 + 要点列表，只列能力项，不重复项目成果
  skills: [
    { name: 'AI 应用开发', content: bulletList(SKILL_AI_ITEMS) },
    { name: '开发技术', content: bulletList(SKILL_DEV_ITEMS) },
  ],

  // 工作经历：只写公司层面的产品范围与职责，不展开具体项目细节
  experience: [
    {
      company: '深圳创通易购科技有限公司',
      position: 'AI 应用开发工程师',
      dateRange: '2024.03 ~ 至今',
      description: WORK_EXPERIENCE_DESCRIPTION,
    },
  ],

  // 项目经历：每段经历只在此处展开
  projects: [
    {
      name: '钉群智枢',
      role: '钉钉办公与研发协同 Agent｜AI 应用开发 · 端到端 Owner · 从 0→1',
      dateRange: '2026.12 ~ 至今',
      description: DING_BOT_DESCRIPTION,
      link: 'https://github.com/zoujinglong666/ding-bot'
    },
    {
      name: '问源',
      role: '企业级权限感知 RAG 知识库｜AI 应用开发 · 端到端 Owner · 从 0→1',
      dateRange: '2026.11 ~ 至今',
      description: WENYUAN_DESCRIPTION,
      link: 'https://github.com/zoujinglong666/WenYuan'
    },
  ],

  // 其他个人作品：保留 3 个核心代表项目，一条说明技术栈与核心能力
  otherWorks: [
    {
      name: '图灵绘境',
      content: '已上线 AI 内容创作小程序：UniApp + Vue 3 + Java 17 / Spring Boot 3 + SSE + 腾讯云 COS，覆盖微信小程序与 H5，落地图片分析、提示词反推、同款生成、图片编辑与视频生成；基于 Spring Security + JWT、MyBatis-Plus + Flyway 与 COS 预签名直传，打通微信登录、游客/会员/积分与支付闭环。'
    },
    {
      name: 'ForgeFlow 研流',
      content: 'React 19 + TypeScript + Vite + FastAPI + SQLAlchemy 2 + SQLite + DeepSeek：MVP 阶段 0–3 跑通项目 → 素材 → 需求画布 → AI 分析 → 人工审核 → 正式需求树与版本 → 文档中心 → 开发任务/计划 → 风险评估 → 审批 → 质量门禁闭环，AI Provider 支持离线 Mock、DeepSeek 与 OpenAI 兼容接口（github.com/zoujinglong666/ForgeFlow）。'
    },
    {
      name: '闪聘 · 简历编辑器',
      content: 'Vue 3 + TypeScript + Vite：本地优先的中文简历编辑器，支持自由编排画布、实时预览、PDF 矢量 / PNG / HTML / Word / Markdown / JSON 导出、37+ 行业模板、JD 智能优化与外部大模型 AI 助手，配套 ATS 兼容性检查与本地启发式评分；已部署 Vercel 可在线体验（resume-editer-p8g3.vercel.app）。'
    },
  ],

  // 个人优势：只写差异化能力定位，不复述项目细节与指标
  strengths: [
    { title: '端到端 Owner', content: '能独立承担 AI 应用从需求拆解、架构设计、工具集成到前后端实现、部署与评测的完整交付。' },
    { title: '工程治理意识', content: '重视架构边界、证据校验、权限与写操作安全、故障降级与可观测性，习惯用回归用例与回放验证改动。' },
    { title: '检索与上下文工程', content: '能从切分、混合召回、精排、权限过滤到引用溯源设计 RAG 链路，并围绕准确率与可追溯性做评估调优。' },
    { title: 'AI 辅助研发', content: '日常高频使用 Codex 等 AI 编程工具进行需求拆解、实现与验证，持续跟进 MCP、Agent Skills 等生态并落地到项目。' },
  ]
}

// ===== Default Module Items =====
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
      items: d.experience.map((exp, i) => ({ id: `item_exp_00${i + 1}`, ...exp }))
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
      style: { fontSize: 16, color: '#1E4FA3', marginTop: 4, marginBottom: 12 },
    }),

    // ── Contact Info ──
    el('text', {
      content: `电话：${d.phone}  |  邮箱：${d.email}  |  城市：${d.location}  |  GitHub：${d.portfolio}`,
      style: { fontSize: 12, color: '#666', marginBottom: 16 },
    }),

    // ── Divider ──
    el('divider'),

    // ── Education ──
    ...mod('教育经历', 'education', d.education.map(edu => itemHtml(
      `<div style="margin-bottom:10px">
        <div style="display:flex;justify-content:space-between;align-items:baseline">
          <strong style="font-size:var(--font-size-lg);color:#1a1a2e">${edu.school}</strong>
          <span style="font-size:var(--font-size-sm);color:#888">${edu.dateRange}</span>
        </div>
        <div style="font-size:var(--font-size-sm);color:#555;margin:2px 0">${edu.degree} · ${edu.major}</div>
      </div>`
    ))),

    // ── Skills ──
    ...mod('专业技能', 'skill', d.skills.map(sk => itemHtml(
      /^<(?:ul|ol)\b/i.test(sk.content)
        ? `<div style="font-size:var(--font-size-sm);line-height:1.7;color:#444;margin-bottom:8px">
            <div style="font-size:var(--font-size-base);font-weight:700;color:#1a1a2e;margin-bottom:2px">${sk.name}</div>${sk.content}
          </div>`
        : `<div style="font-size:var(--font-size-sm);line-height:1.7;color:#444;margin-bottom:4px">
            <strong style="color:#1a1a2e">${sk.name}：</strong>${sk.content}
          </div>`
    ))),

    // ── Work Experience ──
    ...mod('工作经历', 'experience', d.experience.map(exp => itemHtml(
      `<div style="margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;align-items:baseline">
          <div><strong style="font-size:var(--font-size-lg);color:#1a1a2e">${exp.company}</strong><span style="font-size:var(--font-size-sm);color:#555;margin-left:6px">${exp.position}</span></div>
          <span style="font-size:var(--font-size-sm);color:#888">${exp.dateRange}</span>
        </div>
        <div style="font-size:var(--font-size-sm);color:#444;line-height:1.7;margin-top:6px">${exp.description}</div>
      </div>`
    ))),

    // ── Projects ──
    ...mod('项目经历', 'project', d.projects.map(prj => itemHtml(
      `<div style="margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;align-items:baseline">
          <strong style="font-size:var(--font-size-lg);color:#1a1a2e">${prj.name}</strong>
          <span style="font-size:var(--font-size-sm);color:#888">${prj.dateRange}</span>
        </div>
        <div style="font-size:var(--font-size-sm);color:#1E4FA3;margin:2px 0">${prj.role}</div>
        <div style="font-size:var(--font-size-sm);color:#444;line-height:1.7;margin-top:6px">${prj.description}</div>
        ${prj.link ? `<div style="font-size:var(--font-size-sm);color:#1E4FA3">链接：${prj.link}</div>` : ''}
      </div>`
    ))),

    // ── Other Works ──
    ...mod('其他个人作品', 'custom', d.otherWorks.map(w => itemHtml(
      `<div style="font-size:var(--font-size-sm);line-height:1.7;color:#444;margin-bottom:3px">
        <strong style="color:#1a1a2e">${w.name}</strong><br/>${w.content}
      </div>`
    ))),

    // ── Strengths ──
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
    theme: { id: 'cobalt', name: 'Cobalt', primaryColor: '#1E4FA3', accentColor: '#2563EB' },
    globals: { elementDefaults: {} },
    schemaVersion: 2,
  }
}
export const THEME_PRESETS: ThemePreset[] = [
  // 15 个克制的简历主题：低饱和墨色 + 暖白纸感背景，适合打印与屏幕阅读
  { name: '青瓦', id: 'default', primaryColor: '#2F5D73', accentColor: '#5B8EA8', bgColor: '#F5F8FA', surfaceColor: '#FFFFFF', textPrimary: '#333A42', textSecondary: '#657888', borderColor: '#D7E0E7' },
  { name: '藏蓝', id: 'navy', primaryColor: '#23456B', accentColor: '#4C6E96', bgColor: '#F4F7FB', surfaceColor: '#FFFFFF', textPrimary: '#333A42', textSecondary: '#617387', borderColor: '#D4DDE8' },
  { name: '钴蓝', id: 'cobalt', primaryColor: '#1E4FA3', accentColor: '#4B74BD', bgColor: '#F4F7FD', surfaceColor: '#FFFFFF', textPrimary: '#333A42', textSecondary: '#61789E', borderColor: '#D4DDF0' },
  { name: '黛蓝', id: 'slate', primaryColor: '#3A4A5C', accentColor: '#62748A', bgColor: '#F5F7F9', surfaceColor: '#FFFFFF', textPrimary: '#333A42', textSecondary: '#697887', borderColor: '#D6DDE5' },
  { name: '墨石', id: 'graphite', primaryColor: '#3B3F48', accentColor: '#6A6F7A', bgColor: '#F6F6F7', surfaceColor: '#FFFFFF', textPrimary: '#333A42', textSecondary: '#74777F', borderColor: '#DEDFE2' },
  { name: '松烟', id: 'green', primaryColor: '#3C6353', accentColor: '#648C7C', bgColor: '#F4F8F6', surfaceColor: '#FFFFFF', textPrimary: '#333A42', textSecondary: '#687F75', borderColor: '#D1DFD8' },
  { name: '竹青', id: 'teal', primaryColor: '#2C6E68', accentColor: '#5C938E', bgColor: '#F2F8F7', surfaceColor: '#FFFFFF', textPrimary: '#333A42', textSecondary: '#64827F', borderColor: '#CDE2E0' },
  { name: '墨绿', id: 'forest', primaryColor: '#27523F', accentColor: '#557F6A', bgColor: '#F3F7F4', surfaceColor: '#FFFFFF', textPrimary: '#333A42', textSecondary: '#668073', borderColor: '#D0DFD6' },
  { name: '橄榄', id: 'olive', primaryColor: '#5B6340', accentColor: '#858C6A', bgColor: '#F7F8F2', surfaceColor: '#FFFFFF', textPrimary: '#333A42', textSecondary: '#7B7F6C', borderColor: '#DEE1CF' },
  { name: '琥珀', id: 'amber', primaryColor: '#96682B', accentColor: '#BC915B', bgColor: '#FBF8F1', surfaceColor: '#FFFFFF', textPrimary: '#333A42', textSecondary: '#867763', borderColor: '#ECE1CC' },
  { name: '檀木', id: 'brown', primaryColor: '#6B5342', accentColor: '#977E6C', bgColor: '#F9F6F3', surfaceColor: '#FFFFFF', textPrimary: '#333A42', textSecondary: '#7B6F67', borderColor: '#E2D9D1' },
  { name: '沙褐', id: 'sand', primaryColor: '#7A674C', accentColor: '#A18D72', bgColor: '#F9F7F2', surfaceColor: '#FFFFFF', textPrimary: '#333A42', textSecondary: '#7D7466', borderColor: '#E5DDCF' },
  { name: '朱砂', id: 'wine', primaryColor: '#8C3F4B', accentColor: '#B26873', bgColor: '#FAF5F6', surfaceColor: '#FFFFFF', textPrimary: '#333A42', textSecondary: '#806D71', borderColor: '#E8D6D9' },
  { name: '绛紫', id: 'plum', primaryColor: '#58466E', accentColor: '#806E98', bgColor: '#F7F5FA', surfaceColor: '#FFFFFF', textPrimary: '#333A42', textSecondary: '#736B80', borderColor: '#DDD7E6' },
  { name: '绯红', id: 'rose', primaryColor: '#9A4A5C', accentColor: '#BE7888', bgColor: '#FBF5F6', surfaceColor: '#FFFFFF', textPrimary: '#333A42', textSecondary: '#826D72', borderColor: '#EAD8DC' },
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
  const config = ref<ResumeConfig>({ ...DEFAULT_RESUME_CONFIG })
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
  // 当前版本的 JD 匹配分析结果（随版本保存，供 AI 面板与版本管理器共享）
  const jdMatch = ref<JdMatchResult | null>(null)
  // 切换版本时检测到未保存修改，挂起等待用户选择「保存并切换 / 放弃修改并切换 / 取消」
  const pendingSwitchVersionId = ref<string | null>(null)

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
      document.documentElement.style.setProperty('--primary-rgb', hexToRgbChannels(config.value.primaryColor))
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
      // 自动保存后给出提示（状态栏「草稿已保存」）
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
    root.style.setProperty('--primary-rgb', hexToRgbChannels(theme.primaryColor))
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
    document.documentElement.style.setProperty('--primary-rgb', hexToRgbChannels(color))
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
  const DEFAULT_APPEARANCE: ResumeConfig = DEFAULT_RESUME_CONFIG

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
  function deepClone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value))
  }

  function newVersionId(): string {
    return `ver_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
  }

  function saveVersion(name: string): string {
    const id = newVersionId()
    const now = new Date().toISOString()
    versions.value.push({
      id,
      name: name.trim() || `版本 ${versions.value.length + 1}`,
      data: exportData(),
      createdAt: now,
      updatedAt: now,
      targetRole: targetRole.value,
      jobDescription: jobDescription.value,
      jdMatch: jdMatch.value ? deepClone(jdMatch.value) : null,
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
      v.targetRole = targetRole.value
      v.jobDescription = jobDescription.value
      v.jdMatch = jdMatch.value ? deepClone(jdMatch.value) : null
      v.updatedAt = new Date().toISOString()
    }
  }

  function loadVersion(id: string) {
    const v = versions.value.find(x => x.id === id)
    if (!v) return
    // 加载时深拷贝，避免当前编辑直接改写版本快照（否则保存的版本会随当前内容一起变）
    importData(deepClone(v.data))
    activeVersionId.value = id
    targetRole.value = v.targetRole ?? ''
    jobDescription.value = v.jobDescription ?? ''
    jdMatch.value = v.jdMatch ? deepClone(v.jdMatch) : null
    applyCssVarsFromConfig()
  }

  function deleteVersion(id: string) {
    versions.value = versions.value.filter(x => x.id !== id)
    if (activeVersionId.value === id) activeVersionId.value = null
    if (pendingSwitchVersionId.value === id) pendingSwitchVersionId.value = null
  }

  function renameVersion(id: string, name: string) {
    const v = versions.value.find(x => x.id === id)
    if (v) v.name = name.trim() || v.name
  }

  /** 更新指定版本的元数据（名称 / 目标岗位 / JD）；修改 JD 后旧匹配分析失效 */
  function updateVersionMeta(id: string, patch: { name?: string; targetRole?: string; jobDescription?: string }) {
    const v = versions.value.find(x => x.id === id)
    if (!v) return
    if (patch.name !== undefined) v.name = patch.name.trim() || v.name
    if (patch.targetRole !== undefined) v.targetRole = patch.targetRole
    if (patch.jobDescription !== undefined) {
      const nextJd = patch.jobDescription
      if (nextJd !== (v.jobDescription ?? '')) {
        v.jdMatch = null
        if (activeVersionId.value === id) jdMatch.value = null
      }
      v.jobDescription = nextJd
    }
    if (activeVersionId.value === id) {
      if (patch.targetRole !== undefined) targetRole.value = patch.targetRole
      if (patch.jobDescription !== undefined) jobDescription.value = v.jobDescription ?? ''
    }
    v.updatedAt = new Date().toISOString()
  }

  /** 复制指定版本（内容 + JD 元数据 + 匹配结果），不自动切换 */
  function duplicateVersion(id: string, name?: string): string | null {
    const src = versions.value.find(x => x.id === id)
    if (!src) return null
    const now = new Date().toISOString()
    const copy: ResumeVersion = {
      id: newVersionId(),
      name: (name ?? '').trim() || `${src.name} 副本`,
      data: deepClone(src.data),
      createdAt: now,
      updatedAt: now,
      targetRole: src.targetRole ?? '',
      jobDescription: src.jobDescription ?? '',
      jdMatch: src.jdMatch ? deepClone(src.jdMatch) : null,
    }
    versions.value.push(copy)
    return copy.id
  }

  /** 基于当前简历内容，按 JD 新建版本；activate=false 时只创建不切换 */
  function createVersionWithJd(payload: {
    name: string
    targetRole?: string
    jobDescription?: string
    activate?: boolean
  }): string {
    const id = newVersionId()
    const now = new Date().toISOString()
    const role = (payload.targetRole ?? '').trim()
    const jd = payload.jobDescription ?? ''
    versions.value.push({
      id,
      name: payload.name.trim() || role || `版本 ${versions.value.length + 1}`,
      data: exportData(),
      createdAt: now,
      updatedAt: now,
      targetRole: role,
      jobDescription: jd,
      jdMatch: null,
    })
    if (payload.activate !== false) {
      activeVersionId.value = id
      targetRole.value = role
      jobDescription.value = jd
      jdMatch.value = null
    }
    return id
  }

  /** 保存 JD 匹配分析结果到当前版本 */
  function setJdMatch(result: JdMatchResult | null) {
    const next = result ? deepClone(result) : null
    jdMatch.value = next
    const v = versions.value.find(x => x.id === activeVersionId.value)
    if (v) {
      v.jdMatch = next ? deepClone(next) : null
      v.updatedAt = new Date().toISOString()
    }
  }

  // 当前简历内容/元数据是否与激活版本快照不一致
  const activeVersion = computed(() => versions.value.find(v => v.id === activeVersionId.value) ?? null)
  const activeVersionName = computed(() => activeVersion.value?.name ?? '')
  const activeVersionDirty = computed(() => {
    const v = activeVersion.value
    if (!v) return false
    const currentContent = JSON.stringify({ config: config.value, avatar: avatar.value, modules: modules.value })
    const savedContent = JSON.stringify({ config: v.data.config, avatar: v.data.avatar, modules: v.data.modules })
    if (currentContent !== savedContent) return true
    return (targetRole.value || '') !== (v.targetRole || '')
      || (jobDescription.value || '') !== (v.jobDescription || '')
  })

  /** 请求切换版本：有未保存修改时先挂起，由全局弹窗确认 */
  function requestSwitchVersion(id: string) {
    if (!versions.value.some(v => v.id === id)) return
    if (id === activeVersionId.value) return
    if (activeVersionId.value && activeVersionDirty.value) {
      pendingSwitchVersionId.value = id
      return
    }
    loadVersion(id)
  }

  /** 处理挂起的切换（save=先保存当前版本再切换 / discard=放弃修改直接切换） */
  function resolvePendingSwitch(action: 'save' | 'discard' | 'cancel') {
    const targetId = pendingSwitchVersionId.value
    pendingSwitchVersionId.value = null
    if (!targetId || action === 'cancel') return
    if (action === 'save') updateActiveVersion()
    loadVersion(targetId)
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
    config, avatar, modules, lastSaved, contentVersion,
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
    versions, activeVersionId, jdMatch, pendingSwitchVersionId, activeVersion, activeVersionName, activeVersionDirty,
    saveVersion, updateActiveVersion, loadVersion, deleteVersion, renameVersion,
    updateVersionMeta, duplicateVersion, createVersionWithJd, setJdMatch, requestSwitchVersion, resolvePendingSwitch,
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
    storage: dbStorage,
    debug: true,
    serializer: {
      serialize: (data: any) => JSON.stringify(toSerializable(data)),
      deserialize: (data: string) => {
        try { return JSON.parse(data) } catch { return {} }
      },
    },
    pick: ['config', 'avatar', 'modules', 'lastSaved', 'selectedModuleId', 'currentPhase', 'docRef', 'useNewModel', 'selectedElementId', 'templates', 'contentVersion', 'versions', 'activeVersionId', 'targetRole', 'jobDescription', 'jdMatch', 'startModeChosen'],
    afterHydrate: (ctx: any) => {
      // 安全边界：localStorage 内容可能被恶意导入文件污染，恢复后先清洗富文本字段
      // （渲染出口仍会再洗一次，此处为纵深防御，避免脏数据留在 store 里被导出传播）
      sanitizeRichTextFields(ctx.store.modules)
      sanitizeRichTextFields(ctx.store.docRef)

      // 已有本地数据的老用户不弹「开始方式」选择，避免打扰
      // （全新用户 localStorage 里没有这份 key，才会看到三选一）
      try {
        if (!ctx.store.startModeChosen && localStorage.getItem('resume-editor-data')) {
          ctx.store.startModeChosen = true
        }
      } catch {
        // 隐私模式等场景下 localStorage 不可用，忽略即可
      }

      // 旧版本没有 targetRole 时，按已知版本名补默认目标岗位（可在版本管理器修改；不写 JD）
      const legacyVersionRoles: Record<string, string> = {
        'Agent 平台版 · 钉群智枢优先': 'AI Agent 平台开发工程师',
        '企业 RAG 提效版 · 问源优先': '企业 RAG / AI 应用开发工程师',
        'Agent Harness 版 · 运行时/安全/评测': 'Agent Harness / 运行时开发工程师',
        'AI 全栈交付版 · Python/Java/Vue': 'AI 全栈应用开发工程师',
        '企业协同集成版 · 钉钉/业务系统': '企业协同 / 钉钉集成开发工程师',
      }
      if (Array.isArray(ctx.store.versions)) {
        for (const v of ctx.store.versions) {
          if (!v.targetRole && legacyVersionRoles[v.name]) v.targetRole = legacyVersionRoles[v.name]
        }
        const active = ctx.store.versions.find((v: any) => v.id === ctx.store.activeVersionId)
        if (active && !ctx.store.targetRole && active.targetRole) ctx.store.targetRole = active.targetRole
      }
      // 迁移旧数据：保留用户已有内容；为空或仍是旧内置示例模板时重建默认内容，并升级版本号
      const version = ctx.store.contentVersion ?? 0
      if (version < CURRENT_CONTENT_VERSION) {
        if (!ctx.store.modules || ctx.store.modules.length === 0 || hasLegacyTemplateContent(ctx.store.modules)) {
          ctx.store.modules = createDefaultModules()
          ctx.store.config = { ...DEFAULT_RESUME_CONFIG }
        } else {
          if (version < 4) {
            // 同步用户确认后的 钉钉-bot 项目描述
            const projectModule = ctx.store.modules.find((m: ResumeModule) => m.type === 'project')
            const dingBot = projectModule?.items?.find((it: any) => it.name === 'ding-bot' || it.name === '钉钉-bot')
            if (dingBot) dingBot.description = DING_BOT_DESCRIPTION
          }
          if (version < 5) {
            // 只保留 AI 应用项目与经历：移除非 AI 项目/工作经历，统一 钉钉-bot 写法，
            // 并同步图片参考风格的「其他个人作品」「个人优势」精简表述
            const defaults = createDefaultModules()
            const nonAiProjectNames = new Set(['企业 WMS 仓储管理平台', '企业前端基础设施与可观测性建设'])
            ctx.store.modules = ctx.store.modules
              .filter((m: ResumeModule) => m.type !== 'experience')
              .map((m: ResumeModule) => {
                if (m.type === 'project') {
                  const items = (m.items || []).filter((it: any) => !nonAiProjectNames.has(it.name))
                  const bot = items.find((it: any) => it.name === 'ding-bot' || it.name === '钉钉-bot')
                  if (bot) {
                    bot.name = '钉钉-bot'
                    bot.description = DING_BOT_DESCRIPTION
                  }
                  m.items = bot ? [bot, ...items.filter((it: any) => it !== bot)] : items
                } else if (m.type === 'custom' || m.type === 'strength' || m.type === 'skill') {
                  const def = defaults.find((d: ResumeModule) => d.type === m.type)
                  if (def) {
                    m.items = def.items.map((it: any, idx: number) => ({ ...it, id: m.items?.[idx]?.id || it.id }))
                  }
                } else if (m.type === 'personal') {
                  const p = m.items?.[0]
                  if (p?.summary && p.summary.includes('具备企业级 WMS 与前端工程基础设施开发经验')) {
                    p.summary = DEFAULT_RESUME_CONTENT.summary
                  }
                }
                return m
              })
            ctx.store.modules.forEach((m: ResumeModule, idx: number) => { m.order = idx })
          }
          if (version < 6) {
            // 专业技能改为「分组标题 + 要点列表」样式，保留既有条目 id
            const skillModule = ctx.store.modules.find((m: ResumeModule) => m.type === 'skill')
            const defSkill = createDefaultModules().find((m: ResumeModule) => m.type === 'skill')
            if (skillModule && defSkill) {
              skillModule.items = defSkill.items.map((it: any, idx: number) => ({ ...it, id: skillModule.items?.[idx]?.id || it.id }))
            }
          }
          if (version < 7) {
            // WenYuan / agent-low-code 同步「项目背景 + 核心工作」写法
            const projectModule = ctx.store.modules.find((m: ResumeModule) => m.type === 'project')
            const wenyuan = projectModule?.items?.find((it: any) => it.name === 'WenYuan')
            if (wenyuan) wenyuan.description = WENYUAN_DESCRIPTION
            const agentLowCode = projectModule?.items?.find((it: any) => it.name === 'agent-low-code')
            if (agentLowCode) agentLowCode.description = AGENT_LOW_CODE_DESCRIPTION
          }
          if (version < 8) {
            // 其他个人作品补充 GitHub 代表项目，保留既有条目 id
            const customModule = ctx.store.modules.find((m: ResumeModule) => m.type === 'custom' && m.title === '其他个人作品')
            const defCustom = createDefaultModules().find((m: ResumeModule) => m.type === 'custom' && m.title === '其他个人作品')
            if (customModule && defCustom) {
              customModule.items = defCustom.items.map((it: any, idx: number) => ({ ...it, id: customModule.items?.[idx]?.id || it.id }))
            }
          }
          if (version < 9) {
            // ASU 式全面优化：同步 3 个核心项目（背景/指标与效果/我的职责/技术关键词）、3 个其他作品、技能与个人优势，保留 id 与个人占位信息
            const defaults = createDefaultModules()
            ctx.store.modules = ctx.store.modules.map((m: ResumeModule) => {
              if (m.type === 'skill' || m.type === 'strength') {
                const def = defaults.find((d: ResumeModule) => d.type === m.type)
                if (def) {
                  m.items = def.items.map((it: any, idx: number) => ({ ...it, id: m.items?.[idx]?.id || it.id }))
                }
              } else if (m.type === 'custom' && m.title === '其他个人作品') {
                const def = defaults.find((d: ResumeModule) => d.type === 'custom' && d.title === '其他个人作品')
                if (def) {
                  m.items = def.items.map((it: any, idx: number) => ({ ...it, id: m.items?.[idx]?.id || it.id }))
                }
              } else if (m.type === 'project') {
                const defProj = defaults.find((d: ResumeModule) => d.type === 'project')
                if (defProj) {
                  m.items = defProj.items.map((it: any, idx: number) => {
                    const cur = m.items?.find((x: any) => x.link && it.link && x.link === it.link) || m.items?.[idx]
                    return { ...it, id: cur?.id || it.id, dateRange: cur?.dateRange || it.dateRange }
                  })
                }
              } else if (m.type === 'personal') {
                const info = m.items?.[0]
                if (info) info.summary = DEFAULT_RESUME_CONTENT.summary
              }
              return m
            })
          }
          if (version < 10) {
            // 项目名称中文化：钉钉-bot → 钉群智枢，WenYuan → 问源（链接与其余内容不变）
            const projectModule = ctx.store.modules.find((m: ResumeModule) => m.type === 'project')
            if (projectModule?.items) {
              projectModule.items = projectModule.items.map((it: any) => {
                if (it.name === '钉钉-bot' || it.name === 'ding-bot') return { ...it, name: '钉群智枢' }
                if (it.name === 'WenYuan') return { ...it, name: '问源' }
                return it
              })
            }
            const info = ctx.store.modules.find((m: ResumeModule) => m.type === 'personal')?.items?.[0]
            if (info) info.summary = DEFAULT_RESUME_CONTENT.summary
            const strengthModule = ctx.store.modules.find((m: ResumeModule) => m.type === 'strength')
            const defStrength = createDefaultModules().find((d: ResumeModule) => d.type === 'strength')
            if (strengthModule && defStrength) {
              strengthModule.items = defStrength.items.map((it: any, idx: number) => ({ ...it, id: strengthModule.items?.[idx]?.id || it.id }))
            }
          }
          if (version < 11) {
            // 在专业技能下方补回工作经历模块（放在 skill 之后、project 之前）
            const sorted = [...ctx.store.modules].sort((a, b) => a.order - b.order)
            const defExp = createDefaultModules().find((d: ResumeModule) => d.type === 'experience')
            const skillIdx = sorted.findIndex((m: ResumeModule) => m.type === 'skill')
            const expIdx = sorted.findIndex((m: ResumeModule) => m.type === 'experience')
            if (expIdx >= 0) {
              const [exp] = sorted.splice(expIdx, 1)
              const target = sorted.findIndex((m: ResumeModule) => m.type === 'skill')
              sorted.splice(target >= 0 ? target + 1 : sorted.length, 0, exp)
            } else if (defExp) {
              sorted.splice(skillIdx >= 0 ? skillIdx + 1 : sorted.length, 0, {
                ...defExp,
                id: 'mod_exp_001',
                items: defExp.items.map((it: any) => ({ ...it })),
              })
            }
            sorted.forEach((m: ResumeModule, idx: number) => { m.order = idx })
            ctx.store.modules = sorted
          }
          if (version < 12) {
            // 工作经历改为 AI 应用经历：公司/时间保留原值，岗位与内容同步为 AI 应用方向
            const expModule = ctx.store.modules.find((m: ResumeModule) => m.type === 'experience')
            const expItem = expModule?.items?.[0]
            if (expItem) {
              expItem.position = 'AI 应用开发工程师 / 全栈开发工程师'
              expItem.description = WORK_EXPERIENCE_DESCRIPTION
            }
          }
          if (version < 13) {
            // 补充真实公司/学校信息，并把问源、钉群智枢确认为公司项目（链接与占位日期保留）
            const defaults = createDefaultModules()
            const info = ctx.store.modules.find((m: ResumeModule) => m.type === 'personal')?.items?.[0]
            if (info) info.summary = DEFAULT_RESUME_CONTENT.summary
            const eduModule = ctx.store.modules.find((m: ResumeModule) => m.type === 'education')
            if (eduModule?.items?.[0]) {
              eduModule.items[0].school = '江西应用科技学院'
              eduModule.items[0].degree = '本科'
              if (!eduModule.items[0].major || eduModule.items[0].major.includes('【')) eduModule.items[0].major = '【专业】'
            }
            const expModule = ctx.store.modules.find((m: ResumeModule) => m.type === 'experience')
            if (expModule?.items?.[0]) {
              expModule.items[0].company = '深圳创通易购科技有限公司'
              expModule.items[0].position = 'AI 应用开发工程师'
              expModule.items[0].description = WORK_EXPERIENCE_DESCRIPTION
            }
            const projectModule = ctx.store.modules.find((m: ResumeModule) => m.type === 'project')
            const defProject = defaults.find((m: ResumeModule) => m.type === 'project')
            if (projectModule && defProject) {
              projectModule.items = defProject.items.map((it: any, idx: number) => {
                const cur = projectModule.items?.find((x: any) => x.link && it.link && x.link === it.link) || projectModule.items?.[idx]
                return { ...it, id: cur?.id || it.id, dateRange: cur?.dateRange || it.dateRange }
              })
            }
            for (const type of ['skill', 'strength'] as const) {
              const mod = ctx.store.modules.find((m: ResumeModule) => m.type === type)
              const def = defaults.find((m: ResumeModule) => m.type === type)
              if (mod && def) mod.items = def.items.map((it: any, idx: number) => ({ ...it, id: mod.items?.[idx]?.id || it.id }))
            }
            const customModule = ctx.store.modules.find((m: ResumeModule) => m.type === 'custom' && m.title === '其他个人作品')
            const defCustom = defaults.find((m: ResumeModule) => m.type === 'custom' && m.title === '其他个人作品')
            if (customModule && defCustom) {
              customModule.items = defCustom.items.map((it: any, idx: number) => ({ ...it, id: customModule.items?.[idx]?.id || it.id }))
            }
          }
          if (version < 14) {
            // 教育经历已补入真实学校信息，恢复显示
            const eduModule = ctx.store.modules.find((m: ResumeModule) => m.type === 'education')
            if (eduModule?.items?.[0]?.school && !String(eduModule.items[0].school).includes('【')) {
              eduModule.visible = true
            }
          }
          if (version < 15) {
            // 文案校对：统一标点、术语大小写与职责表述
            const defaults = createDefaultModules()
            const info = ctx.store.modules.find((m: ResumeModule) => m.type === 'personal')?.items?.[0]
            if (info) {
              info.summary = DEFAULT_RESUME_CONTENT.summary
              if (typeof info.position === 'string') {
                info.position = info.position.replace(/^求职意向[：:]\s*/, '求职意向：')
              }
            }
            const expModule = ctx.store.modules.find((m: ResumeModule) => m.type === 'experience')
            if (expModule?.items?.[0]) expModule.items[0].description = WORK_EXPERIENCE_DESCRIPTION
            const projectModule = ctx.store.modules.find((m: ResumeModule) => m.type === 'project')
            const defProject = defaults.find((m: ResumeModule) => m.type === 'project')
            if (projectModule && defProject) {
              const next = defProject.items.map((it: any, idx: number) => {
                const cur = projectModule.items?.find((x: any) => x.link && it.link && x.link === it.link) || projectModule.items?.[idx]
                return { ...it, id: cur?.id || it.id, dateRange: cur?.dateRange || it.dateRange }
              })
              if (projectModule.items?.some((it: any) => it.name === 'agent-low-code')) {
                projectModule.items = next
              }
            }
            for (const type of ['skill', 'strength'] as const) {
              const mod = ctx.store.modules.find((m: ResumeModule) => m.type === type)
              const def = defaults.find((m: ResumeModule) => m.type === type)
              if (mod && def) mod.items = def.items.map((it: any, idx: number) => ({ ...it, id: mod.items?.[idx]?.id || it.id }))
            }
          }
          if (version < 16) {
            // 补充常用 AI 技术栈：LangChain 生态、模型 API / Function Calling、多模态与常见生态概念；同步 Python / FastAPI 服务端能力
            const skillModule = ctx.store.modules.find((m: ResumeModule) => m.type === 'skill')
            const defSkill = createDefaultModules().find((m: ResumeModule) => m.type === 'skill')
            if (skillModule && defSkill) {
              skillModule.items = defSkill.items.map((it: any, idx: number) => ({ ...it, id: skillModule.items?.[idx]?.id || it.id }))
            }
          }
          if (version < 17) {
            // 文案校对：恢复被误改的技能文本（LangGraph（LangChain 生态））
            const skillModule = ctx.store.modules.find((m: ResumeModule) => m.type === 'skill')
            const defSkill = createDefaultModules().find((m: ResumeModule) => m.type === 'skill')
            if (skillModule && defSkill) {
              skillModule.items = defSkill.items.map((it: any, idx: number) => ({ ...it, id: skillModule.items?.[idx]?.id || it.id }))
            }
          }
        }
        if (version < 26) {
          // 内容去重：工作经历只保留公司层面职责，项目细节只在项目经历展开，
          // 个人优势不复述项目成果；同时同步到已有版本快照（保留版本名称/JD/匹配结果）。
          const cleanModules = createDefaultModules()
          ctx.store.modules = JSON.parse(JSON.stringify(cleanModules))
          if (Array.isArray(ctx.store.versions)) {
            for (const v of ctx.store.versions) {
              if (!v?.data?.modules) continue
              v.data.modules = JSON.parse(JSON.stringify(cleanModules))
            }
          }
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
