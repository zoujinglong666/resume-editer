import type { ResumeData, ResumeModule, ResumeConfig } from '../types'

/**
 * 分行业专业简历模板
 * 每个模板都是一份完整的 ResumeData，可通过 store.importData() 直接套用。
 * 描述字段使用纯文本格式（与现有导入路径一致）：
 *   • 项目符号列表，数字编号列表，**加粗**，换行 \n。
 *
 * category 用于模板库分类筛选。
 *
 * 内容遵循「程序员简历优化规范」：
 *   • 个人信息去掉「N 年经验」，职位写强标题；
 *   • 新增「个人优势」模块（真实、客观、具体、非人人都具备，量化）；
 *   • 专业技能按维度展开，用「熟练掌握 / 深入理解」；
 *   • 项目经历：技术栈单列 + 4~7 条「动词 + 技术 + 成果」并量化；
 *   • 工作经历：动词 + 技术 + 成果，带量化指标。
 */

export interface BuiltInTemplate {
  id: string
  name: string
  industry: string // 行业标签
  icon: string // emoji 图标
  color: string // 主题色（与 config.primaryColor 一致）
  description: string // 一句话亮点
  category: string // 分类（技术 / 设计 / 产品运营 / 职能 / 通用）
  data: ResumeData
}

// ── id 生成（避免多模板 id 冲突） ──
let _uid = 0
const nid = (p: string) => `${p}_${Date.now().toString(36)}_${(_uid++).toString(36)}`

interface Edu { school: string; degree: string; major: string; dateRange: string; description: string }
interface Exp { company: string; position: string; dateRange: string; description: string }
interface Proj { name: string; role: string; dateRange: string; description: string; link?: string }
interface Skill { name: string; content: string }
interface Strength { title: string; content: string }
interface Custom { title: string; content: string }

interface TplInput {
  name: string
  position: string
  phone: string
  email: string
  location: string
  summary: string
  education: Edu[]
  strengths: Strength[] // 个人优势（量化、具体）
  experience: Exp[]
  projects: Proj[]
  skills: Skill[]
  custom: Custom[]
}

// 模块顺序：个人信息 → 教育 → 个人优势 → 专业技能 → 工作经历 → 项目经历 → 其他
function buildData(input: TplInput, color: string, config: Partial<ResumeConfig> = {}): ResumeData {
  const cfg: ResumeConfig = {
    theme: 'custom',
    primaryColor: color,
    fontFamily: config.fontFamily ?? 'system-ui, -apple-system, sans-serif',
    fontSize: config.fontSize ?? 14,
    lineHeight: config.lineHeight ?? 1.6,
    pageMargin: config.pageMargin ?? 20,
    marginTop: config.marginTop ?? 12,
    marginRight: config.marginRight ?? 12,
    marginBottom: config.marginBottom ?? 12,
    marginLeft: config.marginLeft ?? 12,
    titleStyle: (config.titleStyle ?? 'underline') as ResumeConfig['titleStyle'],
    moduleGap: config.moduleGap ?? 16,
    itemGap: config.itemGap ?? 8,
    underlineWidth: config.underlineWidth ?? 2,
  }
  const allModules: ResumeModule[] = [
    {
      id: nid('mod'), type: 'personal', title: '个人信息', visible: true, order: 0,
      items: [{ id: nid('item'), name: input.name, phone: input.phone, email: input.email, location: input.location, position: input.position, summary: input.summary }],
    },
    {
      id: nid('mod'), type: 'education', title: '教育经历', visible: true, order: 1,
      items: input.education.map(e => ({ id: nid('item'), ...e })),
    },
    {
      id: nid('mod'), type: 'strength', title: '个人优势', visible: true, order: 2,
      items: input.strengths.map(s => ({ id: nid('item'), title: s.title, content: s.content })),
    },
    {
      id: nid('mod'), type: 'skill', title: '专业技能', visible: true, order: 3, displayMode: 'list',
      items: input.skills.map(s => ({ id: nid('item'), name: s.name, content: s.content })),
    },
    {
      id: nid('mod'), type: 'experience', title: '工作经历', visible: true, order: 4,
      items: input.experience.map(e => ({ id: nid('item'), ...e })),
    },
    {
      id: nid('mod'), type: 'project', title: '项目经历', visible: true, order: 5,
      items: input.projects.map(p => ({ id: nid('item'), ...p })),
    },
    {
      id: nid('mod'), type: 'custom', title: '荣誉奖项 & 其他', visible: true, order: 6,
      items: input.custom.map(c => ({ id: nid('item'), title: c.title, content: c.content })),
    },
  ]
  const modules = allModules.filter(m => !(m.type === 'experience' && m.items.length === 0))
  return {
    meta: { version: '1.0', lastSaved: new Date().toISOString() },
    config: cfg,
    avatar: { url: '', shape: 'circle' },
    modules,
  }
}

function mk(
  meta: { id: string; name: string; industry: string; icon: string; description: string; category: string },
  color: string,
  input: TplInput,
  config: Partial<ResumeConfig> = {},
): BuiltInTemplate {
  return {
    id: meta.id,
    name: meta.name,
    industry: meta.industry,
    icon: meta.icon,
    color,
    description: meta.description,
    category: meta.category,
    data: buildData(input, color, config),
  }
}

// ══════════════════════════════════════════════════════════════
// 1. 后端开发
// ══════════════════════════════════════════════════════════════
const backend = mk(
  { id: 'tpl_backend', name: '后端开发工程师', industry: '后端 / Backend', icon: '💻', description: '高并发、分布式、微服务架构', category: '互联网技术' },
  '#2563eb',
  {
    name: '令狐冲', position: 'Java 后端工程师', phone: '138-0000-8866', email: 'linghu.chong@example.com', location: '杭州市余杭区',
    summary: '专注高并发、分布式系统与微服务架构，主导过日活百万级系统的性能优化与稳定性建设。',
    education: [
      { school: '浙江大学', degree: '本科', major: '软件工程', dateRange: '2018.09 ~ 2022.06', description: '• GPA 3.7/4.0，专业排名前 10%\n• ACM 校赛金奖\n• 毕业设计：基于 Redis 的分布式锁中间件' },
    ],
    strengths: [
      { title: '高并发架构', content: '主导日活百万级推荐系统后端，P99 延迟从 120ms 降至 45ms' },
      { title: '性能与稳定', content: '设计多级缓存方案，核心接口 QPS 提升 5 倍、数据库压力下降 70%，大促零故障' },
      { title: '工程影响力', content: '自研分布式锁中间件开源 Star 2k+，被 30+ 业务线复用' },
    ],
    skills: [
      { name: '后端框架', content: '熟练掌握 Spring Boot / Spring Cloud，深入理解 Dubbo 服务治理与 SPI 机制' },
      { name: '数据库', content: '深入理解 MySQL 索引与分库分表，熟练掌握 Redis 缓存设计与 MongoDB / ES 检索' },
      { name: '中间件', content: '熟练掌握 RocketMQ / Kafka 削峰填谷，深入理解 Nacos 注册发现与 Sentinel 限流' },
      { name: '工程与运维', content: '熟练掌握 Docker / K8s 部署、JVM 调优与 Jenkins CI/CD' },
      { name: '网络与分布式', content: '深入理解 TCP/IP、HTTP 与分布式事务（Seata / TCC）' },
    ],
    experience: [
      { company: '字节跳动', position: '高级后端工程师', dateRange: '2022.07 ~ 至今', description: '• 使用 Spring Cloud + Dubbo **重构单体架构为微服务**，发布效率提升 3 倍\n• 设计 Redis + Caffeine 多级缓存，核心接口 QPS 提升 5 倍，数据库压力下降 70%\n• 搭建 Prometheus + Grafana 全链路监控，大促期间零故障\n• 主导推荐系统后端，日均处理请求 20 亿+，P99 延迟从 120ms 降至 45ms' },
      { company: '美团', position: '后端开发工程师', dateRange: '2021.07 ~ 2022.06', description: '• 负责外卖商家端服务，使用 Kafka 削峰填谷，峰值吞吐提升 4 倍，支撑日均千万级订单\n• 优化慢 SQL 200+ 条，核心查询耗时从 800ms 降至 80ms' },
    ],
    projects: [
      { name: '分布式秒杀系统', role: '技术负责人', dateRange: '2023.03 ~ 2023.08', description: '技术栈：Redis + Lua + RocketMQ + Spring Boot\n• 使用 Redis + Lua 设计库存预热与令牌桶限流，支撑单场 100 万 QPS，超卖率 0\n• 通过本地缓存 + 异步扣减，下单成功率提升至 99.99%\n• 落地全链路压测，压测效率提升 3 倍，保障大促稳定\n• 输出高并发设计文档，成为团队标准实践', link: 'github.com/example/seckill' },
      { name: '统一鉴权网关', role: '核心开发者', dateRange: '2022.10 ~ 2023.02', description: '技术栈：Spring Cloud Gateway + JWT + OAuth2 + Sentinel\n• 使用 Gateway 集成 JWT + OAuth2，支撑 30+ 微服务统一鉴权，接入成本下降 80%\n• 基于 Sentinel 实现热点参数限流，恶意请求拦截率 99%\n• 沉淀网关 SDK，新服务鉴权接入从 2 天缩短至 2 小时', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 字节跳动 2023 年度技术之星\n• 美团 优秀新人奖' },
      { title: '🌐 其他', content: '• 英语 CET-6，可流畅阅读英文技术文档\n• 技术博客累计阅读 10w+' },
    ],
  },
  { titleStyle: 'underline' },
)

// ══════════════════════════════════════════════════════════════
// 2. 前端开发
// ══════════════════════════════════════════════════════════════
const frontend = mk(
  { id: 'tpl_frontend', name: '前端开发工程师', industry: '前端 / Frontend', icon: '🎨', description: '工程化、性能优化、可视化', category: '互联网技术' },
  '#0891b2',
  {
    name: '任盈盈', position: '高级前端工程师', phone: '138-0000-5521', email: 'ren.yingying@example.com', location: '上海市徐汇区',
    summary: '精通 React / Vue 生态与前端工程化，擅长性能优化、可视化与跨端开发，主导过百万级 Web 应用架构升级。',
    education: [
      { school: '南京大学', degree: '本科', major: '计算机科学与技术', dateRange: '2017.09 ~ 2021.06', description: '• GPA 3.8/4.0\n• 校前端开源社区发起人\n• 毕业设计：基于 WebGL 的数据可视化引擎' },
    ],
    strengths: [
      { title: '性能优化', content: '主导电商中台首屏从 3.2s 优化至 1.1s，LCP 指标行业领先' },
      { title: '工程化体系', content: '建设组件库与 CLI 脚手架，重复开发工作量减少 60%' },
      { title: '架构与体验', content: '主导微前端整合 12 条业务线，发布效率提升 40%，线上故障率下降 50%' },
    ],
    skills: [
      { name: '前端框架', content: '熟练掌握 React 18 / Vue 3 原理，深入理解 Next.js / Nuxt SSR 与 TypeScript 类型系统' },
      { name: '工程化', content: '熟练掌握 Vite / Webpack 构建，深入理解 Monorepo（pnpm/turborepo）与 CI/CD 流水线' },
      { name: '可视化', content: '熟练掌握 ECharts / D3.js，深入理解 WebGL / Three.js 渲染与 Canvas 性能优化' },
      { name: '性能优化', content: '深入理解首屏优化、虚拟列表与骨架屏，熟练治理 LCP / FID / CLS' },
      { name: '跨端与 AI 编程', content: '熟练掌握 Taro / Electron 跨端，日常使用 AI 编程助手提效' },
    ],
    experience: [
      { company: '阿里巴巴', position: '高级前端工程师', dateRange: '2021.07 ~ 至今', description: '• 使用 qiankun 主导微前端架构，整合 12 条业务线，发布效率提升 40%\n• 优化电商中台首屏加载从 3.2s 至 1.1s，保障双十一 50 万 QPS 峰值\n• 建设组件库与 CLI 脚手架，重复开发工作量减少 60%\n• 落地前端监控与灰度发布，线上故障率下降 50%' },
      { company: '小红书', position: '前端开发工程师', dateRange: '2020.07 ~ 2021.06', description: '• 负责社区信息流前端，LCP 指标优化 35%\n• 搭建可视化搭建平台，运营活动页产出效率提升 5 倍' },
    ],
    projects: [
      { name: '数据可视化大屏', role: '技术负责人', dateRange: '2023.01 ~ 2023.06', description: '技术栈：React + ECharts + WebSocket + Canvas\n• 使用 WebSocket 实现万级数据点实时推送，帧率稳定 60fps\n• 设计多主题与自适应布局，覆盖 8 块大屏，运营配置效率提升 70%\n• 封装通用图表 Hook，复用率 90%，开发工时下降一半\n• 支撑双十一实时战报，零卡顿通过流量峰值', link: 'github.com/example/dashboard' },
      { name: '低代码搭建平台', role: '核心开发者', dateRange: '2022.03 ~ 2022.10', description: '技术栈：Vue 3 + Schema 驱动 + Vite\n• 使用 Schema 驱动渲染引擎，沉淀 80+ 业务组件\n• 活动页开发从 3 天缩短至 2 小时，年省 200+ 人天\n• 设计物料市场与权限体系，支撑 20+ 团队自助搭建', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 阿里 2023 前端技术大奖\n• 开源 UI 库 Star 5k+' },
      { title: '🌐 其他', content: '• 英语可胜任英文技术文档与跨团队沟通' },
    ],
  },
  { titleStyle: 'leftbar', fontFamily: "'PingFang SC', sans-serif" },
)

// ══════════════════════════════════════════════════════════════
// 3. AI / Agent
// ══════════════════════════════════════════════════════════════
const agent = mk(
  { id: 'tpl_agent', name: 'AI Agent 工程师', industry: 'AI / Agent', icon: '🤖', description: '大模型应用、RAG、多 Agent 编排', category: '互联网技术' },
  '#0f7e6c',
  {
    name: '【你的姓名】', position: 'AI Agent 应用开发工程师（Node.js + 前端全栈）', phone: '【手机号】', email: '【邮箱】', location: '',
    summary: 'AI Agent 应用开发工程师 | 6 年全栈经验 | Node.js + TypeScript 技术栈',
    education: [
      { school: '【大学名称】', degree: '本科', major: '计算机科学与技术 / 软件工程', dateRange: '【入学年月】 ~ 【毕业年月】', description: '• 排名：前 15% | CET-6' },
    ],
    strengths: [
      { title: '6 年全栈 + 2 年 AI Agent 产品落地', content: '主导或核心参与过 3 个 Agent 产品从 0 到 1 的落地（AI Agent 平台、智能客服系统、高考 Agent 查分助手），覆盖任务规划、执行编排、工具调用、上下文管理、流式响应等完整 Agent 链路，产品已上线生产环境。' },
      { title: 'Node.js / TypeScript 全栈能力扎实', content: '具备良好的前端工程化（React / Vue / Next.js）与服务端开发能力。独立设计过 Agent 应用中的 Node.js 服务层，负责工具调用链路、任务流转、接口编排、SSE 流式推送等核心模块实现。' },
      { title: 'Agent 核心机制理解深入', content: '熟悉任务拆解、工具调用（Function Calling）、上下文注入、记忆管理（短期/长期）、RAG 检索增强、执行反馈等机制。有 Tool / Skill / MCP 工具集成实战经验，完成过 6 种业务工具的标准化接入。' },
      { title: '产品体验与工程质量并重', content: '注重 Agent 产品的前端交互体验（任务输入、执行过程展示、工具调用状态、流式反馈），同时在可靠性建设（超时控制、重试降级、幂等保障、执行日志）与安全治理（权限控制、敏感数据脱敏）上有系统落地经验。' },
    ],
    skills: [
      { name: 'AI Agent 核心', content: '任务拆解 / 执行编排 / Tool Calling / Function Calling / 上下文注入 / 短期记忆 / 长期记忆 / RAG 检索增强 / 状态持久化 / 流式响应 / 超时控制 / 重试降级 / 幂等保障' },
      { name: '前端开发', content: 'React 18（Hooks / Suspense / Concurrent 特性） / Vue3（Composition API） / Next.js（SSR / SSG / API Routes） / TypeScript / 微信小程序 / 性能优化' },
      { name: '服务端开发', content: 'Node.js（Express / NestJS） / Python（FastAPI） / RESTful API / WebSocket / SSE' },
      { name: 'AI 框架与工具', content: 'LangChain / Dify（熟悉） / MCP 协议 / Function Calling / Agent Skills / 向量数据库（PyCoder / Milvus）' },
      { name: '数据存储', content: 'PostgreSQL / MySQL / Redis / 向量数据库' },
      { name: '工程化与质量', content: 'CI/CD（GitHub Actions） / 单元测试 / 集成测试 / 日志埋点 / 灰度发布 / Docker / 监控告警' },
    ],
    experience: [
      { company: '【公司名称 A】', position: 'AI Agent 应用开发 / 全栈工程师', dateRange: '【入职年月】 ~ 至今', description: '负责 AI Agent 产品的全栈研发，涵盖 Node.js 服务层、前端交互、工具调用链路、上下文管理与执行可靠性建设。\n\nAI Agent 平台（核心项目）\n• 任务规划与执行编排：设计「调度 Agent + 技能 Agent」分层架构。调度 Agent 负责任务拆解与意图路由，技能 Agent 执行具体任务。基于 Node.js 实现 ReAct 推理循环，支持多步编排与条件分支。\n• Tool / Function Calling 落地：统一 Tool 抽象层设计（输入/输出 Schema + 权限标签 + 超时配置），支持 6 种业务工具标准化接入（联网搜索 / 网页爬虫 / PDF 生成 / 飞书推送 / 数据库查询 / 文件下载）。通过 Function Calling 机制实现模型与工具的解耦调用。\n• 上下文管理能力建设：短期记忆（会话内 Redis 缓存，滑动窗口管理）；长期记忆（跨会话 PostgreSQL + 向量检索）；状态持久化（前后端状态一致性处理，支持会话恢复，恢复率 99%）。\n• RAG 检索增强：ETL 管道 + 多路查询扩展 + 重排序，Top-5 命中率 89%。\n• Node.js 服务层开发：基于 Express + TypeScript 构建 Agent 应用服务；工具调用链路：请求 → 意图识别 → 工具匹配 → 参数校验 → 执行 → 结果解析 → 反馈；任务流转与接口编排：支持同步/异步两种执行模式；SSE 流式推送：实时输出 Agent 思考与执行过程，用户等待感知时间 8→2 秒。\n• 前端交互体验开发：任务输入支持自然语言 + 结构化参数；执行过程展示实时展示 Agent 思考步骤、工具调用状态（调用中/成功/失败）、执行进度；结果反馈与异常提示友好；多轮对话上下文连贯。\n• 执行可靠性建设：超时控制（每步独立超时 + 全局超时熔断）；重试策略（指数退避重试，最多 3 次，区分可重试/不可重试错误）；降级处理（工具不可用时切换缓存/规则兜底）；幂等保障（请求 ID + 执行状态去重）；执行日志追踪（全链路 TraceID）。\n• 安全与权限治理：工具调用权限控制（基于 RBAC 的资源级权限校验）；敏感数据脱敏（PII 信息自动识别与脱敏）；审计日志（全链路调用记录，保留 90 天）；沙箱隔离（工具执行在容器级沙箱中运行）；最小权限原则（每个 Tool 声明所需权限，按需授予）。\n\nAI 智能客服系统（Agent 产品落地）\n• Agent 产品方案设计：与产品、业务团队协作，将「售后自动问答」需求拆解为「RAG 检索 + 意图识别 + 智能路由 + 人工兜底」的可执行 Agent 方案。技术实现：基于 RAG 知识库检索 + 意图识别 + 多轮对话管理；Human-in-the-loop 三级漏斗（AI 优先 → 置信度不足推荐 3 条 FAQ → 转人工）；Python 脚本对接 ERP 售后工单 API，实现工单自动创建与状态同步。质量与效果：自动解决率 35%→78%，转人工率 65%→22%；知识库 Top-5 命中率 89%，问答准确率较纯模型提升 42%；每次 Prompt 迭代用 50 条测试用例验证；TraceID 全链路追踪，平均定位时间 <5 分钟；灰度发布先 10% 流量观察 30 分钟再全量。\n\n高考 Agent 查分助手（独立项目）\n• 独立全栈开发，高考查分季日峰值 PV 5w+。将「高考查分助手」拆解为 4 个核心能力模块（查分/查线/查校/推荐），设计 Agent 任务编排流程；基于 Node.js + TypeScript 实现 3 个核心 Tool（成绩查询 / 分数线检索 / 院校匹配），Function Calling 完成意图→工具→参数→执行→反馈全链路；自建 30+ 数据源爬虫管道，沉淀 10w+ 分数线记录、3000+ 院校库；微信小程序 + H5 双端，对话式输入 + 执行过程可视化 + 结构化结果展示；超时重试 + 缓存降级，查分季可用性 99.5%；缓存命中率 92%，API 调用成本较纯模型方案降低 70%。' },
    ],
    projects: [
      { name: 'AI Agent 平台（核心贡献）', role: '技术负责人', dateRange: '', description: '• Agent 机制落地：基于 Node.js + TypeScript 实现 ReAct 推理循环、Tool Calling、上下文注入、记忆管理等核心机制。单实例支持 500 QPS，P99 延迟 480ms。\n• 工具集成生态：设计标准化 Tool 接入规范，6 种业务工具 3 天内完成接入。支持 MCP 协议对外暴露 Agent 能力，已有 2 个外部项目调用。\n• 成本优化：策略路由自动切换 5 种 LLM（简单对话用低价模型），API 成本降低 55%。', link: '【链接】' },
      { name: '高考 Agent 查分助手（独立项目）', role: '独立全栈开发', dateRange: '', description: '• 独立全栈开发，累计服务考生 3w+，查分季日峰值 PV 5w+。\n• 任务拆解与产品方案：独立将「高考查分助手」拆解为 4 个核心能力模块，设计 Agent 任务编排流程。\n• 工具调用链路：Node.js + TypeScript 实现 3 个核心 Tool，Function Calling 完成全链路。\n• 数据工程：自建 30+ 数据源爬虫管道，沉淀 10w+ 条数据，检索响应 <300ms。\n• 前端交互：微信小程序 + H5 双端，对话式输入 + 执行过程可视化 + 结构化结果展示。\n• 可靠性：超时重试 + 缓存降级，查分季可用性 99.5%。\n• 成本控制：缓存命中率 92%，API 成本降低 70%。', link: '【小程序码/链接】' },
      { name: '图灵绘境 · AI 绘画小程序（已上线）', role: '独立开发者', dateRange: '', description: '• 微信小程序原生 + 云开发 + Midjourney / Stable Diffusion 双管道。\n• Cursor + Claude Code 生成 85%+ 代码，开发周期缩短 40%。\n• 异步生成 + 订阅消息通知，生成成功率 97%。\n• 分享裂变机制，35% 新增用户来自分享回流。', link: '' },
      { name: '简历编辑器（已上线）', role: '独立开发者', dateRange: '', description: '• 月活 3200+，PDF 导出成功率 99.5%。\n• Next.js + TypeScript 全栈，首屏 FCP 1.2s。\n• 拖拽排序（react-dnd）+ PDF 导出（html2canvas + jsPDF）。\n• Google Analytics + Hotjar 驱动迭代。', link: '' },
    ],
    custom: [
      { title: '荣誉奖项', content: '• 蓝桥杯 Java 组第一名\n• 上海市挑战杯特等奖\n• 上海市优秀毕业生' },
      { title: '开源影响力 & 其他', content: '• 开源影响力：GitHub 2 万+ Followers，ai-guide 仓库 1 万+ Star\n• 技术文章：撰写 AI Agent 开发相关文章 15+ 篇，累计阅读 15w+\n• 技术分享：团队内部主讲 Agent 架构设计分享 6 次' },
    ],
  },
  { titleStyle: 'underline' },
)

// ══════════════════════════════════════════════════════════════
// 4. 采购
// ══════════════════════════════════════════════════════════════
const procurement = mk(
  { id: 'tpl_procurement', name: '采购经理', industry: '采购 / Procurement', icon: '🛒', description: '战略寻源、供应商管理、降本增效', category: '职能支持' },
  '#059669',
  {
    name: '宁中则', position: '采购经理', phone: '138-0000-7742', email: 'ning.zhongze@example.com', location: '北京市海淀区',
    summary: '熟悉战略寻源、供应商管理与成本优化，主导过亿元级品类降本增效，建立标准化供应商准入与风控体系。',
    education: [
      { school: '中央财经大学', degree: '本科', major: '供应链管理', dateRange: '2014.09 ~ 2018.06', description: '• GPA 3.6/4.0\n• 全国供应链大赛二等奖\n• 学生会外联部长' },
    ],
    strengths: [
      { title: '战略降本', content: '主导 12 亿元年采购额综合降本 8.6%，年节约超 1 亿元' },
      { title: '供应保障', content: '主导国产化替代，关键物料断供风险下降 50%' },
      { title: '体系搭建', content: '建立供应商绩效考核模型，淘汰低效供应商 23 家，准入效率提升 30%' },
    ],
    skills: [
      { name: '寻源与谈判', content: '熟练掌握战略寻源（RFX）、商务谈判与招投标，深入理解合同风险条款' },
      { name: '供应商管理', content: '熟练掌握供应商开发 / 准入 / 考核，深入理解 SRM 系统与风险评估' },
      { name: '成本与品类', content: '熟练掌握 TCO 分析与品类管理，深入理解 VA/VE 降本与价格趋势' },
      { name: '系统与工具', content: '熟练掌握 SAP / SRM，深入理解 Excel 高级分析与 Power BI 看板' },
      { name: '合规', content: '深入理解采购合规与反舞弊，熟悉 ISO 9001 / 14001' },
    ],
    experience: [
      { company: '华为', position: '采购经理', dateRange: '2019.07 ~ 至今', description: '• 负责电子元器件品类，年采购额 12 亿元，综合降本 8.6%\n• 建立多级供应商体系，关键物料备货周期缩短 30%\n• 主导国产化替代项目，供应风险下降 50%\n• 搭建供应商绩效考核模型，淘汰低效供应商 23 家' },
      { company: '美的', position: '采购专员', dateRange: '2018.07 ~ 2019.06', description: '• 负责包装与结构件采购，年降本 5%\n• 推动 VA/VE 项目，单品成本下降 12%' },
    ],
    projects: [
      { name: '战略供应商协同平台', role: '项目负责人', dateRange: '2022.03 ~ 2022.12', description: '技术栈：SAP SRM + 低代码审批流 + Power BI\n• 使用 SRM 打通寻源到付款全流程，在线招投标覆盖率提升至 90%\n• 通过供应商画像看板，采购周期缩短 25%\n• 沉淀 6 类品类模板，新品类上线周期减半', link: '' },
      { name: '国产化替代专项', role: '核心成员', dateRange: '2021.01 ~ 2021.12', description: '技术栈：替代选型矩阵 + 小批量验证 + 可靠性测试\n• 引入 6 家合格备选供应商，覆盖 80% 关键芯片\n• 通过阶梯验证规避断供风险，保障交付达成率 100%', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 华为 2023 金牌采购\n• 美的 优秀员工' },
      { title: '📜 证书', content: '• CPSM 认证\n• 供应链管理师（高级）' },
    ],
  },
  { titleStyle: 'pill', fontFamily: "'Microsoft YaHei', sans-serif" },
)

// ══════════════════════════════════════════════════════════════
// 5. 销售
// ══════════════════════════════════════════════════════════════
const sales = mk(
  { id: 'tpl_sales', name: '大客户销售经理', industry: '销售 / Sales', icon: '📈', description: '大客户经营、解决方案式销售', category: '产品运营' },
  '#ea580c',
  {
    name: '向问天', position: '大客户销售经理', phone: '138-0000-9938', email: 'xiang.wentian@example.com', location: '广州市天河区',
    summary: '擅长 B 端大客户从 0 到 1 开拓与存量深耕，累计签单超 1.2 亿元，精通解决方案式销售与复杂客情经营。',
    education: [
      { school: '武汉大学', degree: '本科', major: '市场营销', dateRange: '2016.09 ~ 2020.06', description: '• GPA 3.5/4.0\n• 校园创业大赛冠军\n• 市场营销协会会长' },
    ],
    strengths: [
      { title: '大客户签单', content: '累计签单 1.2 亿元，华南 KA 年签单 6000 万+，连续 3 季度超额 130%' },
      { title: '客情与续约', content: '从 0 开拓 30+ 头部客户，建立年度续约率 95% 的客情体系' },
      { title: '标杆与增购', content: '打造行业标杆案例，驱动老客户增购，NRR 达 140%' },
    ],
    skills: [
      { name: '销售方法', content: '熟练掌握 SPIN 与顾问式销售，深入理解 MEDDIC 与解决方案销售' },
      { name: '客户经营', content: '熟练掌握大客户（KA）管理与招投标，深入理解商务谈判与客情维护' },
      { name: '流程', content: '熟练掌握线索到回款（L2C）与 CRM 运营，深入理解销售预测' },
      { name: '行业', content: '深入理解 SaaS、企业软件、云计算与制造业采购决策链' },
      { name: '工具', content: '熟练掌握 Salesforce / 飞书 CRM、Excel 与 PPT 方案撰写' },
    ],
    experience: [
      { company: '字节跳动', position: '大客户销售经理', dateRange: '2020.07 ~ 至今', description: '• 负责华南区 KA 客户，年签单 6000 万+，连续 3 季度达成率 130%+\n• 从 0 开拓 30+ 头部客户，建立年度续约率 95% 的客情体系\n• 主导标杆案例打造，驱动老客户增购，NRR 达 140%\n• 搭建行业解决方案打法，团队人均产能提升 35%' },
      { company: '用友', position: '销售代表', dateRange: '2019.07 ~ 2020.06', description: '• 负责中小企业市场，年签单 800 万，新客开拓占比 60%\n• 优化回款流程，回款周期缩短 20%' },
    ],
    projects: [
      { name: '某零售集团数字化项目', role: '项目销售负责人', dateRange: '2023.02 ~ 2023.10', description: '技术栈：SaaS 私有化 + 售前方案 + 交付协同\n• 使用顾问式销售梳理痛点，3 个月完成千万级签约与启动\n• 协调售前 / 交付 / 法务三方，成为行业标杆案例\n• 带动同行业 3 家客户跟进转化', link: '' },
      { name: '渠道伙伴共建计划', role: '发起人', dateRange: '2022.01 ~ 2022.12', description: '技术栈：渠道分级 + 联合打单 + 激励政策\n• 发展区域代理 15 家，渠道贡献业绩占比从 10% 提升至 35%\n• 建立伙伴赋能体系，伙伴自主签单率提升至 60%', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 字节 2023 Top Sales\n• 用友 新人王' },
      { title: '🌐 其他', content: '• 英语 CET-6，可商务沟通' },
    ],
  },
  { titleStyle: 'centerline' },
)

// ══════════════════════════════════════════════════════════════
// 6. 业务 / 产品
// ══════════════════════════════════════════════════════════════
const business = mk(
  { id: 'tpl_business', name: '业务负责人 / 产品经理', industry: '业务 / Business', icon: '🧭', description: '业务操盘、增长策略、数据驱动', category: '产品运营' },
  '#0d9488',
  {
    name: '任我行', position: '业务负责人 / 产品经理', phone: '138-0000-6614', email: 'ren.woxing@example.com', location: '成都市高新区',
    summary: '擅长从战略到落地的全链路经营，主导过 0→1 产品与 1→100 业务增长，以数据驱动决策、结果导向。',
    education: [
      { school: '中山大学', degree: '本科', major: '工商管理', dateRange: '2015.09 ~ 2019.06', description: '• GPA 3.7/4.0\n• 创业大赛金奖\n• 校辩论队队长' },
    ],
    strengths: [
      { title: '业务增长', content: '主导业务线 GMV 从 3 亿增长至 11 亿，年复合增长 54%' },
      { title: '用户留存', content: '设计分层运营策略，核心用户留存提升 22 个百分点' },
      { title: '供给侧', content: '主导供给侧改革，商户活跃度提升 40%，决策效率显著提升' },
    ],
    skills: [
      { name: '业务经营', content: '熟练掌握商业模式设计与增长策略，深入理解 ROI 分析与 OKR 管理' },
      { name: '产品', content: '熟练掌握需求分析与 PRD，深入理解数据埋点、A/B 实验与用户研究' },
      { name: '增长', content: '熟练掌握漏斗优化与留存体系，深入理解私域运营与渠道投放' },
      { name: '协作', content: '熟练掌握跨部门项目管理，深入理解研发 / 运营 / 市场协同' },
      { name: '工具', content: '熟练掌握 SQL、Axure、Figma 与神策 / GA 分析' },
    ],
    experience: [
      { company: '美团', position: '业务负责人', dateRange: '2019.07 ~ 至今', description: '• 负责本地生活某业务线，年 GMV 从 3 亿增长至 11 亿，年复合增长 54%\n• 设计分层运营策略，核心用户留存提升 22 个百分点\n• 主导供给侧改革，商户活跃度提升 40%\n• 搭建业务数据看板与预警机制，决策效率显著提升' },
      { company: '滴滴', position: '产品经理', dateRange: '2018.07 ~ 2019.06', description: '• 负责司机端体验优化，完单率提升 8%\n• 设计新手引导，次日留存提升 15%' },
    ],
    projects: [
      { name: '会员增长体系', role: '项目负责人', dateRange: '2022.03 ~ 2022.11', description: '技术栈：积分 + 等级 + 权益 + 精准触达\n• 使用分层权益设计，付费会员渗透率从 6% 提升至 18%\n• 通过生命周期触达，会员年贡献 GMV 占比 35%\n• 搭建自动化运营看板，活动配置效率提升 3 倍', link: '' },
      { name: '新城市拓展模型', role: '主操盘', dateRange: '2021.01 ~ 2021.09', description: '技术栈：开城 SOP + 供给侧招商 + 补贴模型\n• 沉淀标准化开城 SOP，单城盈亏平衡周期缩短 30 天\n• 复制至 12 个城市，新城市首月 GMV 提升 45%', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 美团 2023 业务突破奖\n• 滴滴 最佳产品经理' },
      { title: '🌐 其他', content: '• 英语 CET-6，可全英文汇报' },
    ],
  },
  { titleStyle: 'dots' },
)

// ══════════════════════════════════════════════════════════════
// 7. UI 设计
// ══════════════════════════════════════════════════════════════
const ui = mk(
  { id: 'tpl_ui', name: 'UI / 交互设计师', industry: 'UI / 设计', icon: '✨', description: '设计系统、交互体验、B/C 端', category: '设计创意' },
  '#db2777',
  {
    name: '蓝凤凰', position: 'UI / 交互设计师', phone: '138-0000-2257', email: 'lan.fenghuang@example.com', location: '杭州市西湖区',
    summary: '专注 B 端复杂系统与 C 端体验设计，主导过设计系统建设，擅长以用户为中心的设计方法与高保真原型。',
    education: [
      { school: '中国传媒大学', degree: '本科', major: '视觉传达设计', dateRange: '2017.09 ~ 2021.06', description: '• GPA 3.8/4.0\n• 全国大学生设计大赛一等奖\n• 校设计工作室负责人' },
    ],
    strengths: [
      { title: '设计系统', content: '主导金融 B 端设计系统，覆盖 40+ 业务线，设计交付效率提升 50%' },
      { title: '体验与转化', content: '主导核心交易链路改版，转化率提升 18%，通过 WCAG 2.1 AA 无障碍认证' },
      { title: '团队培养', content: '带教 3 名初级设计师，团队设计质量显著改善' },
    ],
    skills: [
      { name: '设计工具', content: '熟练掌握 Figma / Sketch，深入理解 Adobe XD / PS / AI 高保真产出' },
      { name: '设计系统', content: '熟练掌握组件库搭建，深入理解 Design Token 与规范文档治理' },
      { name: '交互', content: '熟练掌握用户旅程与信息架构，深入理解原型与可用性测试' },
      { name: '协作', content: '熟练掌握与产品 / 研发协作与设计走查，深入理解动效（ProtoPie/Principle）' },
      { name: '方法', content: '熟练掌握用户研究与竞品分析，深入理解 A/B 测试与无障碍设计' },
    ],
    experience: [
      { company: '蚂蚁集团', position: '高级 UI 设计师', dateRange: '2021.07 ~ 至今', description: '• 负责金融 B 端设计系统，覆盖 40+ 业务线，设计交付效率提升 50%\n• 主导核心交易链路改版，转化率提升 18%\n• 建设无障碍设计规范，通过 WCAG 2.1 AA 认证\n• 带教 3 名初级设计师，团队设计质量显著改善' },
      { company: '京东', position: '交互设计师', dateRange: '2020.07 ~ 2021.06', description: '• 负责商城活动页设计，点击率提升 25%\n• 搭建运营设计模板，产出效率提升 3 倍' },
    ],
    projects: [
      { name: '企业级设计系统 AntD-Pro', role: '核心设计', dateRange: '2023.01 ~ 2023.08', description: '技术栈：Figma + Design Token + 主题变量 + 研发协作规范\n• 使用统一 Token 体系，主题切换一键适配，研发还原度 98%\n• 通过组件治理，设计走查问题下降 60%\n• 沉淀设计 / 研发共建流程，跨团队沟通成本下降 40%', link: '' },
      { name: '智能投顾 App 体验设计', role: '主设计师', dateRange: '2022.02 ~ 2022.09', description: '技术栈：Figma + ProtoPie 动效 + 可用性测试\n• 使用用户旅程重构关键流程，转化提升 30%\n• 通过 5 轮可用性测试迭代，任务完成率提升至 92%\n• 获内部体验设计奖，沉淀为 C 端设计范例', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 蚂蚁 2023 设计之星\n• 全国设计大赛一等奖' },
      { title: '🛠 其他', content: '• 熟练 Figma 插件开发（自动化产出）' },
    ],
  },
  { titleStyle: 'grad-pill', fontFamily: "'PingFang SC', sans-serif" },
)

// ══════════════════════════════════════════════════════════════
// 8. 视觉 / 品牌设计
// ══════════════════════════════════════════════════════════════
const design = mk(
  { id: 'tpl_design', name: '视觉 / 品牌设计师', industry: '设计 / Design', icon: '🎭', description: '品牌识别、视觉语言、全链路落地', category: '设计创意' },
  '#9333ea',
  {
    name: '秃笔翁', position: '视觉 / 品牌设计师', phone: '138-0000-4083', email: 'tubi.weng@example.com', location: '上海市静安区',
    summary: '擅长品牌识别、视觉语言与全链路设计落地，服务过多个消费与科技品牌，作品兼具审美与商业转化。',
    education: [
      { school: '广州美术学院', degree: '本科', major: '视觉传达设计', dateRange: '2016.09 ~ 2020.06', description: '• GPA 3.7/4.0\n• 靳埭強设计奖入围\n• 校美术馆策展助理' },
    ],
    strengths: [
      { title: '品牌落地', content: '主导 8 个 IP 系列主视觉，系列首发售罄率 95%+' },
      { title: '商业转化', content: '联动电商大促视觉，GMV 同比提升 40%' },
      { title: '全链路产出', content: '从 KV 到空间视觉的全套设计，单展触达 50 万+ 人次' },
    ],
    skills: [
      { name: '品牌', content: '熟练掌握品牌识别（VI）与 Logo 设计，深入理解视觉语言与品牌指南' },
      { name: '视觉', content: '熟练掌握海报 / 包装 / 插画，深入理解版式与动态视觉' },
      { name: '工具', content: '熟练掌握 Illustrator / Photoshop，深入理解 After Effects / C4D / Blender' },
      { name: '产出', content: '熟练掌握 KV / 主视觉 / 运营物料，深入理解展览视觉' },
      { name: '协作', content: '熟练掌握与营销 / 产品配合，深入理解印刷工艺与供应商对接' },
    ],
    experience: [
      { company: '泡泡玛特', position: '资深视觉设计师', dateRange: '2020.07 ~ 至今', description: '• 负责潮玩品牌视觉，主导 8 个 IP 系列主视觉，系列首发售罄率 95%+\n• 搭建品牌视觉规范，跨渠道一致性显著提升\n• 设计线下展陈视觉，单展触达 50 万+ 人次\n• 联动电商大促视觉，GMV 同比提升 40%' },
      { company: '字节跳动', position: '视觉设计师', dateRange: '2019.07 ~ 2020.06', description: '• 负责教育品牌视觉，活动曝光提升 30%\n• 产出 200+ 套营销物料模板' },
    ],
    projects: [
      { name: '城市漫游主题展', role: '视觉主创', dateRange: '2023.03 ~ 2023.08', description: '技术栈：C4D 主视觉 + 空间装置 + 社媒物料矩阵\n• 使用统一视觉语言贯穿 KV 到空间，社交媒体话题量 2000 万+\n• 通过沉浸式装置设计，现场打卡率提升至 70%\n• 获行业设计奖，沉淀为品牌展览标准' },
      { name: '新消费品牌升级', role: '品牌设计师', dateRange: '2022.01 ~ 2022.07', description: '技术栈：VI 系统 + 包装结构 + 3D 渲染\n• 从 0 搭建 VI 与包装，新包装上架复购率提升 25%\n• 进入 3 家头部渠道，首季度动销超预期 30%' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 靳埭強设计奖入围\n• 泡泡玛特 年度创意奖' },
      { title: '🛠 其他', content: '• 3D（C4D / Blender）全流程产出' },
    ],
  },
  { titleStyle: 'thin-underline' },
)

// ══════════════════════════════════════════════════════════════
// 9. 应届生（校招）
// ══════════════════════════════════════════════════════════════
const freshGrad = mk(
  { id: 'tpl_freshgrad', name: '应届生（校招）', industry: '应届 / 校招', icon: '🌱', description: '项目与实习突出、可塑性强的校招模板', category: '通用' },
  '#0ea5e9',
  {
    name: '林平之', position: '应届毕业生（计算机科学与技术）', phone: '138-0000-1024', email: 'lin.pingzhi@example.com', location: '南京市栖霞区',
    summary: '计算机专业应届毕业生，扎实的算法与工程基础，两段互联网实习，独立主导过完整项目从设计到上线。',
    education: [
      { school: '东南大学', degree: '本科', major: '计算机科学与技术', dateRange: '2021.09 ~ 2025.06', description: '• GPA 3.6/4.0，专业前 15%\n• 蓝桥杯软件赛省一等奖\n• 校级优秀学生干部' },
    ],
    strengths: [
      { title: '工程落地', content: '独立开发校园二手交易平台，注册用户 800+，获校级创新项目奖' },
      { title: '算法基础', content: 'LSTM 销量预测 MAE 较基线下降 18%，具备扎实建模能力' },
      { title: '实习产出', content: '两段实习独立交付 3 个功能模块，代码评审通过率 95%' },
    ],
    skills: [
      { name: '编程语言', content: '熟练掌握 Java / Python，理解 C++ 与 SQL' },
      { name: '前端', content: '熟悉 HTML/CSS/JS 与 Vue 基础，理解小程序开发' },
      { name: '后端', content: '熟悉 Spring Boot、MySQL 与 Redis 基础' },
      { name: '工具', content: '熟练使用 Git / Linux / Postman / Navicat' },
      { name: '软实力', content: '具备团队协作与文档撰写能力，英语 CET-6' },
    ],
    experience: [
      { company: '某互联网公司', position: '后端开发实习生', dateRange: '2024.06 ~ 2024.09', description: '• 使用 Spring Boot 参与内部工具平台，独立完成 3 个功能模块\n• 修复历史 Bug 40+ 个，代码评审通过率 95%\n• 编写接口文档与单元测试，覆盖率提升至 70%' },
      { company: '某创业公司', position: '全栈开发实习生', dateRange: '2023.07 ~ 2023.09', description: '• 负责官网与管理后台前端页面与部分接口，使用 Vue + Node.js\n• 协助上线活动页，首日 PV 1.2 万+' },
    ],
    projects: [
      { name: '校园二手交易平台', role: '独立开发', dateRange: '2023.10 ~ 2024.03', description: '技术栈：Spring Boot + Vue 3 + MySQL + Redis\n• 使用 Vue + Spring Boot 实现发布 / 搜索 / 私信 / 订单全流程\n• 通过 Redis 缓存热门列表，查询耗时下降 60%\n• 注册用户 800+，获校级创新项目奖\n• 完整撰写技术文档与部署手册', link: 'github.com/example/campus-trade' },
      { name: '基于 LSTM 的销量预测', role: '算法实现', dateRange: '2024.02 ~ 2024.05', description: '技术栈：Python + PyTorch + Pandas\n• 使用 LSTM 构建时序预测模型，MAE 较基线下降 18%\n• 完成特征工程与调参，预测准确率满足业务阈值\n• 撰写完整实验报告并可视化结果', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 蓝桥杯省一等奖\n• 校级一等奖学金 ×2' },
      { title: '📜 证书', content: '• 软件设计师（中级）\n• 英语 CET-6' },
    ],
  },
  { titleStyle: 'thin-underline' },
)

// ══════════════════════════════════════════════════════════════
// 10. 实习生
// ══════════════════════════════════════════════════════════════
const intern = mk(
  { id: 'tpl_intern', name: '实习生', industry: '实习 / 在校', icon: '🐣', description: '在校经历为主、强调学习潜力的实习模板', category: '通用' },
  '#14b8a6',
  {
    name: '仪琳', position: '在读本科生（市场营销）', phone: '138-0000-3366', email: 'yi.lin@example.com', location: '武汉市洪山区',
    summary: '市场营销专业在读，熟悉新媒体运营与基础数据分析，有校园活动与社团组织经验，踏实认真、学习意愿强。',
    education: [
      { school: '华中科技大学', degree: '本科（在读）', major: '市场营销', dateRange: '2022.09 ~ 2026.06', description: '• GPA 3.4/4.0\n• 学生会宣传部长\n• 校新媒体中心编辑' },
    ],
    strengths: [
      { title: '内容创作', content: '单条笔记最高获赞 5000+，具备选题、剪辑与排版全链路能力' },
      { title: '活动组织', content: '统筹迎新宣传覆盖 3000+ 新生，公众号涨粉 1200+' },
      { title: '数据分析', content: '独立完成品牌 campaign 数据部分，小组汇报获课程最高分' },
    ],
    skills: [
      { name: '运营', content: '熟悉公众号 / 小红书运营、内容排版与选题策划' },
      { name: '设计', content: '熟练使用 Canva / 稿定设计，了解基础 PS' },
      { name: '数据', content: '熟悉 Excel 与基础 SQL，能阅读数据看板' },
      { name: '办公', content: '熟练使用 Word / PPT 与会议纪要' },
      { name: '语言', content: '英语 CET-4，可阅读基础资料' },
    ],
    experience: [
      { company: '某MCN机构', position: '新媒体运营实习生', dateRange: '2024.07 ~ 2024.08', description: '• 使用剪映 / 小红书协助运营账号，负责选题与剪辑，单条笔记最高获赞 5000+\n• 整理竞品周报，输出 8 份分析，支撑账号定位调整\n• 参与直播脚本撰写，场观提升 20%' },
    ],
    projects: [
      { name: '校园迎新活动策划', role: '宣传负责人', dateRange: '2023.09 ~ 2023.10', description: '技术栈：公众号 + 海报设计 + 线下物料\n• 统筹线上线下宣传，覆盖 3000+ 新生，公众号涨粉 1200+\n• 协调 6 个社团联动，获评优秀学生活动\n• 沉淀活动 SOP 供下届复用', link: '' },
      { name: '品牌 campaign 分析', role: '小组作业', dateRange: '2024.03 ~ 2024.05', description: '技术栈：Excel 数据透视 + PPT 汇报\n• 对某快消品牌做营销案例分析，独立完成数据部分\n• 使用漏斗拆解转化路径，提出 3 条优化建议\n• 小组汇报获课程最高分', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 优秀学生干部\n• 校园新媒体大赛二等奖' },
      { title: '🤝 社团', content: '• 学生会宣传部部长\n• 摄影协会成员' },
    ],
  },
  { titleStyle: 'grad-underline' },
)

// ══════════════════════════════════════════════════════════════
// 11. 产品经理（互联网）
// ══════════════════════════════════════════════════════════════
const pm = mk(
  { id: 'tpl_pm', name: '产品经理（互联网）', industry: '产品 / PM', icon: '📱', description: '需求拆解、数据驱动、0→1 产品', category: '产品运营' },
  '#f59e0b',
  {
    name: '东方不败', position: '高级产品经理', phone: '138-0000-7788', email: 'dongfang.bubai@example.com', location: '北京市朝阳区',
    summary: '擅长从用户洞察到需求落地，主导过 0→1 产品与核心模块重构，以数据驱动决策、跨团队推动力强。',
    education: [
      { school: '北京邮电大学', degree: '本科', major: '信息管理与信息系统', dateRange: '2015.09 ~ 2019.06', description: '• GPA 3.6/4.0\n• 校产品策划大赛冠军\n• 产品社团创始人' },
    ],
    strengths: [
      { title: '增长结果', content: '主导核心交易链路转化率提升 12%，年增收超 3000 万' },
      { title: '实验体系', content: '搭建 A/B 实验平台，团队实验效率提升 40%' },
      { title: '0→1 能力', content: '从 0 到 1 打造商家 SaaS 工具，内测商家 2000+，NPS 达 52' },
    ],
    skills: [
      { name: '产品方法', content: '熟练掌握用户研究与需求分析，深入理解 PRD、竞品分析与 MVP' },
      { name: '数据', content: '熟练掌握埋点设计与 A/B Test，深入理解漏斗分析与 SQL / 神策' },
      { name: '设计协作', content: '熟练掌握 Figma / Axure，深入理解交互评审与设计走查' },
      { name: '增长', content: '熟练掌握用户分层与留存体系，深入理解转化优化与增长实验' },
      { name: '协作', content: '熟练掌握研发 / 设计 / 运营协同，深入理解 OKR 与项目管理' },
    ],
    experience: [
      { company: '美团', position: '高级产品经理', dateRange: '2020.07 ~ 至今', description: '• 负责本地生活核心交易链路，转化率提升 12%，年增收超 3000 万\n• 主导下单流程重构，平均下单时长缩短 22%\n• 搭建 A/B 实验平台，团队实验效率提升 40%\n• 带教 2 名产品经理，需求返工率下降 35%' },
      { company: '滴滴', position: '产品经理', dateRange: '2019.07 ~ 2020.06', description: '• 负责乘客端运营模块，活动参与率提升 18%\n• 设计会员成长体系雏形' },
    ],
    projects: [
      { name: '智能推荐排序项目', role: '产品负责人', dateRange: '2022.04 ~ 2022.12', description: '技术栈：用户画像 + 个性化推荐 + 实验平台\n• 使用用户画像驱动个性化推荐，点击率提升 16%、GMV 提升 9%\n• 协调算法 / 研发 / 设计 10 人团队，按期交付\n• 建立效果归因看板，策略迭代周期从 2 周缩短至 3 天', link: '' },
      { name: '商家端 SaaS 工具', role: '从 0 到 1', dateRange: '2021.02 ~ 2021.09', description: '技术栈：自助经营后台 + 模板化配置 + 数据看板\n• 面向中小商家从 0 打造自助经营工具，内测商家 2000+\n• 通过模板化降低使用门槛，NPS 达 52，成为标配能力\n• 沉淀需求优先级模型，资源利用率提升 30%', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 美团 2023 最佳产品奖\n• 滴滴 优秀新人' },
      { title: '🌐 其他', content: '• 英语可作为工作语言\n• 人人都是产品经理专栏作者' },
    ],
  },
  { titleStyle: 'leftbar' },
)

// ══════════════════════════════════════════════════════════════
// 12. 数据分析师
// ══════════════════════════════════════════════════════════════
const dataAnalyst = mk(
  { id: 'tpl_data', name: '数据分析师', industry: '数据 / Data', icon: '📊', description: '指标体系、BI 看板、业务洞察', category: '互联网技术' },
  '#0f7e6c',
  {
    name: '曲洋', position: '数据分析师', phone: '138-0000-2255', email: 'qu.yang@example.com', location: '成都市武侯区',
    summary: '擅长指标体系搭建、SQL 取数与可视化，能将业务问题转化为数据方案，输出可落地的运营策略与增长建议。',
    education: [
      { school: '电子科技大学', degree: '本科', major: '统计学', dateRange: '2018.09 ~ 2022.06', description: '• GPA 3.7/4.0\n• 全国大学生统计建模二等奖\n• 校数学建模队长' },
    ],
    strengths: [
      { title: '指标体系', content: '搭建业务线指标体系，异常定位平均时效提升 50%' },
      { title: '业务增收', content: '输出 30+ 专题分析，推动 5 项策略落地，增收超 2000 万' },
      { title: '效率提升', content: '搭建自动化报表，人工取数工时下降 60%' },
    ],
    skills: [
      { name: '取数与分析', content: '熟练掌握 SQL 复杂查询与窗口函数，深入理解 Python（Pandas/Numpy）' },
      { name: '可视化', content: '熟练掌握 Tableau / Power BI，深入理解 FineBI / Superset 看板' },
      { name: '统计与建模', content: '熟练掌握回归分析与 A/B 检验，深入理解 RFM / 漏斗 / 留存' },
      { name: '数仓', content: '熟悉 Hive 与维度建模，深入理解指标体系（北极星 / 杜邦）' },
      { name: '协作', content: '熟练对接业务 / 产品 / 研发，撰写可落地分析报告' },
    ],
    experience: [
      { company: '拼多多', position: '数据分析师', dateRange: '2022.07 ~ 至今', description: '• 负责某业务线指标体系搭建与日常监控，异常定位平均时效提升 50%\n• 主导大促数据作战室，实时看板支撑决策，GMV 同比 +35%\n• 输出 30+ 份专题分析，推动 5 项策略落地，增收超 2000 万\n• 搭建自动化报表，人工取数工时下降 60%' },
      { company: '蔚来', position: '数据分析专员', dateRange: '2021.07 ~ 2022.06', description: '• 负责用户行为分析，关键转化环节优化 12%\n• 搭建用户分层模型，精准营销 ROI 提升 25%' },
    ],
    projects: [
      { name: '用户流失预警模型', role: '项目负责人', dateRange: '2023.05 ~ 2023.09', description: '技术栈：Python + 随机森林 + 行为特征工程\n• 使用行为特征构建流失预测，提前 14 天预警，召回成本下降 30%\n• 输出可解释特征清单，纳入日常运营 SOP\n• 模型 AUC 达 0.86，显著高于规则基线', link: '' },
      { name: '经营分析自助平台', role: '核心建设', dateRange: '2022.10 ~ 2023.03', description: '技术栈：Superset + 指标字典 + 权限体系\n• 使用拖拽式 BI 看板，业务自助分析覆盖 80%\n• 通过指标口径统一，取数需求积压清零\n• 沉淀指标字典，跨部门口径争议下降 70%', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 拼多多 2023 数据之星\n• 统计建模国二' },
      { title: '📜 证书', content: '• CDMP 数据管理认证\n• Tableau 官方认证' },
    ],
  },
  { titleStyle: 'grad-leftbar' },
)

// ══════════════════════════════════════════════════════════════
// 13. 测试工程师（QA）
// ══════════════════════════════════════════════════════════════
const qa = mk(
  { id: 'tpl_qa', name: '测试开发工程师', industry: '测试 / QA', icon: '🧪', description: '自动化、性能压测、质量保障', category: '互联网技术' },
  '#8b5cf6',
  {
    name: '刘正风', position: '测试开发工程师', phone: '138-0000-6699', email: 'liu.zhengfeng@example.com', location: '苏州市工业园区',
    summary: '擅长自动化测试框架搭建与性能压测，注重质量左移与持续集成，推动团队从手工测试向工程化转型。',
    education: [
      { school: '南京理工大学', degree: '本科', major: '软件工程', dateRange: '2017.09 ~ 2021.06', description: '• GPA 3.5/4.0\n• 校软件测试竞赛一等奖\n• 开源社团成员' },
    ],
    strengths: [
      { title: '自动化提效', content: '主导自动化测试平台，用例维护成本下降 55%' },
      { title: '质量保障', content: '推动质量门禁接入 CI，线上缺陷率下降 40%' },
      { title: '稳定性', content: '搭建全链路压测体系，大促前发现并修复 12 个容量瓶颈' },
    ],
    skills: [
      { name: '自动化', content: '熟练掌握 Pytest / Playwright，深入理解 Selenium / Appium / JUnit' },
      { name: '性能', content: '熟练掌握 JMeter / Locust，深入理解全链路压测与 Gatling' },
      { name: '接口', content: '熟练掌握 Postman / REST Assured，深入理解 Mock 与契约测试' },
      { name: '工程', content: '熟练掌握 CI/CD（Jenkins / GitLab CI）、Docker 与 K8s' },
      { name: '开发', content: '熟悉 Python / Shell 与测试平台前后端开发' },
    ],
    experience: [
      { company: '携程', position: '高级测试开发', dateRange: '2021.07 ~ 至今', description: '• 主导自动化测试平台建设，用例维护成本下降 55%\n• 搭建全链路压测体系，大促前发现并修复 12 个容量瓶颈\n• 推动质量门禁接入 CI，线上缺陷率下降 40%\n• 核心接口自动化覆盖率从 30% 提升至 85%' },
      { company: '同程', position: '测试工程师', dateRange: '2020.07 ~ 2021.06', description: '• 负责机票业务功能 / 接口测试，缺陷逃逸率 <2%\n• 编写自动化脚本 300+，回归效率提升 3 倍' },
    ],
    projects: [
      { name: '一站式质量平台', role: '主开发', dateRange: '2022.06 ~ 2023.02', description: '技术栈：Vue + Spring Boot + Pytest + Jenkins\n• 使用统一用例模型打通管理 / 执行 / 报告，接入 20+ 业务线\n• 通过分布式执行，日均执行用例 5 万+\n• 沉淀测试资产库，新人上手周期缩短一半', link: 'github.com/example/qa-platform' },
      { name: '大促稳定性保障', role: '压测负责人', dateRange: '2023.10 ~ 2023.11', description: '技术栈：JMeter + 全链路压测 + 容量评估\n• 使用梯度压测识别瓶颈并扩容，大促零重大故障\n• 建立容量基线与告警阈值，预案覆盖率 100%\n• 输出压测报告，推动 8 个服务扩容', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 携程 2023 质量之星\n• 同程 优秀员工' },
      { title: '🛠 其他', content: '• 内部测试工具开源，Star 800+' },
    ],
  },
  { titleStyle: 'minimal' },
)

// ══════════════════════════════════════════════════════════════
// 14. 运营 / 新媒体
// ══════════════════════════════════════════════════════════════
const operations = mk(
  { id: 'tpl_operations', name: '运营 / 新媒体', industry: '运营 / Operations', icon: '📣', description: '内容运营、用户增长、活动策划', category: '产品运营' },
  '#ec4899',
  {
    name: '莫大', position: '内容运营专家', phone: '138-0000-8820', email: 'mo.da@example.com', location: '长沙市岳麓区',
    summary: '擅长新媒体矩阵运营与活动增长，操盘过百万级粉丝账号与千万级曝光活动，对数据敏感、对内容有手感。',
    education: [
      { school: '湖南大学', degree: '本科', major: '新闻传播学', dateRange: '2017.09 ~ 2021.06', description: '• GPA 3.6/4.0\n• 校融媒体中心主编\n• 全国大学生广告大赛二等奖' },
    ],
    strengths: [
      { title: '矩阵增长', content: '操盘垂类账号矩阵粉丝 300 万+，单篇最高曝光 2000 万' },
      { title: '破圈内容', content: '打造 3 个破圈话题，总阅读 5 亿+，内容转化 GMV 年增 60%' },
      { title: '私域闭环', content: '搭建私域增长体系，私域用户 30 万+，复购率提升 28%' },
    ],
    skills: [
      { name: '内容', content: '熟练掌握选题策划与脚本撰写，深入理解短视频与图文排版' },
      { name: '平台', content: '熟练掌握小红书 / 抖音 / 视频号 / 公众号运营' },
      { name: '增长', content: '熟练掌握活动策划与裂变拉新，深入理解私域运营与社群' },
      { name: '数据', content: '熟练掌握数据复盘与转化漏斗，深入理解 ROI 分析' },
      { name: '工具', content: '熟练使用剪映 / Canva / 飞书 / 有赞' },
    ],
    experience: [
      { company: '小红书', position: '内容运营专家', dateRange: '2021.07 ~ 至今', description: '• 负责垂类内容生态，账号矩阵粉丝 300 万+，单篇最高曝光 2000 万\n• 搭建创作者激励体系，月活创作者提升 45%\n• 打造 3 个破圈话题，总阅读 5 亿+\n• 内容转化 GMV 年增 60%' },
      { company: '网易', position: '新媒体运营', dateRange: '2020.07 ~ 2021.06', description: '• 负责官号日常运营，粉丝从 20 万增至 80 万\n• 策划节日活动，互动率提升 3 倍' },
    ],
    projects: [
      { name: '品牌破圈话题 campaign', role: '项目负责人', dateRange: '2023.04 ~ 2023.07', description: '技术栈：多平台联动 + KOL 矩阵 + 话题运营\n• 使用整合打法联动 5 个平台，总曝光 1.2 亿\n• 通过 KOL + UGC 共创，带动新增粉丝 50 万+\n• 沉淀话题 SOP，复用至 3 个品牌', link: '' },
      { name: '私域增长体系', role: '核心运营', dateRange: '2022.08 ~ 2023.01', description: '技术栈：社群 + 企微 + 小程序闭环\n• 使用分层社群 + 企微 SOP，私域用户 30 万+\n• 通过精准触达，复购率提升 28%\n• 搭建私域数据看板，运营动作可量化', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 小红书 2023 年度内容奖\n• 大广赛二等奖' },
      { title: '🌐 其他', content: '• 英语 CET-6，可对接海外内容' },
    ],
  },
  { titleStyle: 'grad-pill' },
)

// ══════════════════════════════════════════════════════════════
// 15. 财务 / 会计
// ══════════════════════════════════════════════════════════════
const finance = mk(
  { id: 'tpl_finance', name: '财务 / 会计', industry: '财务 / Finance', icon: '🧮', description: '核算、税务、预算与风控', category: '职能支持' },
  '#1e40af',
  {
    name: '余沧海', position: '财务主管', phone: '138-0000-4411', email: 'yu.canghai@example.com', location: '天津市和平区',
    summary: '熟悉全盘账务、税务筹划与预算管理，主导过 ERP 财务模块上线与内控体系建设，数据严谨、合规意识强。',
    education: [
      { school: '天津财经大学', degree: '本科', major: '会计学', dateRange: '2013.09 ~ 2017.06', description: '• GPA 3.7/4.0\n• 校级优秀毕业生\n• 会计竞赛一等奖' },
    ],
    strengths: [
      { title: '税务筹划', content: '主导税务筹划，年节税 600 万+，合规零风险' },
      { title: '效率提升', content: '牵头 ERP 财务模块上线，凭证自动化率 70%，结账周期减半' },
      { title: '预算管控', content: '搭建预算管控体系，费用偏差率控制在 3% 以内' },
    ],
    skills: [
      { name: '核算', content: '熟练掌握全盘账务与合并报表，深入理解成本会计与费用审核' },
      { name: '税务', content: '熟练掌握增值税 / 企业所得税筹划，深入理解汇算清缴与发票管理' },
      { name: '预算', content: '熟练掌握年度预算编制与滚动预测，深入理解经营分析（FP&A）' },
      { name: '系统', content: '熟练掌握 SAP / 用友 / 金蝶，深入理解 Excel 高级函数与透视' },
      { name: '合规', content: '熟练掌握内控制度与审计配合，深入理解风险管理' },
    ],
    experience: [
      { company: '某制造业集团', position: '财务主管', dateRange: '2019.07 ~ 至今', description: '• 负责集团全盘财务与月度合并报表，结账周期从 8 天缩短至 4 天\n• 主导税务筹划，年节税 600 万+\n• 搭建预算管控体系，费用偏差率控制在 3% 以内\n• 牵头 ERP 财务模块上线，凭证自动化率 70%' },
      { company: '某上市公司', position: '总账会计', dateRange: '2017.07 ~ 2019.06', description: '• 负责总账核算与报表出具，准确率 100%\n• 配合年审，无重大调整事项' },
    ],
    projects: [
      { name: '财务共享中心建设', role: '核心成员', dateRange: '2021.03 ~ 2021.12', description: '技术栈：SAP 共享模块 + 标准化流程 + 审批引擎\n• 使用统一核算标准与流程，效率提升 40%\n• 通过集中审核，差错率下降 60%\n• 沉淀操作手册，新公司接入周期缩短一半', link: '' },
      { name: '成本精细化项目', role: '负责人', dateRange: '2022.05 ~ 2022.10', description: '技术栈：产品级成本核算 + 动因分析 + 看板\n• 使用作业成本法识别浪费环节，降本 8%\n• 输出成本看板支撑定价决策\n• 推动 3 个高成本低效 SKU 优化', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 集团 2023 优秀管理者\n• 年度先进员工' },
      { title: '📜 证书', content: '• 中级会计师\n• CPA（通过 4 科）' },
    ],
  },
  { titleStyle: 'centerline' },
)

// ══════════════════════════════════════════════════════════════
// 16. 人力资源（HR）
// ══════════════════════════════════════════════════════════════
const hr = mk(
  { id: 'tpl_hr', name: '人力资源（HR）', industry: 'HR / 人力', icon: '🤝', description: '招聘、员工关系、组织发展', category: '职能支持' },
  '#c026d3',
  {
    name: '定逸', position: 'HRBP / 人力资源经理', phone: '138-0000-5577', email: 'ding.yi@example.com', location: '重庆市渝中区',
    summary: '覆盖招聘、绩效、员工关系与组织发展，擅长 HRBP 模式，能将人力策略与业务目标对齐。',
    education: [
      { school: '西南大学', degree: '本科', major: '人力资源管理', dateRange: '2015.09 ~ 2019.06', description: '• GPA 3.6/4.0\n• 校优秀学生干部\n• 人力资源沙盘大赛季军' },
    ],
    strengths: [
      { title: '招聘效率', content: '负责 300 人研发团队 HRBP，核心岗位到岗周期缩短 35%' },
      { title: '组织效能', content: '主导绩效体系重构，员工敬业度提升 18 分' },
      { title: '人才梯队', content: '搭建技术人才梯队，关键岗继任覆盖 80%' },
    ],
    skills: [
      { name: '招聘', content: '熟练掌握全渠道招聘与人才地图，深入理解结构化面试与猎头管理' },
      { name: '绩效', content: '熟练掌握 OKR / KPI 设计，深入理解绩效面谈与人才盘点' },
      { name: '员工关系', content: '熟练掌握入离职办理与劳动争议处理，深入理解企业文化活动' },
      { name: '组织发展', content: '熟练掌握岗位体系与晋升通道，深入理解培训体系搭建' },
      { name: '系统', content: '熟练掌握北森 / Moka，深入理解钉钉 / 飞书人事与 Excel' },
    ],
    experience: [
      { company: '某互联网公司', position: 'HRBP 经理', dateRange: '2020.07 ~ 至今', description: '• 负责 300 人研发团队 HRBP，核心岗位到岗周期缩短 35%\n• 主导绩效体系重构，员工敬业度提升 18 分\n• 搭建技术人才梯队，关键岗继任覆盖 80%\n• 组织 2 次架构调整，离职率下降 12%' },
      { company: '某零售集团', position: '招聘主管', dateRange: '2019.07 ~ 2020.06', description: '• 负责门店与职能招聘，年招聘 1500+\n• 优化招聘漏斗，offer 接受率提升 20%' },
    ],
    projects: [
      { name: '技术人才标准项目', role: '负责人', dateRange: '2022.03 ~ 2022.09', description: '技术栈：能力模型 + 分级题库 + 面试校准\n• 使用分级能力模型建立面试题库，面试一致性显著提升\n• 通过校准会机制，误判率下降 30%\n• 沉淀技术人才标准，复用至全公司', link: '' },
      { name: '新员工融入计划', role: '主操盘', dateRange: '2021.04 ~ 2021.08', description: '技术栈：90 天融入地图 + 导师制 + 反馈机制\n• 使用 90 天融入体系，试用期通过率 95%+\n• 通过导师配对，转正留存提升 15%\n• 输出融入手册，覆盖全部新入职', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 公司 2023 最佳 BP\n• 优秀团队管理者' },
      { title: '📜 证书', content: '• 人力资源管理师（一级）\n• SHL 测评认证' },
    ],
  },
  { titleStyle: 'pill' },
)

// ══════════════════════════════════════════════════════════════
// 17. 管理岗 / 总监
// ══════════════════════════════════════════════════════════════
const director = mk(
  { id: 'tpl_director', name: '管理岗 / 总监', industry: '管理 / Management', icon: '👑', description: '团队管理、战略规划、经营结果', category: '通用' },
  '#4338ca',
  {
    name: '风清扬', position: '技术总监 / 研发负责人', phone: '138-0000-1199', email: 'feng.qingyang@example.com', location: '深圳市福田区',
    summary: '12 年研发经验、8 年技术团队管理，从工程师到总监，主导过团队从 10 人到 120 人的规模化建设，擅长技术战略、组织效能与业务落地。',
    education: [
      { school: '华中科技大学', degree: '硕士', major: '计算机科学与技术', dateRange: '2009.09 ~ 2012.06', description: '• 研究方向：分布式系统\n• 校优秀硕士论文\n• 研究生会主席' },
    ],
    strengths: [
      { title: '经营结果', content: '负责 120 人研发团队，年营收从 2 亿增长至 7 亿' },
      { title: '组织效能', content: '主导技术中台建设，研发交付效率提升 50%、运维成本下降 30%' },
      { title: '人才梯队', content: '搭建人才梯队，晋升技术专家 15 人、管理者 8 人' },
    ],
    skills: [
      { name: '技术战略', content: '熟练掌握技术规划与架构治理，深入理解技术债管理与研发效能' },
      { name: '团队管理', content: '熟练掌握组织设计与人才梯队，深入理解绩效激励与跨部门协同' },
      { name: '工程', content: '深入理解微服务、云原生、DevOps 与质量体系' },
      { name: '经营', content: '熟练掌握预算管理、ROI 与降本增效，深入理解商业洞察' },
      { name: '影响力', content: '熟练掌握技术品牌与对外分享，深入理解跨部门推动' },
    ],
    experience: [
      { company: '某头部互联网公司', position: '技术总监', dateRange: '2019.07 ~ 至今', description: '• 负责核心业务研发团队（120 人），年营收从 2 亿增长至 7 亿\n• 主导技术中台建设，研发交付效率提升 50%，运维成本下降 30%\n• 搭建人才梯队，晋升技术专家 15 人、管理者 8 人\n• 推动质量文化建设，线上故障率下降 65%' },
      { company: '某独角兽', position: '研发经理', dateRange: '2015.07 ~ 2019.06', description: '• 从 0 组建 30 人团队，支撑业务 0→1 到规模化\n• 主导架构演进，系统支撑 10 倍流量增长' },
    ],
    projects: [
      { name: '研发效能平台', role: '发起人', dateRange: '2021.01 ~ 2021.12', description: '技术栈：DevOps 流水线 + 度量平台 + 组件市场\n• 使用一站式协作平台，需求交付周期缩短 40%\n• 沉淀 200+ 复用组件，跨团队复用率提升 50%\n• 建立研发度量体系，资源投入更聚焦', link: '' },
      { name: '出海技术体系建设', role: '总负责', dateRange: '2022.06 ~ 2023.06', description: '技术栈：多区域部署 + 合规框架 + 监控告警\n• 使用多区域合规架构，支撑 5 国上线\n• 通过合规前置设计，合规零事故\n• 建立全球容灾方案，可用性达 99.95%', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 公司 2023 卓越管理者\n• 技术品牌贡献奖' },
      { title: '🌐 其他', content: '• 多次行业技术大会演讲嘉宾\n• 内部技术大学讲师' },
    ],
  },
  { titleStyle: 'grad-shadow' },
)

// ══════════════════════════════════════════════════════════════
// 18. 教师 / 教育
// ══════════════════════════════════════════════════════════════
const teacher = mk(
  { id: 'tpl_teacher', name: '教师 / 教育', industry: '教育 / Education', icon: '📚', description: '教学、教研、学生管理与成果', category: '通用' },
  '#15803d',
  {
    name: '方证', position: '高中数学教师', phone: '138-0000-3344', email: 'fang.zheng@example.com', location: '西安市雁塔区',
    summary: '一线教学经验丰富，带过 6 届毕业班，擅长因材施教与班级管理，所带班级成绩名列前茅，注重教研沉淀与学生综合素养培养。',
    education: [
      { school: '陕西师范大学', degree: '本科', major: '数学与应用数学（师范）', dateRange: '2014.09 ~ 2018.06', description: '• GPA 3.7/4.0\n• 校级优秀师范生\n• 教学技能大赛一等奖' },
    ],
    strengths: [
      { title: '教学成绩', content: '连续 6 年带毕业班，班级平均分稳居年级前列，多名学生考入 985 高校' },
      { title: '重本提升', content: '所带班级重本上线率提升 20 个百分点' },
      { title: '教研沉淀', content: '开发校本复习资料 3 套全校推广，获评优秀班主任 3 次' },
    ],
    skills: [
      { name: '教学', content: '熟练掌握教学设计，深入理解课堂管理与分层教学、培优补差' },
      { name: '教研', content: '熟练掌握试题研究与考点梳理，深入理解校本课程开发' },
      { name: '班级', content: '熟练掌握班主任管理与家校沟通，深入理解学生心理辅导' },
      { name: '工具', content: '熟练使用希沃白板 / PPT / Excel 成绩分析 / 班级管理 App' },
      { name: '其他', content: '熟悉数学竞赛辅导与社团指导' },
    ],
    experience: [
      { company: '某重点中学', position: '数学教师 / 班主任', dateRange: '2018.07 ~ 至今', description: '• 连续 6 年带毕业班，班级平均分年级前列，多名学生考入 985 高校\n• 所带班级重本上线率提升 20 个百分点\n• 开发校本复习资料 3 套，全校推广使用\n• 获评校级优秀班主任 3 次' },
      { company: '某培训机构', position: '教研老师', dateRange: '2017.07 ~ 2018.06', description: '• 参与教材研发与师资培训，编写讲义 20 余万字\n• 设计分层练习体系，续班率提升 15%' },
    ],
    projects: [
      { name: '分层作业改革', role: '项目负责人', dateRange: '2021.09 ~ 2022.06', description: '技术栈：能力分层 + 差异化作业 + 数据反馈\n• 使用分层布置与反馈，学困生及格率提升 25%\n• 通过作业数据看板，精准定位薄弱知识点\n• 获教学创新奖，模式在年级推广', link: '' },
      { name: '数学兴趣小组', role: '指导老师', dateRange: '2019.03 ~ 至今', description: '技术栈：竞赛辅导 + 项目式学习 + 校内外赛事\n• 组织竞赛辅导与活动，学生获省级奖项 8 人次\n• 打造学校品牌社团，成员规模增长 3 倍\n• 联动高校资源，开设数学文化讲座', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 市级教学能手\n• 校级优秀班主任 ×3' },
      { title: '📜 证书', content: '• 高级中学教师资格证\n• 普通话一级乙等' },
    ],
  },
  { titleStyle: 'underline' },
)

// ══════════════════════════════════════════════════════════════
// 0. 默认模板（AI Agent / 全栈方向 · 真实项目整理）
// ══════════════════════════════════════════════════════════════
const tplOl = (items: string[]) => `<ol>${items.map(i => `<li>${i}</li>`).join('')}</ol>`
const tplUl = (items: string[]) => `<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>`

const defaultResume = mk(
  { id: 'tpl_default_resume', name: '默认模板', industry: '默认 / Default', icon: '📄', description: 'AI Agent / AI 应用开发方向 · 真实项目整理', category: '通用' },
  '#1E4FA3',
  {
    name: '【姓名】', position: '求职意向：AI 应用开发工程师 / AI Agent 开发工程师', phone: '【手机号】', email: '【邮箱】', location: '【所在城市】',
    summary: '聚焦企业级 AI 应用与 Agent 工程落地，负责权限感知 RAG 知识库问源、钉钉办公与研发协同 Agent 钉群智枢的核心开发，并独立完成 AI 低代码大屏搭建平台 agent-low-code 与已上线 AI 内容创作小程序图灵绘境。技术主线覆盖 LangGraph 编排 → BM25 + 向量混合召回 → RRF 融合 → Cross-Encoder 精排 → ACL 权限过滤 → 引用溯源，以及 Plan-and-Solve 任务规划 → 工具路由与参数治理 → 证据校验 → 写操作确认 → SSE 流式交互与评测闭环；同时具备 Vue 3 / TypeScript 与 Java / Spring Boot 全栈交付能力。',
    education: [
      { school: '江西应用科技学院', degree: '本科', major: '【专业】', dateRange: '【入学时间】—【毕业时间】', description: '' },
    ],
    strengths: [
      { title: 'AI Agent 端到端交付', content: '负责企业级 RAG 知识库问源、钉钉办公与研发协同 Agent 钉群智枢的核心开发，并独立落地 agent-low-code、图灵绘境等 AI 应用，具备从需求拆解、架构设计、工具集成到前后端实现与评测验证的完整交付能力。' },
      { title: 'RAG 与 Context Engineering', content: '实践结构感知切分与父子块、Elasticsearch BM25 + Qdrant 向量混合召回、RRF 融合、Cross-Encoder 精排、ACL 前置过滤与引用溯源，并以 Recall@K / MRR / nDCG@K 评估闭环。' },
      { title: 'Agent 运行时与工具治理', content: '实践 Plan-and-Solve 任务规划、能力注册表与分层路由、工具参数 Schema 校验、失败归类、证据校验、写操作确认，以及双模型故障切换、SSE 流式交互与 Outbox 可靠性治理。' },
      { title: '全栈与工程化底座', content: '掌握 Vue 3 / TypeScript、Java 17 / Spring Boot 3、Python / FastAPI、NestJS，覆盖前端交互、后端服务、数据建模与工程化治理；实践权限控制、幂等去重、审计脱敏、SSRF 防护与接口限流。' },
    ],
    skills: [
      {
        name: 'AI 应用开发',
        content: tplUl([
          '熟悉 RAG 工程链路：文档解析与结构切分、父子块检索、Elasticsearch BM25 + Qdrant 向量双路召回、RRF 融合、bge-reranker-v2-m3 Cross-Encoder 精排、ACL 前置过滤与引用溯源，能用 Recall@K / MRR / nDCG@K 评估检索效果。',
          '熟悉 LangGraph（LangChain 生态）编排与 Prompt / Context Engineering，实践 Multi-Query、HyDE、问题改写、上下文组装、前缀缓存友好提示词组织、单路检索失败降级与无结果兜底。',
          '熟悉 Agent 运行时与工具治理：Plan-and-Solve 任务规划、能力注册表与分层路由、工具参数 Schema 校验、失败归类、证据校验、写操作确认、SQLite StateDict 挂起与重放、Outbox 对账。',
          '熟悉多模型适配与流式交互：OpenAI / Claude / GLM 适配、SSE 事件推送、JSON Patch 增量更新、双模型故障切换与冷却恢复、受控 Reflection 二次校验与回归评测。',
          '熟悉大模型应用基础：OpenAI / DeepSeek / Claude / GLM 等模型 API 接入、Function Calling / Tool Use、结构化输出、上下文与 Token 成本控制、SSE 流式输出与失败降级。',
          '熟悉多模态 AI 能力接入：图片分析、提示词反推、同款生成、图片编辑与视频生成等第三方能力封装、异步任务状态推送与异常处理；了解 MCP（Model Context Protocol）、Agent Skills、LoRA / QLoRA 微调、AWQ 量化与 Ollama / vLLM 本地推理等常见生态。',
        ]),
      },
      {
        name: '开发技术',
        content: tplUl([
          '掌握 Vue 3 / TypeScript / Composition API / UniApp，熟悉 Pinia、Vue Router、Vite、Element Plus、Tailwind CSS、ECharts，具备组件抽象、富文本交互与前端工程化能力。',
          '熟悉 Java 17 / Spring Boot 3 / Spring Security / MyBatis-Plus / MySQL / Flyway，能独立完成 REST API、权限控制、数据建模与数据库版本管理。',
          '熟悉 Python / FastAPI 服务端开发，能完成 RAG / Agent 接口设计、SSE 流式响应与服务部署；熟悉 NestJS / Prisma 与 MySQL / MongoDB / Redis，能完成全栈服务与 Docker Compose 本地部署。',
          '熟悉工程质量与可靠性治理，实践接口限流、幂等去重、审计脱敏、SSRF 防护、错误监控与性能优化；熟悉微信登录支付、腾讯云 COS 与 JWT。',
        ]),
      },
    ],
    experience: [
      {
        company: '深圳创通易购科技有限公司',
        position: 'AI 应用开发工程师',
        dateRange: '【开始时间】—【结束时间】',
        description: '<p class="exp-product"><strong>负责产品：</strong>问源（企业文档 RAG 知识库）、钉群智枢（钉钉办公与研发协同 Agent）</p><ul><li><strong>负责企业级 AI 应用问源与钉群智枢</strong>的需求理解、架构设计、开发实现与部署验证，覆盖 RAG 知识库、Agent 运行时、模型接入、工具编排、权限控制与前端交互闭环。</li><li>主导企业级文档 RAG 知识库<strong>问源从 0 到 1 建设</strong>：使用 LangGraph 编排问题改写、召回、精排、上下文组装与生成节点，并行接入 Elasticsearch BM25 与 Qdrant 向量检索，以 <strong>RRF 融合、Cross-Encoder 精排与父子块去重</strong>组织上下文，并输出文件、章节、页码与原文片段引用。</li><li>设计钉钉办公与研发协同 Agent「<strong>钉群智枢</strong>」运行时：实现六阶段流水线、结构化任务规划与<strong>最多 4 步工具计划</strong>，接入文档、群消息、会议纪要、GitLab 与 Jenkins 等工具，完成权限筛选、参数 Schema 校验、失败归类、证据校验、写操作确认与<strong>双模型故障切换</strong>。</li><li>建设 AI 工程治理与评测闭环：沉淀<strong>32 项能力注册表</strong>与工具参数校验机制，建设<strong>45 个真实事故复盘、50 条任务级评测集与 270+ 条回归/黄金校验用例</strong>，配套 Recall@K / MRR / nDCG@K 检索评估、离线回归测试与只读日志切片脱敏，保障系统可控、可观测、可回归。</li></ul>',
      },
    ],
    projects: [
      {
        name: '钉群智枢',
        role: '钉钉办公与研发协同 Agent｜AI 应用开发 · 端到端 Owner · 从 0→1',
        dateRange: '【项目时间】',
        description: '<p><strong>项目背景：</strong>面向钉钉群协作场景，构建事件驱动的 Agent 运行时。@ 机器人可完成查人、查文档、查日程、群聊总结、待办/通知等任务；模型只负责意图理解和自然语言生成，事实获取全部经过工具与证据校验，防止编造、越权写操作和答非所问。</p><p><strong>指标与效果：</strong>以六阶段流水线与唯一发送出口保证单条消息仅发送一次、子问题全覆盖、模型故障显式告知；以 32 项能力注册表 + 声明式 guard 约束快路径与语义槽位路由，降低误触发与路由漂移；沉淀 45 个真实事故复盘、50 条任务级评测集（14 条真实事故来源 + 36 条显式标注合成场景）与 270+ 条回归/黄金校验用例，形成可回归、可观测、可审计的工程闭环。</p><p><strong>我的职责：</strong></p>' + tplOl([
          '设计并实现六阶段 Agent 流水线：准入 → 意图 → 计划 → 覆盖 → 发送 → 降级，阶段只返回决策对象，主链只做编排；通过唯一发送出口 compose_turn 和 AST 架构守卫，统一保证“一条消息只发送一次、子问题全覆盖、模型故障明确告知”。',
          '建立能力注册表与分层路由：以 32 项能力注册表为唯一来源，派生意图路由、工具白名单、快路径和提示词示例；快路径按“不可信来源默认拒绝 + 声明式 guard”执行，向量/规则只做召回，语义槽位缺失时统一交回意图模型，降低误触发和路由漂移。',
          '实现工具治理与计划执行：对模型工具参数做 Schema 校验、别名归一和意图槽位补齐；将工具失败归类收敛到单一失败规则表，失败结果不计入证据；计划执行支持非法步骤局部隔离、依赖剪枝、同轮超时复用、并发信号量与墙钟预算，避免单步失败拖垮整轮。',
          '构建群聊 RAG-lite 与分层记忆：群聊检索只访问当前群、内存内排序并按 messageId 去重，LLM 重排失败时回退字面排序；长期记忆支持 FTS5/BM25、可选 embedding、时间近因与 RRF 融合，并在存储层对 Fact 字段、数字和结论做证据锚定，阻断模型把无依据总结写入长期记忆。',
          '实现写操作确认与消息可靠性机制：基于 SQLite StateDict 保存待确认写操作，用户本人确认后以 confirmed=True 重放同一次调用；权限按 sender_id 校验，敏感写操作支持幂等去重与审计脱敏；出站使用 Outbox 状态机处理未知结果与对账，单实例文件锁避免双开重复回复。',
          '建立评测与可观测闭环：整理 45 个真实事故复盘，建设 50 条任务级评测集（14 条真实事故来源 + 36 条显式标注的合成场景）及 270+ 条回归/黄金校验用例；引入提示词 hash 基线、判分器负例自检、只读日志切片脱敏、SSE 实时日志面板和受限自修复台账，验证改动不破坏核心不变量。',
        ]) + '<p class="tech-keywords"><strong>技术关键词：</strong>Python · 钉钉开放接口 · LLM API · Plan-and-Solve · GitLab · Jenkins · SQLite StateDict · FTS5/BM25 · RRF · Outbox · SSE · AST 架构守卫</p>',
        link: 'https://github.com/zoujinglong666/ding-bot',
      },
      {
        name: '问源',
        role: '企业级权限感知 RAG 知识库｜AI 应用开发 · 端到端 Owner · 从 0→1',
        dateRange: '【项目时间】',
        description: '<p><strong>项目背景：</strong>面向企业制度、合同及操作文档问答场景，构建支持私有化内网部署的权限感知 RAG 知识库。系统覆盖文档解析、结构切分、索引构建、混合召回、精排与引用生成链路，在回答中返回文件名、章节、页码和片段等引用信息，并通过 ACL 条件限制候选文档范围，防止越权检索与无依据回答。</p><p><strong>指标与效果：</strong>采用 BM25 ⊕ 向量 → RRF → Cross-Encoder 两段式召回与精排，兼顾编号/制度名字面命中与口语化语义召回；ACL 前置到 Elasticsearch / Qdrant 两路过滤，避免无权内容进入 Prompt；提供 Recall@K / MRR / nDCG@K 评估脚本，支撑召回策略量化调优。</p><p><strong>我的职责：</strong></p>' + tplOl([
          '从 0→1 构建文档解析、结构切分、索引、混合召回、精排与引用生成流程，支持结构感知切分、父子块检索及父块去重，兼顾检索粒度与上下文完整性。',
          '使用 LangGraph 编排问题改写（Multi-Query / HyDE）、召回、重排序、上下文组装与生成节点，复用检索逻辑支持不同回答入口。',
          '并行调用 Elasticsearch BM25 与 Qdrant 向量检索，以 RRF 融合候选排名，再使用 bge-reranker-v2-m3 Cross-Encoder 精排，兼顾编号精确匹配与语义查询。',
          '将用户、部门和角色的 ACL 条件下推至两路检索引擎，限制候选文档范围；输出文件名、章节、页码和片段等引用信息，提升答案可追溯性。',
          '实现单路检索失败降级、无结果直接返回、前缀缓存友好 Prompt 组装及分阶段耗时和召回数量记录，保留异常场景下的链路可观测性。',
          '提供 Recall@K、MRR、nDCG@K 评估脚本，量化检索与排序效果，支撑召回策略调优。',
        ]) + '<p class="tech-keywords"><strong>技术关键词：</strong>Python · FastAPI · LangGraph · Elasticsearch BM25 · Qdrant · bge-m3 · bge-reranker-v2-m3 · MinerU · RRF · ACL · 父子块 · PostgreSQL · MinIO</p>',
        link: 'https://github.com/zoujinglong666/WenYuan',
      },
      {
        name: 'agent-low-code',
        role: 'AI 驱动的低代码大屏搭建平台｜个人项目 · 端到端 Owner · 从 0→1',
        dateRange: '【项目时间】',
        description: '<p><strong>项目背景：</strong>面向大屏搭建与可视化编辑场景，构建 AI 驱动的低代码大屏搭建平台。系统将自然语言交互与 Schema 驱动画布结合，用户可创建大屏、调整组件并配置数据绑定；模型生成与二次校验结果转换为 JSON Patch 增量操作，配合 SSE 实时推送执行阶段与画布变更，提升搭建效率与交互体验。</p><p><strong>指标与效果：</strong>以 Router Agent → LLM → Reflection 分阶段编排与二次校验约束模型输出，将修改建议转换为 JSON Patch 增量操作；SSE 推送意图识别、生成、反思校验和画布修改事件；Monorepo 共享组件模型、接口类型、事件契约与 46 个错误码，降低前后端契约漂移。</p><p><strong>我的职责：</strong></p>' + tplOl([
          '从 0→1 搭建 AI 驱动低代码大屏平台，将自然语言交互与 Schema 驱动画布结合，支持大屏创建、组件增删修改、数据绑定及版本快照。',
          '实现关键词意图路由、模型生成、二次模型校验（Reflection）的分阶段流程，将修改建议转换为 JSON Patch 增量操作，降低模型直接改写画布的不确定性。',
          '基于 SSE 推送意图识别、生成、反思校验和画布修改事件，让前端实时展示执行阶段并接收增量变更。',
          '抽象 OpenAI、Claude、GLM 模型适配器，在 Monorepo 中共享组件模型、接口类型、事件契约与错误码，统一多模型接入与前后端类型。',
          '配套画布管理（Schema CRUD / 循环检测）、数据视图（MySQL / MongoDB / Redis）、版本快照及 Docker Compose 配置，支持可视化编辑、数据接入与本地部署，形成 AI 交互与可视化编辑结合的全栈实践。',
        ]) + '<p class="tech-keywords"><strong>技术关键词：</strong>Vue 3 · TypeScript · Pinia · ECharts · NestJS · Prisma · MySQL · MongoDB · Redis · SSE · JSON Patch · OpenAI / Claude / GLM · Monorepo · Docker Compose</p>',
        link: 'https://github.com/zoujinglong666/agent-low-code',
      },
    ],
    custom: [
      { title: '图灵绘境', content: 'UniApp + Vue 3 + Java 17 / Spring Boot 3 + SSE + 腾讯云 COS：覆盖微信小程序与 H5，落地图片分析、提示词反推、同款生成、图片编辑与视频生成；基于 Spring Security + JWT、MyBatis-Plus + Flyway 与 COS 预签名直传，打通微信登录、游客/会员/积分与支付闭环。' },
      { title: 'ForgeFlow 研流', content: 'React 19 + TypeScript + Vite + FastAPI + SQLAlchemy 2 + SQLite + DeepSeek：MVP 阶段 0–3 跑通项目 → 素材 → 需求画布 → AI 分析 → 人工审核 → 正式需求树与版本 → 文档中心 → 开发任务/计划 → 风险评估 → 审批 → 质量门禁闭环，AI Provider 支持离线 Mock、DeepSeek 与 OpenAI 兼容接口（github.com/zoujinglong666/ForgeFlow）。' },
      { title: '闪聘 · 简历编辑器', content: 'Vue 3 + TypeScript + Vite：本地优先的中文简历编辑器，支持自由编排画布、实时预览、PDF 矢量 / PNG / HTML / Word / Markdown / JSON 导出、37+ 行业模板、JD 智能优化与外部大模型 AI 助手，配套 ATS 兼容性检查与本地启发式评分；已部署 Vercel 可在线体验（resume-editer-p8g3.vercel.app）。' },
    ],
  },
  { titleStyle: 'grad-band', fontSize: 12.5, lineHeight: 1.5, pageMargin: 14, marginTop: 12, marginRight: 14, marginBottom: 12, marginLeft: 14, moduleGap: 10, itemGap: 6 },
)

// 默认模板按主站顺序展示：个人信息 → 教育经历 → 专业技能 → 工作经历 → 项目经历 → 其他个人作品 → 个人优势
{
  const order = ['personal', 'education', 'skill', 'experience', 'project', 'custom', 'strength']
  defaultResume.data.modules.forEach((m) => {
    const idx = order.indexOf(m.type)
    m.order = idx >= 0 ? idx : order.length
  })
  defaultResume.data.modules.sort((a, b) => a.order - b.order)
}

/**
 * 模板库的职业领域分组（用于按职业分类展示）。
 * key 与 BuiltInTemplate.category 对应；label/icon 仅用于 UI 展示。
 * 顺序即分组展示顺序。
 */
export interface TemplateGroup {
  key: string
  label: string
  icon: string
}
export const TEMPLATE_GROUPS: TemplateGroup[] = [
  { key: '互联网技术', label: '技术研发', icon: '💻' },
  { key: '产品运营', label: '产品 · 运营 · 市场', icon: '📱' },
  { key: '设计创意', label: '设计创意', icon: '🎨' },
  { key: '职能支持', label: '职能支持', icon: '🧩' },
  { key: '通用', label: '通用 · 管理 · 教育', icon: '🧭' },
]

// ══════════════════════════════════════════════════════════════
// 19. 算法工程师（AI / 机器学习）
// ══════════════════════════════════════════════════════════════
const algorithm = mk(
  { id: 'tpl_algorithm', name: '算法工程师', industry: '算法 / Algorithm', icon: '🧠', description: '机器学习、NLP、推荐与搜索', category: '互联网技术' },
  '#4f46e5',
  {
    name: '冲虚', position: '算法工程师', phone: '138-0000-2026', email: 'chong.xu@example.com', location: '北京市海淀区',
    summary: '专注机器学习与推荐/搜索算法，主导过亿级用户推荐系统重构，熟悉 NLP 与大规模特征工程，以离线/在线指标双重提升证明算法价值。',
    education: [
      { school: '清华大学', degree: '硕士', major: '计算机科学与技术（机器学习方向）', dateRange: '2018.09 ~ 2021.06', description: '• GPA 3.8/4.0，研究方向：推荐系统\n• 顶会论文 ICASSP 一作 1 篇\n• 校 AI 竞赛战队核心' },
    ],
    strengths: [
      { title: '推荐增效', content: '主导信息流推荐模型升级，人均时长提升 11%，点击率提升 7%' },
      { title: '工程落地', content: '搭建特征平台与离线评估体系，模型迭代周期从 2 周缩短至 3 天' },
      { title: '召回优化', content: '多路召回 + 向量召回重构，召回覆盖率提升 35%，长尾内容曝光翻倍' },
    ],
    skills: [
      { name: '机器学习', content: '熟练掌握 LR / GBDT / DeepFM，深入理解 Transformer、对比学习与多任务模型' },
      { name: 'NLP / 搜索', content: '熟练掌握文本分类、向量召回（Faiss / ANN），深入理解 Query 理解与时序建模' },
      { name: '特征与工程', content: '熟练掌握特征工程与特征平台，深入理解 Spark / Flink 离线实时特征' },
      { name: '框架', content: '熟练掌握 PyTorch / TensorFlow，熟悉 Ray / Triton 推理服务' },
      { name: '数据', content: '熟练掌握 Hive / SQL，熟悉 Kafka 与离线样本拼接' },
    ],
    experience: [
      { company: '字节跳动', position: '算法工程师', dateRange: '2021.07 ~ 至今', description: '• 负责信息流推荐精排，模型升级后人均时长 +11%、CTR +7%\n• 主导向量召回重构，多路召回覆盖率 +35%，长尾内容曝光翻倍\n• 搭建离线评估与特征平台，模型迭代周期从 2 周缩短至 3 天\n• 设计多目标融合（时长/互动/关注），核心指标全面正向' },
      { company: '某 AI 实验室', position: '算法实习生', dateRange: '2020.06 ~ 2021.05', description: '• 参与对话意图识别模型训练，F1 提升 6 个百分点\n• 输出特征规范文档，被团队作为标准参考' },
    ],
    projects: [
      { name: '多模态内容理解', role: '算法负责人', dateRange: '2023.02 ~ 2023.09', description: '技术栈：ResNet + BERT + 多模态融合\n• 使用图文联合表征，内容标签准确率提升至 92%\n• 支撑推荐去重与优质内容加权，完播率提升 5%\n• 模型部署至 Triton，推理 P99 < 80ms', link: '' },
      { name: '向量召回平台', role: '核心开发', dateRange: '2022.04 ~ 2022.11', description: '技术栈：Faiss + ANN + 实时特征\n• 使用双塔模型 + 向量检索，召回候选从千级扩至百万级\n• 通过流式特征更新，新内容冷启动曝光提升 40%\n• 平台化后 5 个业务线复用', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 公司 2023 算法突破奖\n• CCF 推荐系统赛道 Top 3' },
      { title: '📜 论文 / 证书', content: '• ICASSP 一作论文 1 篇\n• Kaggle 大师（Master）' },
    ],
  },
  { titleStyle: 'leftbar' },
)

// ══════════════════════════════════════════════════════════════
// 20. 运维 / DevOps 工程师
// ══════════════════════════════════════════════════════════════
const devops = mk(
  { id: 'tpl_devops', name: '运维 / DevOps 工程师', industry: '运维 / DevOps', icon: '⚙️', description: '云原生、CI/CD、稳定性建设', category: '互联网技术' },
  '#0e7490',
  {
    name: '左冷禅', position: '高级 DevOps 工程师', phone: '138-0000-3070', email: 'zuo.lengchan@example.com', location: '深圳市南山区',
    summary: '擅长云原生体系建设与稳定性保障，主导过从物理机到 K8s 的平滑迁移，建立可观测性与自动化运维体系，大促零重大故障。',
    education: [
      { school: '华中科技大学', degree: '本科', major: '网络工程', dateRange: '2015.09 ~ 2019.06', description: '• GPA 3.6/4.0\n• 校 Linux 开源社区发起人\n• 网络技术竞赛一等奖' },
    ],
    strengths: [
      { title: '降本增效', content: '主导容器化与混部，服务器成本下降 32%，资源利用率提升至 45%' },
      { title: '稳定性', content: '建设全链路可观测，故障定位时效从小时级降至 5 分钟' },
      { title: '自动化', content: '落地 GitOps 流水线，发布效率提升 4 倍，变更失败率下降 60%' },
    ],
    skills: [
      { name: '云原生', content: '熟练掌握 K8s / Docker，深入理解 Service Mesh（Istio）、Operator 与 Helm' },
      { name: 'CI/CD', content: '熟练掌握 GitLab CI / Argo CD（GitOps），深入理解 Jenkins Pipeline 与制品管理' },
      { name: '可观测', content: '熟练掌握 Prometheus / Grafana / Loki，深入理解 OpenTelemetry 与告警治理' },
      { name: 'IaC', content: '熟练掌握 Terraform / Ansible，深入理解多云编排与基础设施即代码' },
      { name: '中间件', content: '熟悉 Nginx / Redis / Kafka 运维与高可用部署' },
    ],
    experience: [
      { company: '腾讯', position: '高级 DevOps 工程师', dateRange: '2019.07 ~ 至今', description: '• 主导物理机到 K8s 平滑迁移，服务器成本下降 32%，资源利用率升至 45%\n• 建设全链路可观测体系，故障定位时效从小时级降至 5 分钟\n• 落地 GitOps 流水线，发布效率提升 4 倍，变更失败率下降 60%\n• 大促稳定性保障，连续 3 年零重大故障' },
      { company: '某 SaaS 公司', position: '运维工程师', dateRange: '2018.07 ~ 2019.06', description: '• 负责生产环境监控告警，告警准确率提升至 90%\n• 编写自动化脚本 200+，重复运维工作量减少 50%' },
    ],
    projects: [
      { name: '多云容器平台', role: '技术负责人', dateRange: '2022.03 ~ 2022.12', description: '技术栈：K8s 多集群 + Istio + Terraform\n• 使用 Terraform 统一多云基础设施，环境交付从 3 天缩短至 2 小时\n• 通过 HPA + 混部，资源成本再降 18%\n• 沉淀运维规范，被 10+ 团队采纳', link: '' },
      { name: '智能告警治理', role: '核心开发', dateRange: '2021.05 ~ 2021.11', description: '技术栈：Prometheus + AlertManager + 降噪算法\n• 使用动态阈值与告警收敛，无效告警下降 70%\n• 建立 OnCall 轮值与 SLO 体系，MTTR 下降 40%', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 腾讯 2023 运维之星\n• 内部技术分享 8 次' },
      { title: '📜 证书', content: '• CKA（Kubernetes 管理员认证）\n• AWS Solutions Architect' },
    ],
  },
  { titleStyle: 'minimal' },
)

// ══════════════════════════════════════════════════════════════
// 21. 游戏客户端开发
// ══════════════════════════════════════════════════════════════
const gameDev = mk(
  { id: 'tpl_gamedev', name: '游戏客户端开发', industry: '游戏 / Game', icon: '🎮', description: 'Unity / Cocos、性能优化、玩法实现', category: '互联网技术' },
  '#7c3aed',
  {
    name: '田伯光', position: '游戏客户端开发工程师', phone: '138-0000-4090', email: 'tian.boguang@example.com', location: '上海市徐汇区',
    summary: '专注 Unity / Cocos 游戏客户端开发，擅长性能优化与核心玩法实现，主导过百万 DAU 手游的客户端架构升级与包体治理。',
    education: [
      { school: '电子科技大学', degree: '本科', major: '数字媒体技术', dateRange: '2016.09 ~ 2020.06', description: '• GPA 3.7/4.0\n• 校游戏开发社团负责人\n• 独立游戏获校级金奖' },
    ],
    strengths: [
      { title: '性能优化', content: '主导客户端帧率优化，中低端机平均帧率从 32 提升至 52 FPS' },
      { title: '包体治理', content: '资源分级 + AssetBundle 重构，安装包体积下降 38%' },
      { title: '玩法落地', content: '独立实现战斗系统核心模块，支撑 3 个版本活动准时上线' },
    ],
    skills: [
      { name: '引擎', content: '熟练掌握 Unity（C#）/ Cocos Creator（TS），深入理解 ECS、热更新与 Lua 框架' },
      { name: '性能', content: '熟练掌握 DrawCall / 内存 / GC 优化，深入理解 UWA 性能分析与 GPU Profiler' },
      { name: '框架', content: '熟练掌握 MVVM / 状态机 / 对象池，深入理解 Addressables 资源管理' },
      { name: '工具', content: '熟练使用 Git / Jenkins，了解 Shader 与特效调试' },
      { name: '协作', content: '熟悉与策划 / 美术协作，掌握关卡配置与数值表对接' },
    ],
    experience: [
      { company: '米哈游', position: '游戏客户端工程师', dateRange: '2020.07 ~ 至今', description: '• 负责核心战斗系统，独立实现技能 / buff / 碰撞模块，支撑 3 个版本活动准时上线\n• 主导中低端机性能优化，平均帧率从 32 提升至 52 FPS，崩溃率下降 45%\n• 资源分级 + AssetBundle 重构，安装包体积下降 38%\n• 搭建客户端日志与灰度机制，线上问题定位效率提升 3 倍' },
      { company: '某休闲游戏公司', position: '客户端开发', dateRange: '2019.07 ~ 2020.06', description: '• 负责休闲玩法开发，周活提升 20%\n• 接入广告 SDK 与埋点，变现数据可量化' },
    ],
    projects: [
      { name: '开放世界渲染优化', role: '客户端负责人', dateRange: '2023.01 ~ 2023.08', description: '技术栈：Unity URP + 分块加载 + LOD\n• 使用分块流式加载，大世界场景内存峰值下降 40%\n• 通过 GPU Instancing，同屏单位数提升 3 倍\n• 帧率稳定性显著改善，商店评分提升 0.3', link: '' },
      { name: '热更新框架', role: '核心开发', dateRange: '2022.02 ~ 2022.08', description: '技术栈：HybridCLR + 资源差分\n• 使用差分热更，补丁体积下降 70%，更新成功率 99%\n• 支撑运营活动周更，无需发版', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 公司 2023 客户端技术奖\n• Global Game Jam 最佳创意' },
      { title: '🌐 其他', content: '• 独立游戏上线 TapTap，下载 10w+' },
    ],
  },
  { titleStyle: 'grad-pill' },
)

// ══════════════════════════════════════════════════════════════
// 22. 嵌入式 / 硬件开发工程师
// ══════════════════════════════════════════════════════════════
const embedded = mk(
  { id: 'tpl_embedded', name: '嵌入式 / 硬件开发', industry: '嵌入式 / Embedded', icon: '🔌', description: 'MCU、RTOS、驱动与物联网', category: '互联网技术' },
  '#334155',
  {
    name: '丹青生', position: '嵌入式软件工程师', phone: '138-0000-5080', email: 'danqing.sheng@example.com', location: '苏州市工业园区',
    summary: '熟悉 MCU/RTOS 与 Linux 驱动开发，主导过物联网终端从选型到量产的全流程，注重功耗、稳定性与量产良率。',
    education: [
      { school: '东南大学', degree: '本科', major: '电子信息工程', dateRange: '2014.09 ~ 2018.06', description: '• GPA 3.6/4.0\n• 电子设计竞赛全国一等奖\n• 校机器人队硬件负责人' },
    ],
    strengths: [
      { title: '功耗优化', content: '主导低功耗设计，待机电流从 1.2mA 降至 80μA，续航提升 10 倍' },
      { title: '量产交付', content: '负责终端从研发到量产，良率从 92% 提升至 99.2%' },
      { title: '稳定性', content: '设计看门狗 + 断网自愈机制，设备年离线率下降至 0.5%' },
    ],
    skills: [
      { name: 'MCU', content: '熟练掌握 STM32 / ESP32，深入理解 FreeRTOS、低功耗与中断管理' },
      { name: 'Linux', content: '熟练掌握 Linux 驱动与设备树，深入理解字符/块设备与内核模块' },
      { name: '通信', content: '熟练掌握 BLE / Wi-Fi / LoRa / MQTT，深入理解 OTA 与通信协议栈' },
      { name: '工具', content: '熟练使用示波器 / 逻辑分析仪、J-Link、Keil / VSCode' },
      { name: '软硬协同', content: '熟悉原理图审阅与 PCB 协作，掌握 C / C++ / Python 测试脚本' },
    ],
    experience: [
      { company: '大疆', position: '嵌入式软件工程师', dateRange: '2018.07 ~ 至今', description: '• 负责飞控外设驱动，主导低功耗设计使待机电流从 1.2mA 降至 80μA\n• 设计看门狗 + 断网自愈，设备年离线率降至 0.5%\n• 负责终端量产导入，良率从 92% 提升至 99.2%\n• 编写自动化产测脚本，单台测试工时下降 60%' },
      { company: '某 IoT 公司', position: '嵌入式开发', dateRange: '2017.07 ~ 2018.06', description: '• 负责传感器采集固件，采样精度提升 15%\n• 实现 OTA 差分升级，升级失败率 <0.1%' },
    ],
    projects: [
      { name: '低功耗物联网终端', role: '主开发', dateRange: '2022.03 ~ 2022.10', description: '技术栈：ESP32 + FreeRTOS + LoRa\n• 使用 Tickless 低功耗 + 事件唤醒，续航提升 10 倍\n• 通过断点续传 OTA，远程升级成功率 99.5%\n• 量产 5 万台，客户返修率 <1%', link: '' },
      { name: '电机控制算法', role: '核心开发', dateRange: '2021.04 ~ 2021.11', description: '技术栈：STM32 + FOC 算法\n• 使用无感 FOC 实现静音调速，噪声下降 12dB\n• 通过自整定 PID，启动成功率提升至 99.9%', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 全国电子设计竞赛一等奖\n• 公司 2023 硬件协同奖' },
      { title: '🌐 其他', content: '• 开源硬件项目 Star 600+' },
    ],
  },
  { titleStyle: 'thin-underline' },
)

// ══════════════════════════════════════════════════════════════
// 23. 市场营销 / 品牌经理
// ══════════════════════════════════════════════════════════════
const marketing = mk(
  { id: 'tpl_marketing', name: '市场营销 / 品牌经理', industry: '市场 / Marketing', icon: '📣', description: '品牌策略、整合营销、增长', category: '产品运营' },
  '#db2777',
  {
    name: '绿竹翁', position: '市场营销 / 品牌经理', phone: '138-0000-6070', email: 'lvzhu.weng@example.com', location: '上海市静安区',
    summary: '擅长品牌定位与整合营销，操盘过亿级曝光 campaign 与新品上市，以数据驱动渠道投放与 ROI 优化，兼具创意与生意思维。',
    education: [
      { school: '复旦大学', degree: '本科', major: '市场营销', dateRange: '2015.09 ~ 2019.06', description: '• GPA 3.7/4.0\n• 全国大学生营销策划大赛冠军\n• 校品牌社团创始人' },
    ],
    strengths: [
      { title: '品牌增长', content: '主导品牌升级，半年内品牌搜索指数提升 120%，溢价能力提升' },
      { title: 'Campaign 破圈', content: '操盘整合营销 campaign，总曝光 3 亿+，获客成本下降 28%' },
      { title: '渠道 ROI', content: '搭建渠道投放模型，营销 ROI 从 1:3 提升至 1:5.2' },
    ],
    skills: [
      { name: '品牌', content: '熟练掌握品牌定位与视觉体系，深入理解 Brand Pyramid 与品牌资产评估' },
      { name: '整合营销', content: '熟练掌握 campaign 策划与 KOL 矩阵，深入理解内容种草与事件营销' },
      { name: '增长', content: '熟练掌握渠道投放与转化漏斗，深入理解 ROI / CAC / LTV 优化' },
      { name: '数据', content: '熟练掌握 GA / 神策 / 巨量引擎看板，深入理解 A/B 与归因分析' },
      { name: '协作', content: '熟练掌握与产品 / 设计 / 销售协同，熟悉 PR 与媒介采购' },
    ],
    experience: [
      { company: '欧莱雅', position: '品牌经理', dateRange: '2019.07 ~ 至今', description: '• 负责核心产品线品牌，半年品牌搜索指数 +120%，溢价提升\n• 操盘整合营销 campaign，总曝光 3 亿+，获客成本下降 28%\n• 搭建渠道投放模型，营销 ROI 从 1:3 提升至 1:5.2\n• 联动电商大促，品类 GMV 同比 +35%' },
      { company: '某新消费品牌', position: '市场专员', dateRange: '2018.07 ~ 2019.06', description: '• 负责社媒内容，账号涨粉 50 万+\n• 策划节日活动，互动率提升 3 倍' },
    ],
    projects: [
      { name: '新品上市整合营销', role: '项目负责人', dateRange: '2023.03 ~ 2023.07', description: '技术栈：KOL 矩阵 + 站内外联动 + 效果归因\n• 使用分层种草 + 搜索承接，新品首月销量超预期 60%\n• 通过归因模型优化预算，浪费率下降 22%\n• 沉淀上市 SOP，复用至 3 条产品线', link: '' },
      { name: '品牌年轻化项目', role: '主操盘', dateRange: '2022.05 ~ 2022.11', description: '技术栈：联名 IP + 内容共创 + 线下快闪\n• 使用跨界联名触达 Z 世代，新客占比提升至 55%\n• 社交媒体话题量 8000 万+，品牌好感度提升 18 分', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 公司 2023 年度市场奖\n• 金投赏优秀奖' },
      { title: '🌐 其他', content: '• 英语可作为工作语言' },
    ],
  },
  { titleStyle: 'grad-pill' },
)

// ══════════════════════════════════════════════════════════════
// 24. 项目管理（PMO / 技术项目）
// ══════════════════════════════════════════════════════════════
const projectMgr = mk(
  { id: 'tpl_pmm', name: '项目管理（PMO）', industry: '项目 / Project', icon: '🗂️', description: '跨团队协同、交付节奏、风险管控', category: '产品运营' },
  '#0891b2',
  {
    name: '计无施', position: '技术项目经理 / PMO', phone: '138-0000-7080', email: 'ji.wushi@example.com', location: '杭州市滨江区',
    summary: '擅长跨团队研发项目交付与流程治理，主导过敏捷转型与多项目组合管理，以节奏把控与风险前置保障项目准时交付。',
    education: [
      { school: '浙江大学', degree: '本科', major: '信息管理与信息系统', dateRange: '2014.09 ~ 2018.06', description: '• GPA 3.6/4.0\n• 校项目管理协会会长\n• 案例大赛一等奖' },
    ],
    strengths: [
      { title: '准时交付', content: '管理 12 条研发线，项目准时交付率从 78% 提升至 95%' },
      { title: '流程提效', content: '主导敏捷转型，需求平均交付周期缩短 30%' },
      { title: '风险管控', content: '建立风险看板，重大风险前置发现率提升至 90%' },
    ],
    skills: [
      { name: '方法论', content: '熟练掌握敏捷 / Scrum / Kanban，深入理解 PMP 与关键路径法（CPM）' },
      { name: '协同', content: '熟练掌握跨团队项目管理，深入理解干系人管理与冲突协调' },
      { name: '工具', content: '熟练掌握 Jira / Confluence / Teambition，深入理解甘特图与燃尽图' },
      { name: '度量', content: '熟练掌握研发效能度量，深入理解 DORA 指标与交付质量' },
      { name: '软技能', content: '熟练主持复盘与跨部门会议，具备向上汇报能力' },
    ],
    experience: [
      { company: '蚂蚁集团', position: '技术项目经理', dateRange: '2018.07 ~ 至今', description: '• 管理 12 条研发线，项目准时交付率从 78% 提升至 95%\n• 主导敏捷转型，需求平均交付周期缩短 30%\n• 建立风险看板与周度健康度机制，重大风险前置发现率 90%\n• 推动效能度量体系，团队吞吐提升 25%' },
      { company: '某互联网公司', position: '项目协调', dateRange: '2017.07 ~ 2018.06', description: '• 负责版本排期与跨团队对齐，延期率下降 40%\n• 搭建项目文档库，信息同步效率提升' },
    ],
    projects: [
      { name: '研发效能平台建设', role: '项目负责人', dateRange: '2022.02 ~ 2022.10', description: '技术栈：Jira + 效能度量 + 自动化看板\n• 使用统一交付流程，跨团队对齐成本下降 35%\n• 通过自动化流水线与门禁，发布失败率下降 50%\n• 沉淀效能基线，支撑 20+ 团队', link: '' },
      { name: '大型项目集交付', role: 'PMO 负责人', dateRange: '2021.03 ~ 2021.12', description: '技术栈：组合管理 + 节奏治理 + 风险看板\n• 统筹 8 个项目并行，按期上线率 100%\n• 通过资源动态调度，关键路径缩短 20%', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 公司 2023 优秀 PMO\n• 年度协作之星' },
      { title: '📜 证书', content: '• PMP 认证\n• CSPO（Scrum 产品负责人）' },
    ],
  },
  { titleStyle: 'centerline' },
)

// ══════════════════════════════════════════════════════════════
// 25. 用户研究（UXR）
// ══════════════════════════════════════════════════════════════
const uxr = mk(
  { id: 'tpl_uxr', name: '用户研究（UXR）', industry: '用研 / Research', icon: '🔍', description: '定性定量研究、洞察驱动设计', category: '产品运营' },
  '#0d9488',
  {
    name: '不戒和尚', position: '用户研究员（UXR）', phone: '138-0000-8090', email: 'bujie.heshang@example.com', location: '北京市朝阳区',
    summary: '擅长定性与定量结合的用户研究，将洞察转化为产品决策，主导过核心功能的前置研究与体验度量，提升关键转化率。',
    education: [
      { school: '北京师范大学', degree: '硕士', major: '应用心理学（人因方向）', dateRange: '2017.09 ~ 2020.06', description: '• GPA 3.8/4.0\n• 校 UX 实验室助理\n• 用户体验大赛金奖' },
    ],
    strengths: [
      { title: '洞察转化', content: '主导核心功能前置研究，上线后关键转化率提升 14%' },
      { title: '体验度量', content: '搭建体验度量体系，问题定位效率提升 40%' },
      { title: '方法体系', content: '沉淀 12 套研究模板，新人上手周期缩短一半' },
    ],
    skills: [
      { name: '定性', content: '熟练掌握深度访谈 / 可用性测试 / 焦点小组，深入理解田野调查与情境访谈' },
      { name: '定量', content: '熟练掌握问卷设计与统计分析（SPSS / R），深入理解 A/B 与留存建模' },
      { name: '工具', content: '熟练掌握 Figma 走查、UserTesting、问卷星与热力图工具' },
      { name: '协作', content: '熟练掌握与产品 / 设计 / 研发协同，深入理解 Jobs-to-be-Done' },
      { name: '输出', content: '熟练撰写研究报告与 persona，善于向上汇报' },
    ],
    experience: [
      { company: '美团', position: '高级用户研究员', dateRange: '2020.07 ~ 至今', description: '• 负责核心业务用户研究，主导前置研究使关键转化率 +14%\n• 搭建体验度量体系（NPS / TASK SUCCESS），问题定位效率 +40%\n• 输出 30+ 份研究报告，直接驱动 5 项功能改版\n• 沉淀 12 套研究模板，团队复用率 80%' },
      { company: '某出行平台', position: '用户研究员', dateRange: '2019.07 ~ 2020.06', description: '• 负责司机端体验研究，完单率提升 8%\n• 建立用户分层画像，精准度提升' },
    ],
    projects: [
      { name: '新功能概念验证', role: '研究负责人', dateRange: '2023.02 ~ 2023.06', description: '技术栈：原型测试 + 联合分析 + 留存建模\n• 使用概念测试 + 定价联合分析，避免一次失败上线，节省 200 万+\n• 通过任务成功率指标验证，方案通过率 100%\n• 输出决策报告，被管理层采纳', link: '' },
      { name: '体验度量平台', role: '核心建设', dateRange: '2022.04 ~ 2022.10', description: '技术栈：埋点 + 问卷 + 看板\n• 使用统一体验指标，跨部门口径一致\n• 通过预警机制，体验问题发现提前 2 周', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 公司 2023 研究价值奖\n• 行业 UX 大会分享' },
      { title: '📜 证书', content: '• NN/g 用户研究认证\n• 可用性分析师（CUA）' },
    ],
  },
  { titleStyle: 'dots' },
)

// ══════════════════════════════════════════════════════════════
// 26. 商业分析（BA）
// ══════════════════════════════════════════════════════════════
const bizAnalyst = mk(
  { id: 'tpl_ba', name: '商业分析（BA）', industry: '商业分析 / BA', icon: '📈', description: '经营分析、建模、决策支持', category: '产品运营' },
  '#2563eb',
  {
    name: '祖千秋', position: '商业分析师', phone: '138-0000-9100', email: 'zu.qianqiu@example.com', location: '成都市高新区',
    summary: '擅长经营分析与商业建模，将业务问题转化为数据方案，输出可落地的增长策略与投资决策支持，驱动营收提升。',
    education: [
      { school: '上海财经大学', degree: '本科', major: '商业分析', dateRange: '2016.09 ~ 2020.06', description: '• GPA 3.7/4.0\n• 全国商业案例大赛一等奖\n• 校数据分析俱乐部负责人' },
    ],
    strengths: [
      { title: '营收提升', content: '输出 20+ 经营分析，推动策略落地，直接增收超 1500 万' },
      { title: '建模能力', content: '搭建定价与需求预测模型，预测误差降至 8% 以内' },
      { title: '决策支持', content: '建立经营看板，管理层决策周期缩短 40%' },
    ],
    skills: [
      { name: '分析', content: '熟练掌握指标体系与归因分析，深入理解单元经济（UE）与 LTV/CAC' },
      { name: '建模', content: '熟练掌握回归 / 时间序列 / 优化模型，深入理解 Python（Pandas / Scikit）' },
      { name: '数据', content: '熟练掌握 SQL 与 Hive，深入理解数据治理与口径管理' },
      { name: '可视化', content: '熟练掌握 Tableau / Power BI，深入理解经营故事线' },
      { name: '协作', content: '熟练对接业务 / 财务 / 战略，输出决策建议' },
    ],
    experience: [
      { company: '滴滴', position: '商业分析师', dateRange: '2020.07 ~ 至今', description: '• 负责区域经营分析，输出 20+ 专题，推动增收超 1500 万\n• 搭建定价与需求预测模型，预测误差降至 8% 以内\n• 建立经营看板，管理层决策周期缩短 40%\n• 主导补贴效率优化，ROI 提升 25%' },
      { company: '某零售集团', position: '分析专员', dateRange: '2019.07 ~ 2020.06', description: '• 负责门店效能分析，低效门店识别率提升\n• 搭建周报自动化，人工工时下降 50%' },
    ],
    projects: [
      { name: '动态定价系统', role: '分析负责人', dateRange: '2023.01 ~ 2023.07', description: '技术栈：需求弹性 + 优化模型 + A/B\n• 使用弹性定价，高峰期收益提升 12%\n• 通过 A/B 验证，用户负面影响可控\n• 沉淀定价框架，复用至 3 个城市', link: '' },
      { name: '经营预警平台', role: '核心建设', dateRange: '2022.03 ~ 2022.09', description: '技术栈：指标字典 + 预警规则 + 看板\n• 使用异常检测，经营风险提前 1 周预警\n• 跨部门口径统一，争议下降 60%', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 公司 2023 商业洞察奖\n• 案例大赛全国一等奖' },
      { title: '📜 证书', content: '• CDMP 数据管理认证\n• Tableau 官方认证' },
    ],
  },
  { titleStyle: 'leftbar' },
)

// ══════════════════════════════════════════════════════════════
// 27. 行政 / 总经理助理
// ══════════════════════════════════════════════════════════════
const admin = mk(
  { id: 'tpl_admin', name: '行政 / 总助', industry: '行政 / Admin', icon: '🗃️', description: '办公运营、会务、高管支持', category: '职能支持' },
  '#64748b',
  {
    name: '王元霸', position: '行政主管 / 总经理助理', phone: '138-0000-1110', email: 'wang.yuanba@example.com', location: '南京市建邺区',
    summary: '熟悉行政运营与高管事务支持，擅长会议组织、流程优化与跨部门协调，主导过办公室数字化与成本管控，效率与体验兼顾。',
    education: [
      { school: '南京大学', degree: '本科', major: '行政管理', dateRange: '2015.09 ~ 2019.06', description: '• GPA 3.6/4.0\n• 校学生会办公室主任\n• 公文写作竞赛一等奖' },
    ],
    strengths: [
      { title: '成本管控', content: '主导办公成本优化，年度行政费用下降 18%' },
      { title: '效率提升', content: '推行线上审批与资产管理，事务处理效率提升 40%' },
      { title: '高管支持', content: '支持 CEO 日程与差旅，重要会议零失误 200+ 场' },
    ],
    skills: [
      { name: '行政运营', content: '熟练掌握办公空间与资产、会务与差旅管理，深入理解 ISO 行政体系' },
      { name: '高管支持', content: '熟练掌握日程 / 行程 / 纪要管理，深入理解商务接待与保密意识' },
      { name: '流程', content: '熟练掌握流程梳理与 OA 审批，深入理解跨部门协调' },
      { name: '工具', content: '熟练使用 Word / PPT / Excel、飞书 / 钉钉与 Visio' },
      { name: '软技能', content: '公文写作熟练，具备较强沟通与抗压能力' },
    ],
    experience: [
      { company: '某科技公司', position: '总经理助理', dateRange: '2019.07 ~ 至今', description: '• 支持 CEO 日程与差旅，重要会议零失误 200+ 场\n• 主导办公成本优化，年度行政费用下降 18%\n• 推行线上审批与资产管理，事务处理效率提升 40%\n• 统筹公司级活动 30+ 场，满意度 95%+' },
      { company: '某集团', position: '行政专员', dateRange: '2018.07 ~ 2019.06', description: '• 负责前台与资产，资产盘亏率降至 1% 以内\n• 优化快递与采购流程，费用下降 12%' },
    ],
    projects: [
      { name: '办公室数字化', role: '项目负责人', dateRange: '2022.04 ~ 2022.10', description: '技术栈：OA 审批 + 资产系统 + 电子签章\n• 使用线上审批，流程平均耗时下降 50%\n• 通过资产全生命周期管理，盘亏率降至 0.5%\n• 沉淀行政 SOP，新人上手周期减半', link: '' },
      { name: '大型年会筹备', role: '总统筹', dateRange: '2021.11 ~ 2022.01', description: '技术栈：供应商管理 + 流程表 + 预算管控\n• 统筹 800 人年会，预算执行偏差 <3%\n• 通过分级预案，现场零事故', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 公司 2023 优秀员工\n• 行政技能大赛一等奖' },
      { title: '📜 证书', content: '• 高级秘书资格证\n• 普通话一级乙等' },
    ],
  },
  { titleStyle: 'pill' },
)

// ══════════════════════════════════════════════════════════════
// 28. 法务专员
// ══════════════════════════════════════════════════════════════
const legal = mk(
  { id: 'tpl_legal', name: '法务专员', industry: '法务 / Legal', icon: '⚖️', description: '合同、合规、风险防范', category: '职能支持' },
  '#1e3a8a',
  {
    name: '黄钟公', position: '法务专员 / 合规', phone: '138-0000-2120', email: 'huangzhong.gong@example.com', location: '北京市西城区',
    summary: '熟悉企业合同审核、合规与知识产权保护，主导过标准化合同体系与数据合规建设，在风险防范与业务效率间取得平衡。',
    education: [
      { school: '中国政法大学', degree: '本科', major: '法学', dateRange: '2014.09 ~ 2018.06', description: '• GPA 3.7/4.0\n• 模拟法庭冠军\n• 校法律援助中心成员' },
    ],
    strengths: [
      { title: '风险防范', content: '建立合同标准库，合同纠纷率下降 60%' },
      { title: '合规建设', content: '主导数据合规项目，通过监管检查零处罚' },
      { title: '效率平衡', content: '搭建合同分级审批，审核时效从 3 天缩短至 4 小时' },
    ],
    skills: [
      { name: '合同', content: '熟练掌握各类商务合同起草与审核，深入理解条款谈判与风险识别' },
      { name: '合规', content: '熟练掌握数据合规（PIPL）与行业监管，深入理解反垄断与广告法' },
      { name: '知识产权', content: '熟练掌握商标 / 著作权 / 专利布局，深入理解侵权应对' },
      { name: '纠纷', content: '熟悉诉讼 / 仲裁流程，具备外部律师管理经验' },
      { name: '工具', content: '熟练使用合同管理系统、法律数据库与 Office' },
    ],
    experience: [
      { company: '某互联网公司', position: '法务专员', dateRange: '2018.07 ~ 至今', description: '• 负责日均 30+ 合同审核，建立标准库后纠纷率下降 60%\n• 主导数据合规项目，通过监管检查零处罚\n• 搭建合同分级审批，审核时效从 3 天缩短至 4 小时\n• 处理侵权与投诉 100+ 起，维权成功率 85%' },
      { company: '某律所', position: '律师助理', dateRange: '2017.07 ~ 2018.06', description: '• 协助处理民商事案件，起草文书 200+ 份\n• 参与尽调项目，支持并购交易' },
    ],
    projects: [
      { name: '数据合规体系', role: '核心成员', dateRange: '2022.03 ~ 2022.10', description: '技术栈：PIPL 映射 + 隐私政策 + 流程管控\n• 使用数据资产盘点与合规映射，覆盖 100% 业务线\n• 通过 DPIA 评估，高风险项整改率 100%\n• 支撑产品合规上线，无监管处罚', link: '' },
      { name: '合同数字化', role: '项目负责人', dateRange: '2021.05 ~ 2021.11', description: '技术栈：CLM 系统 + 模板引擎 + 风险标签\n• 使用模板引擎，标准合同自助生成率 70%\n• 通过风险标签，重点条款审核聚焦，效率提升 3 倍', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 公司 2023 风控贡献奖\n• 优秀合规个人' },
      { title: '📜 证书', content: '• 法律职业资格证（A 证）\n• 企业合规师（高级）' },
    ],
  },
  { titleStyle: 'centerline' },
)

// ══════════════════════════════════════════════════════════════
// 29. 客户成功 / 客服
// ══════════════════════════════════════════════════════════════
const customerSuccess = mk(
  { id: 'tpl_csm', name: '客户成功 / 客服', industry: '客服 / CSM', icon: '💬', description: '客户维护、续费、满意度', category: '职能支持' },
  '#059669',
  {
    name: '游迅', position: '客户成功经理（CSM）', phone: '138-0000-3130', email: 'you.xun@example.com', location: '武汉市洪山区',
    summary: '擅长 B 端客户生命周期经营与续费增长，主导过客户健康度体系搭建，以主动服务降低流失、提升净收入留存。',
    education: [
      { school: '中南财经政法大学', degree: '本科', major: '工商管理', dateRange: '2016.09 ~ 2020.06', description: '• GPA 3.6/4.0\n• 校客服大赛冠军\n• 模拟商会最佳谈判' },
    ],
    strengths: [
      { title: '续费增长', content: '负责 80 家 KA，年续约率 92%，NRR 达 118%' },
      { title: '流失防控', content: '搭建健康度体系，流失预警准确率 85%，挽留成功 60%' },
      { title: '满意度', content: '推动服务标准化，CSAT 从 82% 提升至 94%' },
    ],
    skills: [
      { name: '客户经营', content: '熟练掌握客户生命周期管理与续费，深入理解 NRR / GRR 与健康度' },
      { name: '服务', content: '熟练掌握工单与服务流程，深入理解 SLA 与投诉处理' },
      { name: '增长', content: '熟练掌握增购与转介绍，深入理解客户分层运营' },
      { name: '工具', content: '熟练使用 CRM（Salesforce / 纷享销客）、工单系统与数据看板' },
      { name: '协作', content: '熟练对接产品 / 销售，具备培训与宣讲能力' },
    ],
    experience: [
      { company: '某 SaaS 公司', position: '客户成功经理', dateRange: '2020.07 ~ 至今', description: '• 负责 80 家 KA，年续约率 92%，NRR 达 118%\n• 搭建健康度体系，流失预警准确率 85%，挽留成功 60%\n• 推动服务标准化，CSAT 从 82% 提升至 94%\n• 主导增购打法，老客户增购贡献营收占比 35%' },
      { company: '某电商', position: '客服主管', dateRange: '2019.07 ~ 2020.06', description: '• 负责团队 15 人，首次响应时效提升 40%\n• 优化话术库，一次解决率提升至 88%' },
    ],
    projects: [
      { name: '客户健康度体系', role: '项目负责人', dateRange: '2022.04 ~ 2022.10', description: '技术栈：行为数据 + 评分模型 + 主动触达\n• 使用多维健康分，高风险客户提前 30 天预警\n• 通过主动服务，挽留成功 60%，减少流失 300 万+\n• 模型复用于全员 CSM', link: '' },
      { name: '新手激活计划', role: '核心运营', dateRange: '2021.03 ~ 2021.09', description: '技术栈： onboarding 旅程 + 里程碑 + 自动化\n• 使用分阶段激活，新客 30 天活跃率提升 22%\n• 通过成功案例库，客户自助解决率提升', link: '' },
    ],
    custom: [
      { title: '🏆 荣誉奖项', content: '• 公司 2023 客户成功之星\n• 续费王' },
      { title: '🌐 其他', content: '• 英语 CET-6，可服务海外客户' },
    ],
  },
  { titleStyle: 'pill' },
)

// ══════════════════════════════════════════════════════════════
// 全栈开发工程师（Vue 前端 + Node/NestJS/PostgreSQL 服务端 + Flutter 跨端 + AI 工程）
// ══════════════════════════════════════════════════════════════
const fullstack = mk(
  { id: 'tpl_fullstack', name: '全栈开发工程师', industry: '全栈 / Full-stack', icon: '🧩', description: 'Vue + Node/NestJS/PostgreSQL + Flutter 跨端 + AI 工程', category: '互联网技术' },
  '#0F766E',
  {
    name: '【你的姓名】', position: '全栈开发工程师', phone: '【联系电话】', email: '【邮箱】', location: '【所在城市】',
    summary: 'X 年经验的全栈开发工程师，前端（Vue 3 / TypeScript / Vite）与服务端（Node.js / NestJS / PostgreSQL）双线能力兼备，并持续实践 AI 应用工程（LLM / Structured Output / RAG / Agent）。',
    education: [
      { school: '【毕业院校】', degree: '【学历】', major: '【专业】', dateRange: '【入学年月】~【毕业年月】', description: '【主修课程 / 研究方向 / 荣誉奖项 / 校园项目】' },
    ],
    strengths: [
      { title: '综合工程能力', content: '拥有 X 年前端开发经验，技术栈覆盖 Vue 3 / TypeScript / Vite 前端生态，以及 Node.js / NestJS / PostgreSQL 服务端能力，具备从需求分析、架构设计到前后端协同开发与部署的完整工程能力。同时具备 Flutter、小程序跨端开发经验，并持续实践 AI 应用工程技术（LLM API、Structured Output、Tool Calling、RAG、MCP、Agent）。相比单纯页面开发，更擅长解决复杂交互、业务抽象、组件设计、工程化以及前后端协同问题。' },
      { title: '复杂业务工程能力', content: '拥有 ERP / WMS 高复杂度业务开发经验，能处理大量业务状态、数据联动与复杂交互，不止于普通 CRUD 页面' },
      { title: '全栈协同能力', content: '以前端为核心，同时具备 Node.js / NestJS / PostgreSQL 服务端能力，以及 Flutter、小程序跨端开发经验，可独立完成前后端协同开发' },
      { title: '前端工程化能力', content: '具备组件抽象、Hooks 设计、性能优化、异常监控与大型后台架构实践经验' },
      { title: 'AI Native 开发意识', content: '已将 AI Coding 深度融入日常研发流程，并正在从传统软件研发向 LLM / Agent 应用工程方向扩展' },
    ],
    skills: [
      { name: '前端工程', content: 'Vue 3 + TypeScript + Vite + Element Plus + Pinia + Vue Router；熟悉 Composition API、复杂中后台 / ERP / WMS 系统；具备复杂表格、动态表单、可编辑表格、拖拽、动态路由、多页签等高交互场景开发经验；熟悉前端性能优化、异常监控、权限控制与请求封装' },
      { name: '服务端开发', content: 'Node.js / TypeScript 服务端开发；熟悉 NestJS 模块化架构与 RESTful API 设计；熟练 PostgreSQL、TypeORM 等数据库技术；具备 JWT / Refresh Token 鉴权体系开发经验；了解 Redis 缓存及常见后端缓存策略；可独立完成中小型应用的前后端开发与部署' },
      { name: '跨端与移动', content: 'Flutter / Dart 基础开发；具备 Android / iOS 跨端应用经验；熟悉 Riverpod、本地存储、本地通知等常用 Flutter 技术；具备微信小程序开发经验' },
      { name: 'AI 工程能力', content: '长期使用 AI Coding 辅助需求拆解、技术方案设计、代码生成、Review、重构与 Debug；了解 LLM API 调用与 AI 应用开发模式；正在重点实践 Prompt Engineering、Structured Output、Function / Tool Calling、RAG、Embedding + 向量数据库、Agent Workflow、MCP、Agent Memory、AI 应用可观测性' },
      { name: '工程化与质量', content: '具备业务组件、Composable Hooks、工具库抽象与二次封装能力；熟悉前端性能优化、异常监控、工程化建设；具备 CI/CD 与部署经验；重视 TypeScript 类型设计与代码可维护性' },
    ],
    experience: [
      { company: '【公司名称】科技有限公司', position: '全栈开发工程师', dateRange: '20XX.XX ~ 2026.XX', description: '• 负责公司 ERP / WMS 企业级管理系统的前端研发，业务覆盖仓储、库存、入库、出库、装箱、商品管理等模块\n• 针对大量复杂业务联动，将页面逻辑拆分为业务 Hooks、领域方法及通用组件，降低页面复杂度并提升可维护性\n• 二次封装 Element Plus Table，建设统一高级表格能力：动态列配置、可编辑单元格、行内编辑、表单校验、列拖拽、密度切换、异步数据源；并隔离编辑状态与业务数据，减少大型可编辑表格的无效响应式更新\n• 沉淀企业级组件体系（PlusTable、EditableTable、DataSelect、ApiTreeSelect、UploadImporter、useTabPage 等）与 Composable Hooks，通过配置化与业务抽象提升复杂后台开发效率\n• 设计动态路由及多页签体系：动态路由注册、跨页面数据传递、TagsView 状态同步、动态组件加载与 HMR 路由恢复，解决大型后台多页签状态管理问题\n• 设计并实现统一前端异常监控模块，采集 JS Runtime / Promise / Vue / Resource / HTTP 异常，实现采样、聚合、去重、批量上报与告警，降低无效告警\n• 将 AI Coding 引入日常研发流程，用于需求拆解、方案设计、类型设计、业务逻辑实现、Bug 定位、代码 Review、重构与文档生成' },
    ],
    projects: [
      { name: 'ERP / WMS 企业管理系统', role: '核心前端研发', dateRange: '', description: '技术栈：Vue 3 / TypeScript / Vite / Element Plus\n• 负责仓储、库存、入库、出库、装箱等核心业务模块开发\n• 针对复杂装箱业务设计单件装 / 混装数据模型及联动逻辑，处理规格、数量、体积、重量等多字段实时计算与数据转换\n• 针对大型表格编辑场景优化响应式更新策略，减少输入过程中的无效数据更新与组件重渲染\n• 建设统一错误监控与告警机制，提升线上问题发现与定位效率', link: '' },
      { name: '企业级前端组件体系', role: '组件 / 基础设施负责人', dateRange: '', description: '技术栈：Vue 3 / TypeScript / Element Plus\n• PlusTable 提供列配置、编辑、分页、拖拽、动态高度等高级表格能力\n• EditableTable 提供 Excel 式单元格编辑、行级校验、批量校验及编辑生命周期\n• UploadImporter 提供文件拖拽上传、进度、失败重试、并发锁与状态恢复\n• Dialog / QuickDialog 统一管理复杂弹窗生命周期；useTabPage 提供动态注册、跨页面通信与多页签生命周期管理', link: '' },
      { name: 'XXX 小程序', role: '参与 / 独立开发', dateRange: '', description: '技术栈：XXX\n• 负责页面搭建、组件封装、状态管理、接口联调及业务功能实现\n• 针对移动端场景优化页面交互体验，完成小程序端适配与发布流程\n• 【建议根据真实项目补充项目名称、用户场景、核心功能与实际成果】', link: '' },
      { name: 'Flutter 跨端应用', role: '独立开发（含服务端）', dateRange: '', description: '技术栈：Flutter / Dart / Riverpod / NestJS / PostgreSQL\n• 使用 Flutter / Dart 覆盖移动端 UI、状态管理（Riverpod）、本地存储、接口通信\n• 服务端采用 NestJS + PostgreSQL，实现用户与业务数据管理、JWT 鉴权、Refresh Token 等基础能力\n• 通过该项目建立从 Web 前端向移动端与全栈应用扩展的工程能力', link: '' },
      { name: 'AI Agent 智能助手【开发中】', role: '独立设计 / 开发中', dateRange: '', description: '技术方向：LLM / Agent / RAG / Tool Calling / MCP / NestJS / Vue\n• 面向真实业务场景设计 AI Agent，目标是让 Agent 根据目标自主调用工具、获取信息、分析上下文并完成任务（而非单纯聊天）\n• 技术方向：LLM 多轮对话、Structured Output、Function / Tool Calling、Agent Workflow、RAG 知识库、Embedding + 向量数据库、MCP 工具接入、Agent Memory、流式响应\n• 规划能力：Agent Execution Trace、Token / Cost Tracking、Prompt 版本管理、错误处理、前后端完整工程化部署\n• 【开发中】当前未完成的能力请明确标注，面试时勿描述成已上线项目', link: '' },
    ],
    custom: [
      { title: '🎯 求职方向', content: '• 主要方向：全栈开发工程师 / AI 全栈开发工程师 / Agent Engineer\n• 兼容方向：高级前端开发工程师 / 前端工程化开发 / 全栈开发工程师' },
    ],
  },
  { titleStyle: 'underline' },
)

// 所有模板变量声明完成后统一定义，避免前向引用（used before declaration）
export const INDUSTY_TEMPLATES: BuiltInTemplate[] = [
  defaultResume,
  fullstack,
  backend,
  frontend,
  agent,
  procurement,
  sales,
  business,
  ui,
  design,
  freshGrad,
  intern,
  pm,
  dataAnalyst,
  qa,
  algorithm,
  devops,
  gameDev,
  embedded,
  operations,
  marketing,
  projectMgr,
  uxr,
  bizAnalyst,
  finance,
  hr,
  admin,
  legal,
  customerSuccess,
  director,
  teacher,
]
