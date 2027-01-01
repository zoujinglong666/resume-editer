<template>
  <div>
    <ItemContextMenu v-for="item in module.items" :key="item.id" :items="menuItemsFor(item.id)">
        <div class="module-item" :data-field-nav-item="item.id" @keydown="handleFieldNav">
      <div class="item-header" style="display:flex; justify-content:space-between; align-items:baseline; gap:8px;">
        <div class="exp-heading-left" style="display:flex; align-items:baseline; gap:8px; flex-wrap:wrap; min-width:0;">
        <span
          class="item-title"
          contenteditable="true"
          :data-placeholder="titlePlaceholder(item)"
          @blur="updateField(item.id, titleKey(item), $event)"
          @paste="onPaste"
        >{{ getTitle(item) }}</span>
        <span
          class="item-subtitle exp-position-inline"
          contenteditable="true"
          :data-placeholder="subPlaceholder(item)"
          @blur="updateField(item.id, subKey(item), $event)"
          @paste="onPaste"
        >{{ getSub(item) }}</span>
        </div>
        <Tip text="点击编辑日期">
          <PopoverRoot>
            <PopoverTrigger as-child>
              <span class="item-date item-date-clickable">{{ item.dateRange || '点击设置时间' }}</span>
            </PopoverTrigger>
            <PopoverPortal>
            <PopoverContent class="date-picker-popup" align="end" :side-offset="6">
              <div class="date-picker-header">
                <span>选择时间范围</span>
                <PopoverClose class="date-picker-close" aria-label="关闭">×</PopoverClose>
              </div>
              <div class="date-picker-body">
                <div class="date-picker-field">
                  <label>开始时间</label>
                  <input
                    type="month"
                    class="date-picker-input"
                    :value="getStartMonth(item.dateRange)"
                    @change="onStartDateChange(item.id, ($event.target as HTMLInputElement).value)"
                  />
                </div>
                <span class="date-picker-sep">~</span>
                <div class="date-picker-field">
                  <label>
                    <span>结束时间</span>
                    <label class="date-picker-present">
                      <Switch
                        :model-value="isPresent(item.dateRange)"
                        @update:model-value="(v: boolean) => onPresentToggle(item.id, v)"
                      />
                      <span>至今</span>
                    </label>
                  </label>
                  <input
                    v-if="!isPresent(item.dateRange)"
                    type="month"
                    class="date-picker-input"
                    :value="getEndMonth(item.dateRange)"
                    @change="onEndDateChange(item.id, ($event.target as HTMLInputElement).value)"
                  />
                  <div v-else class="date-picker-present-label">至今</div>
                </div>
              </div>
            </PopoverContent>
          </PopoverPortal>
        </PopoverRoot>
        </Tip>
      </div>

      <DescWithToolbar
        :model-value="item.description || ''"
        placeholder="负责的工作内容和成果..."
        ai-label="工作经历描述"
        :ai-context="buildItemContext(item)"
        @blur="updateField(item.id, 'description', $event)"
        @ai-apply="(t: string) => applyAiContent(item.id, 'description', t)"
      />
    </div>
  </ItemContextMenu>
  </div>
</template>

<script setup lang="ts">
import { useResumeStore } from '../../stores/resume'
import type { ResumeModule, ModuleItem } from '../../types'
import ItemContextMenu, { type ContextMenuItem } from '../ItemContextMenu.vue'
import { PopoverRoot, PopoverTrigger, PopoverPortal, PopoverContent, PopoverClose } from 'reka-ui'
import Switch from '../ui/Switch.vue'
import Tip from '../ui/Tip.vue'
import DescWithToolbar from './DescWithToolbar.vue'
import { handlePaste } from '../../utils/smartPaste'
import { handleFieldNav } from '../../utils/fieldNav'

const props = defineProps<{ module: ResumeModule }>()
const store = useResumeStore()

// ---- Field fallbacks ----
// ExperienceModule 同时兼容「工作经历」(company/position) 与「专业经历」(name/role) 字段，
// 通过判断条目上实际存在的字段来读写，从而用同一套布局渲染两种模块。
function hasField(item: ModuleItem, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(item, key)
}
function titleKey(item: ModuleItem): string {
  return hasField(item, 'company') ? 'company' : 'name'
}
function subKey(item: ModuleItem): string {
  return hasField(item, 'position') ? 'position' : 'role'
}
function getTitle(item: ModuleItem): string {
  return (item.company as string) ?? (item.name as string) ?? ''
}
function getSub(item: ModuleItem): string {
  return (item.position as string) ?? (item.role as string) ?? ''
}
function titlePlaceholder(item: ModuleItem): string {
  return hasField(item, 'company') ? '公司名称' : '项目名称'
}
function subPlaceholder(item: ModuleItem): string {
  return hasField(item, 'position') ? '职位名称' : '担任角色'
}

// ---- Item Context Menu ----
function menuItemsFor(itemId: string): ContextMenuItem[] {
  const idx = props.module.items.findIndex(i => i.id === itemId)
  const isFirst = idx <= 0
  const isLast = idx >= props.module.items.length - 1

  const items: ContextMenuItem[] = []

  items.push({
    label: '复制条目',
    icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    shortcut: 'Ctrl+D',
    action: () => store.duplicateItem(props.module.id, itemId)
  })

  items.push({
    label: '删除条目',
    icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
    danger: true,
    action: () => store.removeItem(props.module.id, itemId)
  })

  items.push({ label: '', divider: true })

  if (!isFirst) {
    items.push({
      label: '上移条目',
      icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><polyline points="5 12 12 5 19 12"/></svg>',
      action: () => store.moveItem(props.module.id, itemId, 'up')
    })
  }
  if (!isLast) {
    items.push({
      label: '下移条目',
      icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><polyline points="19 12 12 19 5 12"/></svg>',
      action: () => store.moveItem(props.module.id, itemId, 'down')
    })
  }

  items.push({ label: '', divider: true })

  items.push({
    label: '清空内容',
    icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>',
    action: () => {
      const item = props.module.items.find(i => i.id === itemId)
      if (item) {
        Object.keys(item).forEach(key => {
          if (key !== 'id') (item as any)[key] = ''
        })
      }
    }
  })

  return items
}

// ---- Field Update ----
const RICH_FIELDS = ['description', 'summary', 'content']

function normalizeHtml(html: string): string {
  if (!html || html === '<br>' || html === '<div><br></div>' || html === '<p><br></p>') return ''
  return html
}

function updateField(itemId: string, field: string, e: FocusEvent) {
  const target = e.target as HTMLElement
  const isRich = RICH_FIELDS.includes(field)
  const raw = isRich ? target.innerHTML : target.innerText
  const value = isRich ? normalizeHtml(raw) : raw
  store.updateItem(props.module.id, itemId, field, value)
}

// 为 AI 生成构造该条目的上下文（公司/职位/时间/已有描述）
function buildItemContext(item: ModuleItem): string {
  const parts: string[] = []
  const title = getTitle(item)
  const sub = getSub(item)
  if (title) parts.push(`公司/项目：${title}`)
  if (sub) parts.push(`职位/角色：${sub}`)
  if (item.dateRange) parts.push(`时间：${item.dateRange}`)
  if (item.description) parts.push(`已有内容：${item.description.replace(/<[^>]+>/g, ' ')}`)
  return parts.join('\n')
}

// AI 生成结果写回
function applyAiContent(itemId: string, field: string, text: string) {
  store.updateItem(props.module.id, itemId, field, normalizeHtml(text))
}

function onPaste(e: ClipboardEvent) {
  handlePaste(e)
}

// ---- Date Picker (Reka Popover) ----
// 存储格式为 yyyy.MM（如 2018.09）；<input type="month"> 仅接受 yyyy-MM
function toInputMonth(s: string): string {
  const m = s.trim().match(/^(\d{4})[.\-](\d{1,2})$/)
  if (!m) return ''
  return `${m[1]}-${m[2].padStart(2, '0')}`
}
function fromInputMonth(s: string): string {
  const m = s.match(/^(\d{4})-(\d{1,2})$/)
  if (!m) return s
  return `${m[1]}.${m[2].padStart(2, '0')}`
}
function rawStart(dateRange?: string): string {
  if (!dateRange) return ''
  return dateRange.split(' ~ ')[0] || ''
}
function rawEnd(dateRange?: string): string {
  if (!dateRange) return ''
  const end = dateRange.split(' ~ ')[1]
  return !end || end === '至今' ? '' : end
}
function getStartMonth(dateRange?: string): string {
  return toInputMonth(rawStart(dateRange))
}
function getEndMonth(dateRange?: string): string {
  return toInputMonth(rawEnd(dateRange))
}
function isPresent(dateRange?: string): boolean {
  if (!dateRange) return true
  return dateRange.includes('至今') || !dateRange.includes(' ~ ')
}
function onStartDateChange(itemId: string, value: string) {
  const item = props.module.items.find(i => i.id === itemId)
  if (!item) return
  const end = isPresent(item.dateRange) ? '至今' : (rawEnd(item.dateRange) || '')
  store.updateItem(props.module.id, itemId, 'dateRange', `${fromInputMonth(value)} ~ ${end}`)
}
function onEndDateChange(itemId: string, value: string) {
  const item = props.module.items.find(i => i.id === itemId)
  if (!item) return
  const start = rawStart(item.dateRange) || ''
  store.updateItem(props.module.id, itemId, 'dateRange', `${start} ~ ${fromInputMonth(value)}`)
}
function onPresentToggle(itemId: string, checked: boolean) {
  const item = props.module.items.find(i => i.id === itemId)
  if (!item) return
  const start = rawStart(item.dateRange) || ''
  store.updateItem(props.module.id, itemId, 'dateRange', checked ? `${start} ~ 至今` : `${start} ~ `)
}
</script>
