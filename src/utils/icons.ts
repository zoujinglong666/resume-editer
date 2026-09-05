import * as LucideIcons from 'lucide-vue-next'
import { addCollection } from '@iconify/vue'

// lucide 运行时导出的非图标名称，需排除
const EXCLUDE = new Set(['Icon', 'createLucideIcon', 'default', 'icons'])

export interface IconFamily {
  id: string
  label: string
  prefixes?: string[] // iconify 前缀；lucide 为空
}

export const ICON_FAMILIES: IconFamily[] = [
  { id: 'lucide', label: 'Lucide' },
  { id: 'material', label: 'Material', prefixes: ['mdi'] },
  { id: 'tabler', label: 'Tabler', prefixes: ['tabler'] },
  { id: 'fa', label: 'FontAwesome', prefixes: ['fa6-solid', 'fa6-brands'] },
]

// 存储值约定：lucide 名为 "Phone"，iconify 为 "prefix:name"（如 "mdi:home"）
export interface IconEntry {
  value: string
  family: string
  label: string
}

// 图标数据集按需懒加载：四套 iconify 完整 JSON 合计 ~6MB，
// 仅在用户首次打开图标选择器时动态拉取并注册，避免拖慢主包/编辑器首屏。
type IconifySet = { icons: Record<string, unknown> }
let _loadPromise: Promise<Record<string, IconifySet>> | null = null

function loadIconifySets(): Promise<Record<string, IconifySet>> {
  if (_loadPromise) return _loadPromise
  _loadPromise = Promise.all([
    import('@iconify-json/mdi/icons.json'),
    import('@iconify-json/tabler/icons.json'),
    import('@iconify-json/fa6-solid/icons.json'),
    import('@iconify-json/fa6-brands/icons.json'),
  ]).then(([mdi, tabler, fa6Solid, fa6Brands]) => {
    const sets: Record<string, IconifySet> = {
      mdi: mdi as IconifySet,
      tabler: tabler as IconifySet,
      'fa6-solid': fa6Solid as IconifySet,
      'fa6-brands': fa6Brands as IconifySet,
    }
    // 注册到 iconify 运行时，供 BaseIcon 离线渲染
    for (const set of Object.values(sets)) addCollection(set as never)
    return sets
  })
  return _loadPromise
}

const LUCIDE_NAMES: string[] = Object.keys(LucideIcons)
  .filter((k) => /^[A-Z][A-Za-z0-9]*$/.test(k) && !EXCLUDE.has(k))
  .sort()

let _cache: Record<string, IconEntry[]> | null = null
let _ready = false

function buildAll(sets: Record<string, IconifySet>): Record<string, IconEntry[]> {
  if (_cache) return _cache
  const map: Record<string, IconEntry[]> = {
    lucide: LUCIDE_NAMES.map((n) => ({ value: n, family: 'lucide', label: n })),
  }
  for (const fam of ICON_FAMILIES) {
    if (!fam.prefixes) continue
    const entries: IconEntry[] = []
    for (const p of fam.prefixes) {
      const set = sets[p]
      if (!set) continue
      for (const n of Object.keys(set.icons).sort()) {
        entries.push({ value: `${p}:${n}`, family: fam.id, label: n })
      }
    }
    map[fam.id] = entries
  }
  _cache = map
  return map
}

/** 是否已加载并构建好图标数据（用于 UI 显示 loading） */
export function isIconsReady(): boolean {
  return _ready
}

/** 异步确保图标数据集就绪；重复调用复用同一 Promise。 */
export async function ensureIconsLoaded(): Promise<void> {
  if (_ready) return
  const sets = await loadIconifySets()
  buildAll(sets)
  _ready = true
}

/** 某家族下的全部图标（需先 await ensureIconsLoaded） */
export function getIconsByFamily(family: string): IconEntry[] {
  if (!_cache) return []
  return _cache[family] || []
}

/** 在指定家族内搜索（按图标名模糊匹配） */
export function searchIcons(family: string, query: string): IconEntry[] {
  const list = getIconsByFamily(family)
  const q = query.trim().toLowerCase()
  if (!q) return list
  return list.filter((i) => i.label.toLowerCase().includes(q))
}

/** 全部图标总数（用于展示） */
export function totalIconCount(): number {
  if (!_cache) return 0
  return Object.values(_cache).reduce((sum, arr) => sum + arr.length, 0)
}

/** 兼容旧调用：按 lucide 名称解析组件（现已统一由 BaseIcon 渲染） */
export function getLucideIcon(name?: string | null): unknown {
  if (!name || name.includes(':')) return null
  const comp = (LucideIcons as Record<string, unknown>)[name]
  return comp && (typeof comp === 'object' || typeof comp === 'function') && !EXCLUDE.has(name)
    ? comp
    : null
}
