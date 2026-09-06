/**
 * 统一富文本安全边界 —— sanitizeRichHtml()
 *
 * 背景：项目里 AI 输出、JSON 导入、剪贴板、持久化恢复的内容最终都会以
 * v-html / v-sync-html / innerHTML 的形式写入 DOM。只要其中任何一路
 * 携带 <img onerror>、<svg onload> 或 javascript: 链接，就能执行脚本、
 * 读取同源 localStorage（其中包含明文保存的 AI API Key）。
 *
 * 策略：严格白名单 + DOM 解析重建（不用正则，正则无法可靠处理畸形/嵌套标签）。
 *   - 未在白名单的标签：去掉标签本身、保留文本内容（unwrap）
 *   - 危险标签（script/style/iframe/...）：连同文本内容整棵移除，避免泄漏
 *   - 所有属性默认丢弃；仅 <a> 允许 href/target/rel，且 href 必须协议安全
 *
 * 注意：本函数是「渲染出口」的边界（sink），任何来源的 HTML 在写入 DOM 前
 * 都必须经过它。对纯文本字段不要调用，以免破坏 "Map<String, Object>" 这类内容。
 */

const ELEMENT_NODE = 1
const TEXT_NODE = 3
const COMMENT_NODE = 8

/** 允许保留的标签（白名单） */
const ALLOWED_TAGS = new Set([
  // 块级
  'P', 'BR', 'DIV', 'SPAN', 'SECTION', 'ARTICLE', 'HR',
  'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
  'BLOCKQUOTE', 'PRE', 'CODE',
  // 行内语义
  'STRONG', 'B', 'EM', 'I', 'U', 'S', 'DEL', 'INS',
  'SUB', 'SUP', 'MARK', 'SMALL', 'Q', 'CITE', 'ABBR',
  // 列表
  'UL', 'OL', 'LI', 'DL', 'DT', 'DD',
  // 表格（富文本/粘贴内容兼容）
  'TABLE', 'THEAD', 'TBODY', 'TFOOT', 'TR', 'TD', 'TH',
  // 链接（属性另有校验）
  'A',
])

/**
 * 整棵子树移除（含文本）：这些标签即便剥掉属性，
 * 其文本内容（CSS / JS / 模板）泄漏出来也有风险。
 */
const REMOVE_SUBTREE = new Set([
  'SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'APPLET',
  'TEMPLATE', 'NOSCRIPT', 'SVG', 'MATH',
  'LINK', 'META', 'BASE', 'TITLE', 'HEAD',
  'FRAME', 'FRAMESET',
])

/** 每个标签允许保留的属性；未列出的标签一律丢弃所有属性 */
const ALLOWED_ATTRS: Record<string, Set<string>> = {
  A: new Set(['href', 'target', 'rel']),
}

const SAFE_TARGETS = new Set(['_blank', '_self', '_parent', '_top'])

/**
 * 判断 URL 是否安全。
 * 先剔除控制字符与空白 —— 浏览器解析 URL 时会忽略它们，
 * 否则 "java\nscript:alert(1)" 这类写法可以绕过前缀检查。
 */
function isSafeUrl(rawUrl: string): boolean {
  const url = rawUrl.replace(/[\u0000-\u0020\u007F-\u009F]/g, '').toLowerCase()
  if (!url) return false
  // 协议相对地址（//evil.com）视为外部地址，不允许
  if (url.startsWith('//')) return false
  if (url.startsWith('#') || url.startsWith('/')) return true
  if (/^(https?:|mailto:|tel:)/.test(url)) return true
  // 相对路径（不含 :)，视为安全
  return !url.includes(':')
}

function cleanAttributes(el: Element, tag: string): void {
  const allowed = ALLOWED_ATTRS[tag]
  for (const attr of Array.from(el.attributes)) {
    if (!allowed || !allowed.has(attr.name.toLowerCase())) {
      el.removeAttribute(attr.name)
    }
  }

  if (tag === 'A') {
    const href = el.getAttribute('href')
    if (!href || !isSafeUrl(href)) {
      el.removeAttribute('href')
    } else {
      el.setAttribute('rel', 'noopener noreferrer')
      const target = (el.getAttribute('target') || '').toLowerCase()
      if (target && !SAFE_TARGETS.has(target)) el.removeAttribute('target')
    }
  }
}

function cleanChildren(parent: Element): void {
  for (const child of Array.from(parent.childNodes)) {
    if (child.nodeType === TEXT_NODE) continue

    if (child.nodeType === COMMENT_NODE || child.nodeType !== ELEMENT_NODE) {
      child.parentNode?.removeChild(child)
      continue
    }

    const el = child as Element
    const tag = el.tagName.toUpperCase()

    // 危险标签：连同内容整棵移除
    if (REMOVE_SUBTREE.has(tag)) {
      child.parentNode?.removeChild(child)
      continue
    }

    // 非白名单标签：清洗子内容后展开（保留文本，丢弃标签与属性）
    if (!ALLOWED_TAGS.has(tag)) {
      cleanChildren(el)
      const parentNode = child.parentNode
      if (parentNode) {
        while (el.firstChild) parentNode.insertBefore(el.firstChild, child)
        parentNode.removeChild(child)
      }
      continue
    }

    cleanAttributes(el, tag)
    cleanChildren(el)
  }
}

const ROOT_ID = '__sanitize_root__'

/**
 * 清洗富文本 HTML，返回可安全写入 innerHTML / v-html 的字符串。
 * 纯文本（不含 '<'）原样返回，避免破坏 "Map<String, Object>" 之类内容。
 */
export function sanitizeRichHtml(input: unknown): string {
  if (input == null) return ''
  const raw = typeof input === 'string' ? input : String(input)
  if (!raw) return ''
  if (!raw.includes('<')) return raw

  // DOMParser 不会执行脚本，也不会加载外部资源，适合做离线解析
  const doc = new DOMParser().parseFromString(
    `<!DOCTYPE html><html><body><div id="${ROOT_ID}">${raw}</div></body></html>`,
    'text/html'
  )
  const root = doc.getElementById(ROOT_ID)
  if (!root) return ''

  cleanChildren(root)
  return root.innerHTML
}

/**
 * 判断字符串是否含有需要清洗的 HTML（用于避免对大段纯文本做无谓解析）。
 */
export function looksLikeHtml(input: unknown): boolean {
  return typeof input === 'string' && input.includes('<') && /<[a-z!/]/i.test(input)
}

/**
 * 危险构造检测：决定是否需要在「入库前」清洗。
 *
 * 说明：渲染出口（v-sync-html / v-html）已经做了强制清洗，XSS 一定被拦住；
 * 入库前的清洗属于纵深防御，因此这里采用「命中才洗」的保守策略——
 * 避免把 "C++ <template>"、 "Map<String, Object>" 这类合法纯文本洗坏。
 */
// 只保留「高置信度」危险特征：含 template/noscript 等低频标签会把
// "C++ <template>"、"<noscript>" 这类合法技术关键词误判成威胁并洗坏，
// 而这些标签在渲染出口的白名单里本就已被移除，入库检测无需保留。
const THREAT_RE =
  /<\s*\/?\s*(script|iframe|object|embed|svg|math|style|link|meta|base|form|img|video|audio|source|frame|frameset|applet|input|button|textarea|select|canvas)\b|\son[a-z]+\s*=|\s(style|src|href|formaction|action|background|poster|srcdoc|xlink:href)\s*=|(javascript|vbscript|livescript)\s*:|data\s*:\s*[^,]*;?\s*base64/i

export function isThreatHtml(input: unknown): boolean {
  return typeof input === 'string' && input.includes('<') && THREAT_RE.test(input)
}

/** 已知承载富文本、会经 v-sync-html / v-html 渲染的字段 */
const RICH_TEXT_FIELDS = new Set(['description', 'content', 'summary', 'html', 'detail'])

/**
 * 递归清洗对象树中的富文本字段（就地修改）。
 * 用于 JSON 导入 / 持久化恢复等「入库前」路径的纵深防御。
 */
export function sanitizeRichTextFields(node: unknown, depth = 0): void {
  if (!node || typeof node !== 'object' || depth > 12) return

  if (Array.isArray(node)) {
    for (const child of node) sanitizeRichTextFields(child, depth + 1)
    return
  }

  const obj = node as Record<string, unknown>
  for (const key of Object.keys(obj)) {
    const value = obj[key]
    if (typeof value === 'string') {
      if (RICH_TEXT_FIELDS.has(key) && isThreatHtml(value)) {
        obj[key] = sanitizeRichHtml(value)
      }
    } else if (value && typeof value === 'object') {
      sanitizeRichTextFields(value, depth + 1)
    }
  }
}
