import * as LucideIcons from 'lucide-vue-next'
import { addCollection } from '@iconify/vue'
import mdi from '@iconify-json/mdi/icons.json'
import tabler from '@iconify-json/tabler/icons.json'
import fa6Solid from '@iconify-json/fa6-solid/icons.json'
import fa6Brands from '@iconify-json/fa6-brands/icons.json'

// 注册 iconify 离线图标集合（无需联网）
addCollection(mdi as never)
addCollection(tabler as never)
addCollection(fa6Solid as never)
addCollection(fa6Brands as never)

// lucide 运行时导出的非图标名称，需排除
const EXCLUDE = new Set(['Icon', 'createLucideIcon', 'default', 'icons'])

// 图标家族：lucide 一套 + iconify 多套风格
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

const ICONIFY_SETS: Record<string, { icons: Record<string, unknown> }> = {
  mdi,
  tabler,
  'fa6-solid': fa6Solid,
  'fa6-brands': fa6Brands,
}

const LUCIDE_NAMES: string[] = Object.keys(LucideIcons)
  .filter((k) => /^[A-Z][A-Za-z0-9]*$/.test(k) && !EXCLUDE.has(k))
  .sort()

let _cache: Record<string, IconEntry[]> | null = null

function buildAll(): Record<string, IconEntry[]> {
  if (_cache) return _cache
  const map: Record<string, IconEntry[]> = {
    lucide: LUCIDE_NAMES.map((n) => ({ value: n, family: 'lucide', label: n })),
  }
  for (const fam of ICON_FAMILIES) {
    if (!fam.prefixes) continue
    const entries: IconEntry[] = []
    for (const p of fam.prefixes) {
      const set = ICONIFY_SETS[p]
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

// 某家族下的全部图标
export function getIconsByFamily(family: string): IconEntry[] {
  return buildAll()[family] || []
}

// 在指定家族内搜索（按图标名模糊匹配）
export function searchIcons(family: string, query: string): IconEntry[] {
  const q = query.trim().toLowerCase()
  const list = getIconsByFamily(family)
  if (!q) return list
  return list.filter((i) => i.label.toLowerCase().includes(q))
}

// 全部图标总数（用于展示）
export function totalIconCount(): number {
  const all = buildAll()
  return Object.values(all).reduce((sum, arr) => sum + arr.length, 0)
}

// 兼容旧调用：按 lucide 名称解析组件（现已统一由 BaseIcon 渲染）
export function getLucideIcon(name?: string | null): unknown {
  if (!name || name.includes(':')) return null
  const comp = (LucideIcons as Record<string, unknown>)[name]
  return comp && (typeof comp === 'object' || typeof comp === 'function') && !EXCLUDE.has(name)
    ? comp
    : null
}
