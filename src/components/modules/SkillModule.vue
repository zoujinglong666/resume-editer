<template>
  <div>
    <!-- Mode: List (类别：关键词) -->
    <template v-if="isListMode">
      <ItemContextMenu
        v-for="item in module.items"
        :key="item.id"
        :items="menuItemsFor(item.id)"
      >
        <div class="skill-list-item" :class="{ 'skill-list-item--rich': hasRichContent(item.content) }" :data-field-nav-item="item.id" @keydown="handleFieldNav">
        <span
          class="skill-list-category"
          contenteditable="true"
          data-nav-enter
          :data-placeholder="'技术类别'"
          @blur="updateField(item.id, 'name', $event)"
          @paste="onPaste"
        >{{ item.name }}</span>
        <DescWithToolbar
          v-if="hasRichContent(item.content)"
          :model-value="item.content || ''"
          placeholder="每行一条技能要点，或用工具栏切换列表"
          ai-label="专业技能描述"
          :ai-context="buildItemContext(item)"
          @blur="updateField(item.id, 'content', $event)"
          @ai-apply="(t: string) => applyAiContent(item.id, 'content', t)"
        />
        <template v-else>
          <span class="skill-list-sep">：</span>
          <span
            class="skill-list-keywords"
            contenteditable="true"
            :data-placeholder="'关键词1、关键词2、关键词3'"
            v-sync-html="item.content"
            @blur="updateRichField(item.id, 'content', $event)"
            @paste="onPaste"
          ></span>
        </template>
      </div>
    </ItemContextMenu>
    </template>

    <!-- Mode: Bars (progress bars) -->
    <template v-else>
      <ItemContextMenu
        v-for="item in module.items"
        :key="item.id"
        :items="menuItemsFor(item.id)"
      >
        <div class="skill-bar-container" :data-field-nav-item="item.id" @keydown="handleFieldNav">
        <span
          class="skill-bar-label font-medium text-[var(--text-primary)]"
          contenteditable="true"
          data-nav-enter
          :data-placeholder="'技能名称'"
          @blur="updateField(item.id, 'name', $event)"
          @paste="onPaste"
        >{{ item.name }}</span>
        <div>
          <div class="skill-bar-track">
            <div
              class="skill-bar-fill"
              :style="{ width: skillWidth(item.level) }"
            ></div>
          </div>
          <div class="text-right mt-1">
            <span
              class="text-xs text-[var(--text-muted)]"
              contenteditable="true"
              :data-placeholder="'熟练度'"
              @blur="updateField(item.id, 'level', $event)"
              @paste="onPaste"
            >{{ item.level }}</span>
          </div>
        </div>
      </div>
      </ItemContextMenu>
    </template>

    <!-- Empty state -->
    <div v-if="module.items.length === 0" class="text-sm text-[var(--text-muted)] py-3 text-center">
      点击 "+ 添加技能" 开始填写
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useResumeStore } from '../../stores/resume'
import type { ResumeModule, ModuleItem } from '../../types'
import ItemContextMenu, { type ContextMenuItem } from '../ItemContextMenu.vue'
import DescWithToolbar from './DescWithToolbar.vue'
import { handlePaste } from '../../utils/smartPaste'
import { handleFieldNav } from '../../utils/fieldNav'

const props = defineProps<{ module: ResumeModule }>()
const store = useResumeStore()

const isListMode = computed(() => props.module.displayMode === 'list')

// ---- Item Context Menu ---
function menuItemsFor(itemId: string): ContextMenuItem[] {
  const idx = props.module.items.findIndex(i => i.id === itemId)
  const isFirst = idx <= 0
  const isLast = idx >= props.module.items.length - 1

  const items: ContextMenuItem[] = []

  items.push({
    label: '复制技能',
    icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    shortcut: 'Ctrl+D',
    action: () => store.duplicateItem(props.module.id, itemId)
  })

  items.push({
    label: '删除技能',
    icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
    danger: true,
    action: () => store.removeItem(props.module.id, itemId)
  })

  items.push({ label: '', divider: true })

  if (!isFirst) {
    items.push({
      label: '上移技能',
      icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><polyline points="5 12 12 5 19 12"/></svg>',
      action: () => store.moveItem(props.module.id, itemId, 'up')
    })
  }
  if (!isLast) {
    items.push({
      label: '下移技能',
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
function hasRichContent(content?: string): boolean {
  return /<(?:ul|ol)\b/i.test(content || '')
}

function normalizeHtml(html: string): string {
  if (!html || html === '<br>' || html === '<div><br></div>' || html === '<p><br></p>') return ''
  return html
}

function updateField(itemId: string, field: string, e: FocusEvent) {
  const target = e.target as HTMLElement
  const value = field === 'content' ? normalizeHtml(target.innerHTML) : target.innerText
  store.updateItem(props.module.id, itemId, field, value)
}

function updateRichField(itemId: string, field: string, e: FocusEvent) {
  let html = (e.target as HTMLElement).innerHTML
  if (html === '<br>' || html === '<div><br></div>' || html === '<p><br></p>') html = ''
  store.updateItem(props.module.id, itemId, field, html)
}

function buildItemContext(item: ModuleItem): string {
  const parts: string[] = []
  if (item.name) parts.push(`技能类别：${item.name}`)
  if (item.content) parts.push(`已有内容：${item.content.replace(/<[^>]+>/g, ' ')}`)
  return parts.join('\n')
}

function applyAiContent(itemId: string, field: string, text: string) {
  store.updateItem(props.module.id, itemId, field, normalizeHtml(text))
}

function onPaste(e: ClipboardEvent) {
  handlePaste(e)
}

function skillWidth(level: string | boolean | undefined): string {
  const map: Record<string, string> = {
    '入门': '20%',
    '了解': '30%',
    '熟悉': '50%',
    '掌握': '65%',
    '熟练': '75%',
    '精通': '88%',
    '专家': '96%'
  }
  return map[String(level)] || '50%'
}
</script>

<style scoped>
/* ═══════════════════════════════════════════
   间距栅格系统 — 使用 style.css 中的 --editor-* tokens
   ═══════════════════════════════════════════ */

.skill-list-item {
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
.skill-list-item:hover {
  background: var(--surface-hover, rgba(0, 0, 0, 0.02));
}
.skill-list-item:last-child {
  margin-bottom: 0;
}

/* 分组列表样式：分组标题独占一行 + 下方要点列表 */
.skill-list-item--rich {
  display: block;
  margin-bottom: 10px;
  padding-bottom: 0;
}
.skill-list-item--rich:last-child {
  margin-bottom: 0;
}
.skill-list-item--rich .skill-list-category {
  display: block;
  font-size: var(--font-size-base);
  font-weight: 700;
  color: var(--text-primary);
  margin-bottom: 2px;
  padding: 0;
}
.skill-list-item--rich .desc-toolbar-wrap {
  width: 100%;
}
.skill-list-item--rich :deep(.item-desc) {
  margin-top: 2px;
}

.skill-list-category {
  font-weight: 600;
  color: var(--text-primary);
  flex-shrink: 0;
  outline: none;
  border-radius: 3px;
  padding: 1px 3px;
  margin: -1px -3px;
  transition: all 0.2s ease;
}

.skill-list-category:focus {
  background: rgba(15, 126, 108, 0.1);
  box-shadow: 0 0 0 2px rgba(15, 126, 108, 0.2);
}

.skill-list-category:empty::before {
  content: attr(data-placeholder);
  color: var(--text-placeholder, #94a3b8);
  pointer-events: none;
}

.skill-list-sep {
  color: var(--resume-text-meta);
  flex-shrink: 0;
}

.skill-list-keywords {
  color: var(--resume-text-body);
  white-space: pre-wrap;
  outline: none;
  border-radius: var(--editor-field-br);
  padding: var(--editor-field-py) var(--editor-field-px);
  margin: calc(-1 * var(--editor-field-py)) calc(-1 * var(--editor-field-px));
  transition: all 0.2s ease;
}

.skill-list-keywords:focus {
  background: rgba(15, 126, 108, 0.1);
  box-shadow: 0 0 0 2px rgba(15, 126, 108, 0.2);
}

.skill-list-keywords:empty::before {
  content: attr(data-placeholder);
  color: var(--text-placeholder, #94a3b8);
  pointer-events: none;
}
</style>
