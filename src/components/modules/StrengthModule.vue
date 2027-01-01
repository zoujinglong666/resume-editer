<template>
  <div>
    <!-- Strength List -->
    <ItemContextMenu
      v-for="item in module.items"
      :key="item.id"
      :items="menuItemsFor(item.id)"
    >
      <div class="strength-item" :data-field-nav-item="item.id" @keydown="handleFieldNav">
      <span
        class="strength-label"
        contenteditable="true"
        data-nav-enter
        :data-placeholder="'能力标签'"
        @blur="updateField(item.id, 'title', $event)"
        @paste="onPaste"
      >{{ item.title }}</span>
      <span class="strength-sep">：</span>
      <DescWithToolbar
        :model-value="item.content || ''"
        placeholder="量化事实或证据"
        ai-label="个人优势描述"
        :ai-context="buildItemContext(item)"
        @blur="updateField(item.id, 'content', $event)"
        @ai-apply="(t: string) => applyAiContent(item.id, 'content', t)"
      />
    </div>

    <!-- Empty state -->
    <div v-if="module.items.length === 0" class="text-sm text-[var(--text-muted)] py-3 text-center">
      点击 "+ 添加优势" 开始填写
    </div>
  </ItemContextMenu>
  </div>
</template>

<script setup lang="ts">
import { useResumeStore } from '../../stores/resume'
import type { ResumeModule, ModuleItem } from '../../types'
import ItemContextMenu, { type ContextMenuItem } from '../ItemContextMenu.vue'
import { handlePaste } from '../../utils/smartPaste'
import { handleFieldNav } from '../../utils/fieldNav'
import DescWithToolbar from './DescWithToolbar.vue'

const props = defineProps<{ module: ResumeModule }>()
const store = useResumeStore()

// ---- Item Context Menu ---
function menuItemsFor(itemId: string): ContextMenuItem[] {
  const idx = props.module.items.findIndex(i => i.id === itemId)
  const isFirst = idx <= 0
  const isLast = idx >= props.module.items.length - 1

  const items: ContextMenuItem[] = []

  items.push({
    label: '复制优势',
    icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    shortcut: 'Ctrl+D',
    action: () => store.duplicateItem(props.module.id, itemId)
  })

  items.push({
    label: '删除优势',
    icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
    danger: true,
    action: () => store.removeItem(props.module.id, itemId)
  })

  items.push({ label: '', divider: true })

  if (!isFirst) {
    items.push({
      label: '上移优势',
      icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><polyline points="5 12 12 5 19 12"/></svg>',
      action: () => store.moveItem(props.module.id, itemId, 'up')
    })
  }
  if (!isLast) {
    items.push({
      label: '下移优势',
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
function updateField(itemId: string, field: string, e: FocusEvent) {
  const value = (e.target as HTMLElement).innerText
  store.updateItem(props.module.id, itemId, field, value)
}

function buildItemContext(item: ModuleItem): string {
  const parts: string[] = []
  if (item.title) parts.push(`优势标签：${item.title}`)
  if (item.content) parts.push(`已有描述：${item.content}`)
  return parts.join('\n')
}

function applyAiContent(itemId: string, field: string, text: string) {
  store.updateItem(props.module.id, itemId, field, text.trim())
}

function onPaste(e: ClipboardEvent) {
  handlePaste(e)
}


</script>

<style scoped>
/* ═══════════════════════════════════════════
   间距栅格系统 — 使用 style.css 中的 --editor-* tokens
   ═══════════════════════════════════════════ */

.strength-item {
  margin-bottom: var(--editor-list-item-mb);
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0;
  padding: var(--editor-list-item-py) var(--editor-list-item-px);
  border-radius: var(--editor-list-item-br);
  transition: all 0.2s ease;
  border: 1px solid transparent;
  font-size: var(--font-size-sm);
  line-height: var(--line-height-relaxed);
  color: var(--text-secondary);
}
.strength-item:hover {
  background: var(--surface-hover, rgba(0, 0, 0, 0.02));
}
.strength-item:last-child {
  margin-bottom: 0;
}

.strength-label {
  font-weight: 600;
  color: var(--text-primary);
  flex-shrink: 0;
  outline: none;
  border-radius: 3px;
  padding: 1px 3px;
  margin: -1px -3px;
  transition: all 0.2s ease;
}

.strength-label:focus {
  background: rgba(15, 126, 108, 0.1);
  box-shadow: 0 0 0 2px rgba(15, 126, 108, 0.2);
}

.strength-label:empty::before {
  content: attr(data-placeholder);
  color: var(--text-placeholder, #94a3b8);
  pointer-events: none;
}

.strength-sep {
  color: var(--text-primary);
  flex-shrink: 0;
}

.strength-fact {
  color: var(--text-secondary);
  outline: none;
  border-radius: 3px;
  padding: 1px 3px;
  margin: -1px -3px;
  transition: all 0.2s ease;
}

.strength-fact:focus {
  background: rgba(15, 126, 108, 0.1);
  box-shadow: 0 0 0 2px rgba(15, 126, 108, 0.2);
}

.strength-fact:empty::before {
  content: attr(data-placeholder);
  color: var(--text-placeholder, #94a3b8);
  pointer-events: none;
}
</style>
