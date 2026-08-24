<template>
  <div class="app-editor no-print">
    <!-- Inline Toolbar -->
    <div class="inline-toolbar">
      <Button class="inline-toolbar-btn mobile-only-close" tip="收起，返回画布" @click="store.requestCloseRightPanel = true">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
        <span>返回</span>
      </Button>
      <Button class="inline-toolbar-btn" :disabled="!store.canUndo" tip="撤销 (Ctrl+Z)" @click="store.undo()">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 00-9-9 9 9 0 00-6 2.3L3 13"/></svg>
        <span>撤销</span>
      </Button>
      <Button class="inline-toolbar-btn" :disabled="!store.canRedo" tip="重做 (Ctrl+Y)" @click="store.redo()">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 7v6h-6"/><path d="M3 17a9 9 0 019-9 9 9 0 016 2.3L21 13"/></svg>
        <span>重做</span>
      </Button>
    </div>

    <!-- Module List -->
    <div class="panel-section">
      <div class="panel-section-title">模块列表 <span style="font-weight:400; color: var(--text-muted); text-transform: none; letter-spacing: 0; font-size: var(--font-size-xs);">（拖拽排序）</span></div>
      <draggable
        :list="moduleList"
        item-key="id"
        handle=".mod-drag-handle"
        animation="200"
        ghost-class="sortable-ghost"
        class="flex flex-col"
        style="gap: var(--space-0_5);"
        @end="onModulesReordered"
      >
        <template #item="{ element: mod }">
          <div
            class="flex items-center transition-all text-sm cursor-pointer rounded group/mod"
            style="gap: var(--tight-gap); padding: var(--list-item-padding-y) var(--list-item-padding-x);"
            :style="store.selectedModuleId === mod.id
              ? 'background: var(--primary-50); color: var(--primary-600);'
              : ''"
            @mouseenter="store.selectedModuleId !== mod.id && (($event.target as HTMLElement).style.background = 'var(--border-light)')"
            @mouseleave="store.selectedModuleId !== mod.id && (($event.target as HTMLElement).style.background = '')"
            @click="store.selectModule(mod.id)"
          >
            <Tip text="拖拽排序">
              <span class="mod-drag-handle cursor-move shrink-0" style="opacity: 0.45;">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="5" r="2"/><circle cx="15" cy="5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="19" r="2"/><circle cx="15" cy="19" r="2"/></svg>
              </span>
            </Tip>
            <span
              class="eye-toggle shrink-0"
              :class="{ hidden: !mod.visible }"
              @click.stop="store.toggleModuleVisibility(mod.id)"
            >
            <svg v-if="mod.visible" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
          </span>
          <span class="text-sm flex-1 truncate">{{ mod.title }}</span>
          <!-- Completion badge -->
          <span
            v-if="store.completionByModule[mod.id]"
            class="module-completion-badge"
            :class="getBadgeClass(mod.id)"
          >
            {{ store.completionByModule[mod.id].filled }}/{{ store.completionByModule[mod.id].total }}
          </span>
          <span v-else class="text-xs text-[var(--text-muted)]">#{{ mod.order + 1 }}</span>
          </div>
        </template>
      </draggable>
    </div>

    <!-- Selected Module Detail -->
    <div v-if="store.selectedModule" class="panel-section flex-1">
      <div class="panel-section-title">编辑: {{ store.selectedModule.title }}</div>

      <!-- Module Title Edit -->
      <label class="block" style="margin-bottom: var(--card-gap);">
        <span class="editor-label">模块标题</span>
        <input
          type="text"
          :value="store.selectedModule.title"
          @input="store.updateModule(store.selectedModule!.id, { title: ($event.target as HTMLInputElement).value })"
          class="editor-input"
        />
      </label>

      <!-- Personal Field Management (only for personal module) -->
      <div v-if="store.selectedModule.type === 'personal'" class="personal-field-manager">
        <div class="editor-label" style="margin-bottom: var(--space-2); display: flex; align-items: center; justify-content: space-between;">
          <span>字段管理 <span style="font-weight:400; color: var(--text-muted); text-transform: none; letter-spacing: 0;">（拖拽排序、显隐、图标）</span></span>
        </div>

        <!-- 常用字段：一键添加 -->
        <div v-if="availablePresets.length" class="pf-presets">
          <div class="pf-group-title">常用字段（点击添加）</div>
          <div class="pf-preset-chips">
            <button
              v-for="p in availablePresets"
              :key="p.key"
              type="button"
              class="pf-preset-chip"
              @click="store.addPresetField(p.key)"
            >
              <BaseIcon v-if="p.icon" :name="p.icon" :size="12" :stroke-width="2" />
              <span>{{ p.label }}</span>
            </button>
          </div>
        </div>

        <!-- 分组字段列表 -->
        <div v-for="grp in fieldGroups" :key="grp.key" class="pf-group">
          <div class="pf-group-title">{{ grp.title }}</div>
          <draggable
            :list="grp.fields"
            item-key="id"
            handle=".pf-drag-handle"
            animation="200"
            ghost-class="sortable-ghost"
            class="flex flex-col"
            style="gap: var(--space-1_5);"
            @end="onGroupReordered(grp.fields)"
          >
            <template #item="{ element: field }">
              <div class="pf-row" :class="{ 'pf-hidden': !field.visible }">
                <Tip text="拖拽排序">
                  <span class="pf-drag-handle cursor-move">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="5" r="2"/><circle cx="15" cy="5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="19" r="2"/><circle cx="15" cy="19" r="2"/></svg>
                  </span>
                </Tip>
                <!-- Visibility toggle -->
                <Button
                  class="pf-eye-btn"
                  :tip="field.visible ? '隐藏字段' : '显示字段'"
                  @click="store.togglePersonalFieldVisibility(field.id)"
                >
                  <svg v-if="field.visible" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  <svg v-else width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                </Button>
                <!-- Label -->
                <input
                  type="text"
                  :value="field.label"
                  @input="store.updatePersonalFieldLabel(field.id, ($event.target as HTMLInputElement).value)"
                  class="pf-label-input"
                  :readonly="field.key === 'name'"
                />
                <!-- 类型徽章 -->
                <span v-if="field.type === 'select'" class="pf-type-badge" :tip="'下拉选项'">下拉</span>
                <span v-else-if="field.type === 'date'" class="pf-type-badge" :tip="'日期选择'">日期</span>
                <!-- Icon picker -->
                <Button
                  class="pf-icon-btn"
                  :tip="'选择图标'"
                  @click="openIconPicker(field.id)"
                >
                  <BaseIcon v-if="field.icon" :name="field.icon" :size="14" :stroke-width="2" />
                  <span v-else class="pf-icon-placeholder">图标</span>
                </Button>
                <!-- Delete (only for non-builtin) -->
                <Button
                  v-if="!field.isBuiltin"
                  class="pf-delete-btn"
                  tip="删除字段"
                  @click="store.removePersonalField(field.id)"
                >×</Button>
                <Tip v-else text="内置字段"><span class="pf-builtin-badge">内置</span></Tip>
              </div>
            </template>
          </draggable>
        </div>

        <IconPicker
          :open="iconPickerOpen"
          :current="currentFieldIcon"
          @update:open="iconPickerOpen = $event"
          @select="onIconPicked"
        />

        <!-- Add custom field -->
        <div class="pf-add-row">
          <input
            v-model="newFieldLabel"
            type="text"
            placeholder="新字段名称，如：微信"
            class="editor-input flex-1"
            @keydown.enter="onAddPersonalField"
          />
          <Button
            class="pf-add-btn"
            :disabled="!newFieldLabel.trim()"
            @click="onAddPersonalField"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            添加
          </Button>
        </div>
      </div>

      <!-- Items Editor -->
      <draggable
        v-if="store.selectedModule.items.length > 0"
        :list="store.selectedModule.items"
        item-key="id"
        handle=".item-drag-handle"
        animation="200"
        ghost-class="sortable-ghost"
        class="flex flex-col"
        style="gap: var(--card-gap);"
      >
        <template #item="{ element: item, index: idx }">
          <ItemContextMenu :items="menuItemsFor(item.id)">
          <div
            class="editor-card relative group/item"
            :data-item-id="item.id"
            :data-module-id="store.selectedModule!.id"
            @focusin="store.selectItem(item.id)"
          >
            <CollapsibleRoot :open="!isCollapsed(item.id)" class="item-collapse-root">
            <div class="flex items-center justify-between">
              <div class="flex items-center" style="gap: var(--tight-gap);">
                <CollapsibleTrigger as-child>
                  <Button
                    class="item-collapse-btn"
                    type="button"
                    @click="toggleCollapse(item.id)"
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" :style="isCollapsed(item.id) ? 'transform: rotate(-90deg);' : ''"><polyline points="6 9 12 15 18 9"/></svg>
                  </Button>
                </CollapsibleTrigger>
                <Tip text="拖拽排序">
                  <span class="item-drag-handle cursor-move opacity-0 group-hover/item:opacity-100 transition-opacity">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="5" r="2"/><circle cx="15" cy="5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="19" r="2"/><circle cx="15" cy="19" r="2"/></svg>
                  </span>
                </Tip>
                <span class="entry-number">{{ idx + 1 }}</span>
                <span class="text-xs font-semibold" style="color: var(--primary-600);">条目</span>
              </div>
              <Button
                class="ui-btn ui-btn--danger ui-btn--sm opacity-0 group-hover/item:opacity-100"
                @click="store.removeItem(store.selectedModule!.id, item.id)"
              >删除</Button>
            </div>
            <CollapsibleContent class="item-collapse-content">
              <template v-for="(val, key) in item" :key="String(key)">
                <label
                  v-if="String(key) !== 'id' && String(key) !== 'personalFields' && typeof val === 'string'"
                  class="block"
                  :class="{ 'field-required': isRequired(store.selectedModule!.type, String(key)) }"
                >
                  <span class="editor-label">{{ getFieldLabel(store.selectedModule!.type, String(key)) }}</span>

                  <!-- Date Range Picker -->
                  <div v-if="String(key) === 'dateRange'" class="flex items-center" style="gap: var(--tight-gap);">
                    <input
                      type="month"
                      class="editor-input flex-1"
                      :value="dateRangeStart(val)"
                      @change="updateDateRange(String(item.id), 'start', ($event.target as HTMLInputElement).value)"
                    />
                    <span class="text-xs text-[var(--text-muted)]">~</span>
                    <template v-if="dateRangeIsPresent(val)">
                      <label class="flex items-center gap-1 text-xs cursor-pointer select-none">
                        <input
                          type="checkbox"
                          :checked="true"
                          @change="toggleDatePresent(String(item.id), ($event.target as HTMLInputElement).checked)"
                        />
                        至今
                      </label>
                    </template>
                    <input
                      v-else
                      type="month"
                      class="editor-input flex-1"
                      :value="dateRangeEnd(val)"
                      @change="updateDateRange(String(item.id), 'end', ($event.target as HTMLInputElement).value)"
                    />
                  </div>

                  <!-- Rich Text Editor -->
                  <RichTextEditor
                    v-else-if="isLongField(String(key))"
                    :model-value="val"
                    :placeholder="getFieldPlaceholder(store.selectedModule!.type, String(key))"
                    @update:model-value="store.updateItem(store.selectedModule!.id, String(item.id), String(key), $event)"
                  />

                  <!-- Validated Text Input -->
                  <input
                    v-else
                    type="text"
                    :value="val"
                    @input="updateAndValidate(String(item.id), String(key), ($event.target as HTMLInputElement).value)"
                    @blur="validate(String(item.id), String(key), val)"
                    class="editor-input"
                    :class="{
                      'field-input-error': isRequired(store.selectedModule!.type, String(key)) && !val.trim()
                        || validationErrors[errorKey(String(item.id), String(key))]
                    }"
                    :placeholder="getFieldPlaceholder(store.selectedModule!.type, String(key))"
                  />

                  <!-- Validation Error Message -->
                  <span
                    v-if="validationErrors[errorKey(String(item.id), String(key))]"
                    class="text-xs text-[var(--color-error)] mt-0.5"
                  >{{ validationErrors[errorKey(String(item.id), String(key))] }}</span>
                </label>
              </template>
            </CollapsibleContent>
          </CollapsibleRoot>
          </div>
          </ItemContextMenu>
        </template>
      </draggable>

      <!-- Add Item Button -->
      <Button
        class="editor-add-item-btn"
        @click="onAddItem"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        添加{{ getModuleTypeName(store.selectedModule.type) }}条目
      </Button>
    </div>

    <!-- No selection -->
    <div v-else class="panel-section flex-1 flex items-center justify-center" style="color: var(--text-muted);">
      <div class="text-center">
        <div style="font-size: var(--font-size-4xl); margin-bottom: var(--tight-gap); opacity: 0.4;">👆</div>
        <div class="text-sm font-medium">选择一个模块进行编辑</div>
        <div class="text-xs" style="margin-top: var(--space-1); opacity: 0.6;">或在画布中直接点击模块</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import Button from './ui/Button.vue'
import Tip from './ui/Tip.vue'
import { ref, computed } from 'vue'
import draggable from 'vuedraggable'
import { useResumeStore } from '../stores/resume'
import type { ModuleType, PersonalFieldGroup, PersonalFieldConfig } from '../types'
import ItemContextMenu, { type ContextMenuItem } from './ItemContextMenu.vue'
import RichTextEditor from './RichTextEditor.vue'
import {
  CollapsibleRoot,
  CollapsibleTrigger,
  CollapsibleContent,
} from 'reka-ui'
import IconPicker from './IconPicker.vue'
import BaseIcon from './BaseIcon.vue'

const store = useResumeStore()

// ---- 图标选择器 ----
const iconPickerOpen = ref(false)
const iconPickerFieldId = ref<string | null>(null)

function openIconPicker(fieldId: string) {
  iconPickerFieldId.value = fieldId
  iconPickerOpen.value = true
}

const currentFieldIcon = computed(() => {
  if (!iconPickerFieldId.value || !store.selectedModule) return undefined
  const f = store.getPersonalFields(store.selectedModule).find((x) => x.id === iconPickerFieldId.value)
  return f?.icon || undefined
})

function onIconPicked(name: string) {
  if (iconPickerFieldId.value) store.updatePersonalFieldIcon(iconPickerFieldId.value, name)
}

// ---- Item Collapse ----
const collapsedItems = ref<Set<string>>(new Set())
function isCollapsed(id: string) {
  return collapsedItems.value.has(id)
}
function toggleCollapse(id: string) {
  const next = new Set(collapsedItems.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  collapsedItems.value = next
}

// ---- Module List Drag Reorder ----
const moduleList = computed({
  get: () => store.modules,
  set: () => {} // drag mutation handled by draggable list mode; sync in @end
})

function onModulesReordered() {
  store.reorderModules(moduleList.value)
}

// ---- Personal Field Management ----
const newFieldLabel = ref('')

const availablePresets = computed(() => store.getAvailablePresets())

const fieldGroups = computed(() => {
  const all = store.getPersonalFields(store.selectedModule)
  const groups: { key: PersonalFieldGroup; title: string; fields: PersonalFieldConfig[] }[] = [
    { key: 'basic', title: '基础信息', fields: [] },
    { key: 'contact', title: '联系信息', fields: [] },
    { key: 'extra', title: '其他信息', fields: [] },
  ]
  for (const g of groups) g.fields = all.filter(f => (f.group || 'extra') === g.key)
  return groups
})

function onAddPersonalField() {
  if (!newFieldLabel.value.trim()) return
  store.addPersonalField(newFieldLabel.value.trim())
  newFieldLabel.value = ''
}

// 分组内拖拽排序后，仅重写该组字段的 order
function onGroupReordered(fields: PersonalFieldConfig[]) {
  store.reorderPersonalFields(fields)
}

// ---- Item Context Menu (Reka UI) ----

// ---- Validation ----
const validationErrors = ref<Record<string, string>>({})

const errorKey = (itemId: string, field: string) => `${itemId}__${field}`

function validate(itemId: string, key: string, value: string): boolean {
  const k = errorKey(itemId, key)
  let msg = ''
  const v = value.trim()
  if (key === 'phone' && v) {
    if (!/^1[3-9]\d{9}$/.test(v.replace(/\s|-/g, ''))) msg = '手机号格式不正确'
  }
  if (key === 'email' && v) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) msg = '邮箱格式不正确'
  }
  if (key === 'link' && v) {
    if (!/^https?:\/\/.+/.test(v)) msg = '链接应以 http:// 或 https:// 开头'
  }
  if (msg) validationErrors.value[k] = msg
  else delete validationErrors.value[k]
  return !msg
}

function updateAndValidate(itemId: string, key: string, value: string) {
  store.updateItem(store.selectedModule!.id, itemId, key, value)
  validate(itemId, key, value)
}

// ---- Date Range Helpers ----
function dateRangeStart(dateRange?: string): string {
  if (!dateRange) return ''
  return dateRange.split(' ~ ')[0] || ''
}
function dateRangeEnd(dateRange?: string): string {
  if (!dateRange) return ''
  const parts = dateRange.split(' ~ ')
  if (!parts[1] || parts[1] === '至今') return ''
  return parts[1]
}
function dateRangeIsPresent(dateRange?: string): boolean {
  if (!dateRange) return true
  return dateRange.includes('至今') || !dateRange.includes(' ~ ')
}
function updateDateRange(itemId: string, part: 'start' | 'end', value: string) {
  const item = store.selectedModule!.items.find(i => i.id === itemId)
  if (!item) return
  const parts = item.dateRange ? item.dateRange.split(' ~ ') : ['', '至今']
  if (part === 'start') {
    store.updateItem(store.selectedModule!.id, itemId, 'dateRange', value + ' ~ ' + (parts[1] || '至今'))
  } else {
    store.updateItem(store.selectedModule!.id, itemId, 'dateRange', (parts[0] || '') + ' ~ ' + value)
  }
}
function toggleDatePresent(itemId: string, present: boolean) {
  const item = store.selectedModule!.items.find(i => i.id === itemId)
  if (!item) return
  const start = dateRangeStart(item.dateRange)
  if (present) {
    store.updateItem(store.selectedModule!.id, itemId, 'dateRange', (start || '') + ' ~ 至今')
  } else {
    store.updateItem(store.selectedModule!.id, itemId, 'dateRange', (start || '') + ' ~ ')
  }
}

function menuItemsFor(itemId: string): ContextMenuItem[] {
  const mod = store.selectedModule
  if (!mod) return []

  const idx = mod.items.findIndex(i => i.id === itemId)
  const isFirst = idx <= 0
  const isLast = idx >= mod.items.length - 1

  const items: ContextMenuItem[] = []

  items.push({
    label: '复制条目',
    icon: '📋',
    shortcut: 'Ctrl+D',
    action: () => store.duplicateItem(mod.id, itemId)
  })

  items.push({
    label: '删除条目',
    icon: '🗑️',
    danger: true,
    action: () => store.removeItem(mod.id, itemId)
  })

  items.push({ label: '', divider: true })

  if (!isFirst) {
    items.push({
      label: '上移条目',
      icon: '⬆️',
      action: () => store.moveItem(mod.id, itemId, 'up')
    })
  }
  if (!isLast) {
    items.push({
      label: '下移条目',
      icon: '⬇️',
      action: () => store.moveItem(mod.id, itemId, 'down')
    })
  }

  items.push({ label: '', divider: true })

  items.push({
    label: '清空内容',
    icon: '🧹',
    action: () => {
      const item = mod.items.find(i => i.id === itemId)
      if (item) {
        Object.keys(item).forEach(key => {
          if (key !== 'id') (item as any)[key] = ''
        })
      }
    }
  })

  return items
}

function getBadgeClass(modId: string): string {
  const stats = store.completionByModule[modId]
  if (!stats || stats.total === 0) return 'empty'
  if (stats.filled === stats.total) return 'done'
  if (stats.filled === 0) return 'empty'
  return 'partial'
}

function isLongField(key: string): boolean {
  return ['description', 'summary', 'content'].includes(key)
}

function isRequired(type: ModuleType, key: string): boolean {
  const required: Record<string, string[]> = {
    personal: ['name', 'phone'],
    education: ['school', 'degree', 'dateRange'],
    experience: ['company', 'position', 'dateRange'],
    project: ['name', 'dateRange'],
    skill: [],
    strength: [],
    custom: [],
  }
  return (required[type] || []).includes(key)
}

function getFieldLabel(type: ModuleType, key: string): string {
  const labels: Record<string, Record<string, string>> = {
    personal: { name: '姓名', phone: '电话', email: '邮箱', location: '所在地', position: '职位', summary: '个人简介' },
    education: { school: '学校', degree: '学历', major: '专业', dateRange: '时间', description: '描述' },
    experience: { company: '公司', position: '职位', dateRange: '时间', description: '工作内容' },
    project: { name: '项目名', role: '角色', dateRange: '时间', description: '项目描述', link: '链接' },
    skill: { name: '技术类别', content: '关键词（顿号分隔）' },
    strength: { title: '能力标签', content: '量化事实或证据' },
    custom: { title: '标题', content: '内容' }
  }
  return labels[type]?.[key] || key
}

function getFieldPlaceholder(type: ModuleType, key: string): string {
  const placeholders: Record<string, Record<string, string>> = {
    personal: { name: '张晓明', phone: '138xxxx0000', email: 'example@mail.com', location: '深圳', position: '前端开发工程师', summary: '简要介绍自己...' },
    education: { school: 'XX大学', degree: '本科/硕士/博士', major: '计算机科学与技术', dateRange: '2020 - 2024', description: '主修课程、成绩等...' },
    experience: { company: 'XX公司', position: '前端工程师', dateRange: '2024 - 至今', description: '负责的工作内容和成果...' },
    project: { name: '项目名称', role: '核心开发者', dateRange: '2025', description: '项目简介和技术栈...', link: 'https://...' },
    skill: { name: '后端框架', content: 'Spring Boot、Spring Cloud、MyBatis Plus' },
    strength: { title: '全栈能力强', content: '已上线 10+ 个可访问产品' },
    custom: { title: '模块标题', content: '支持富文本内容...' }
  }
  return placeholders[type]?.[key] || ''
}

function getModuleTypeName(type: ModuleType): string {
  const names: Record<ModuleType, string> = {
    personal: '', education: '教育', experience: '工作',
    project: '项目', skill: '技能', strength: '优势', custom: ''
  }
  return names[type] || ''
}

function onAddItem() {
  if (!store.selectedModule) return
  store.addItem(store.selectedModule.id)
}
</script>

<style>
.pf-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 28px;
  flex-shrink: 0;
  color: var(--text-secondary, #475569);
  background: var(--surface-hover, rgba(0, 0, 0, 0.03));
  border: 1px solid var(--border-color, rgba(0, 0, 0, 0.12));
  border-radius: var(--radius-sm, 7px);
  cursor: pointer;
  transition: all 0.15s ease;
}
.pf-icon-btn:hover {
  border-color: var(--primary-400, #2bb39a);
  color: var(--primary-600, #0f7e6c);
}
.pf-icon-placeholder {
  font-size: 11px;
  color: var(--text-muted, #94a3b8);
}

/* 分组 */
.pf-group {
  margin-bottom: var(--space-2, 8px);
}
.pf-group-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted, #94a3b8);
  letter-spacing: 0.04em;
  margin: var(--space-1, 4px) 0 var(--space-1_5, 6px);
  padding-left: 2px;
}

/* 常用字段：一键添加 */
.pf-presets {
  margin-bottom: var(--space-2, 8px);
  padding: var(--space-2, 8px);
  background: var(--surface-hover, rgba(15, 126, 108, 0.04));
  border: 1px dashed var(--border-color, rgba(15, 126, 108, 0.3));
  border-radius: var(--radius, 8px);
}
.pf-preset-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: var(--space-1_5, 6px);
}
.pf-preset-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  font-size: 12px;
  color: var(--text-secondary, #475569);
  background: var(--bg-color, #fff);
  border: 1px solid var(--border-color, rgba(0, 0, 0, 0.12));
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.pf-preset-chip:hover {
  border-color: var(--primary-color, #0f7e6c);
  color: var(--primary-600, #0f7e6c);
  background: var(--primary-50, #ecfdf9);
}

/* 类型徽章（下拉字段） */
.pf-type-badge {
  font-size: 10px;
  font-weight: 600;
  color: var(--primary-600, #0f7e6c);
  background: rgba(15, 126, 108, 0.14);
  border-radius: 4px;
  padding: 1px 5px;
  flex-shrink: 0;
}
</style>
