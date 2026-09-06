/**
 * 跨字段键盘导航（Tab / Shift+Tab / Enter）
 *
 * 设计要点：
 * 1. 采用「条目级事件委托」，模块只需在条目包裹元素上加
 *    data-field-nav-item 与 @keydown="handleFieldNav"，无需逐字段绑定。
 * 2. 定位依赖 el.closest(...) 与条目在 DOM 中的相对位置，
 *    而不是 document.querySelector 取全局首个匹配 —— 后者在多条目时会跳错行。
 * 3. Enter 只在标了 data-nav-enter 的短字段上生效，
 *    避免影响描述类多行富文本的换行行为。
 */

const ITEM_SELECTOR = '[data-field-nav-item]'
const FIELD_SELECTOR = '[contenteditable="true"]'

function allItems(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(ITEM_SELECTOR))
}

function fieldsOf(item: HTMLElement): HTMLElement[] {
  return Array.from(item.querySelectorAll<HTMLElement>(FIELD_SELECTOR))
}

/** 聚焦并把光标放到末尾（不选中内容，避免误覆盖） */
function focusEnd(el: HTMLElement): void {
  el.focus()
  const range = document.createRange()
  range.selectNodeContents(el)
  range.collapse(false)
  const sel = window.getSelection()
  sel?.removeAllRanges()
  sel?.addRange(range)
}

function firstFieldOfNextItem(item: HTMLElement): HTMLElement | null {
  const items = allItems()
  const i = items.indexOf(item)
  if (i === -1 || i + 1 >= items.length) return null
  return items[i + 1].querySelector<HTMLElement>(FIELD_SELECTOR)
}

function lastFieldOfPrevItem(item: HTMLElement): HTMLElement | null {
  const items = allItems()
  const i = items.indexOf(item)
  if (i <= 0) return null
  const fields = fieldsOf(items[i - 1])
  return fields[fields.length - 1] ?? null
}

export function handleFieldNav(e: KeyboardEvent): void {
  const el = e.target as HTMLElement | null
  if (!el || !el.isContentEditable) return

  const isTab = e.key === 'Tab'
  const isEnter = e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey
  if (!isTab && !isEnter) return

  const item = el.closest<HTMLElement>(ITEM_SELECTOR)
  if (!item) return

  const fields = fieldsOf(item)
  const idx = fields.indexOf(el)
  if (idx === -1) return

  // Enter：仅对标记为 data-nav-enter 的短字段生效，多行字段保留原生换行
  if (isEnter) {
    if (!el.hasAttribute('data-nav-enter')) return
    e.preventDefault()
    const next = fields[idx + 1] ?? firstFieldOfNextItem(item)
    if (next) focusEnd(next)
    return
  }

  // Tab / Shift+Tab：在条目内前后移动，跨条目时跳到相邻条目
  const dir = e.shiftKey ? -1 : 1
  const next = fields[idx + dir] ?? (dir === 1 ? firstFieldOfNextItem(item) : lastFieldOfPrevItem(item))
  e.preventDefault()
  if (next) focusEnd(next)
}
