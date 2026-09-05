<script setup lang="ts">
import { ref, computed } from 'vue'
import draggable from 'vuedraggable'
import { useResumeStore } from '../stores/resume'
import type { PersonalFieldGroup, PersonalFieldConfig } from '../types'
import IconPicker from './IconPicker.vue'
import BaseIcon from './BaseIcon.vue'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const store = useResumeStore()

// ---- 图标选择器（面板内自管理）----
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

// ---- 分组字段视图（带动态 :key 保证删除后刷新）----
const fieldGroups = computed(() => {
  const all = store.getPersonalFields(store.selectedModule)
  const groups: { key: PersonalFieldGroup; title: string; fields: PersonalFieldConfig[] }[] = [
    { key: 'basic', title: '基础信息', fields: [] },
    { key: 'contact', title: '联系信息', fields: [] },
    { key: 'extra', title: '其他信息', fields: [] },
  ]
  for (const g of groups) g.fields = all.filter((f) => (f.group || 'extra') === g.key)
  return groups
})

// 统计（用于头部概览）
const stats = computed(() => {
  const all = store.getPersonalFields(store.selectedModule)
  return { total: all.length, visible: all.filter((f) => f.visible).length }
})

function onGroupReordered(fields: PersonalFieldConfig[]) {
  store.reorderPersonalFields(fields)
}

// ---- 新增自定义字段 ----
const newFieldLabel = ref('')
function onAddPersonalField() {
  const label = newFieldLabel.value.trim()
  if (!label) return
  store.addPersonalField(label)
  newFieldLabel.value = ''
}

// 恢复被删除的默认（内置）字段，不破坏现有自定义字段
function onResetFields() {
  if (!confirm('恢复被删除的默认字段（如姓名、电话、邮箱等）？现有自定义字段不受影响。')) return
  store.resetPersonalFields()
}

function close() {
  emit('close')
}
</script>

<template>
  <Transition name="fmp">
    <div v-if="open" class="fmp-root">
      <!-- 遮罩 -->
      <div class="fmp-overlay" @click="close" />

      <!-- 右侧抽屉 -->
      <aside class="fmp-panel" role="dialog" aria-label="字段管理">
        <header class="fmp-head">
          <div>
            <div class="fmp-title">字段管理</div>
            <div class="fmp-subtitle">可见 {{ stats.visible }} / 共 {{ stats.total }}</div>
          </div>
          <button type="button" class="fmp-close" title="关闭" @click="close">×</button>
        </header>

        <div class="fmp-body">
          <div v-for="grp in fieldGroups" :key="grp.key" class="fmp-group">
            <div class="fmp-group-title">{{ grp.title }}</div>

            <draggable
              :key="grp.key + ':' + grp.fields.map((f) => f.id).join(',')"
              :list="grp.fields"
              item-key="id"
              handle=".fmp-drag"
              animation="180"
              ghost-class="fmp-ghost"
              class="fmp-list"
              @end="onGroupReordered(grp.fields)"
            >
              <template #item="{ element: field }">
                <div class="fmp-row" :class="{ 'fmp-hidden': !field.visible }">
                  <!-- 拖拽手柄 -->
                  <span class="fmp-drag cursor-move" title="拖拽排序">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="5" r="2"/><circle cx="15" cy="5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="19" r="2"/><circle cx="15" cy="19" r="2"/></svg>
                  </span>

                  <!-- 显隐 -->
                  <button
                    type="button"
                    class="fmp-btn fmp-eye"
                    :title="field.visible ? '隐藏字段' : '显示字段'"
                    @click="store.togglePersonalFieldVisibility(field.id)"
                  >
                    <svg v-if="field.visible" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                    <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                  </button>

                  <!-- 标签编辑 -->
                  <input
                    type="text"
                    :value="field.label"
                    class="fmp-label"
                    :readonly="field.key === 'name'"
                    :title="field.key === 'name' ? '姓名为内置字段，不可改名' : '点击修改字段标签'"
                    @input="store.updatePersonalFieldLabel(field.id, ($event.target as HTMLInputElement).value)"
                  />

                  <!-- 类型徽章 -->
                  <span v-if="field.type === 'select'" class="fmp-badge">下拉</span>
                  <span v-else-if="field.type === 'date'" class="fmp-badge">日期</span>

                  <!-- 图标 -->
                  <button
                    type="button"
                    class="fmp-btn fmp-icon"
                    title="选择图标"
                    @click="openIconPicker(field.id)"
                  >
                    <BaseIcon v-if="field.icon" :name="field.icon" :size="14" :stroke-width="2" />
                    <span v-else class="fmp-icon-ph">图标</span>
                  </button>

                  <!-- 删除（所有字段，含内置） -->
                  <button
                    type="button"
                    class="fmp-btn fmp-del"
                    title="删除字段"
                    @click="store.removePersonalField(field.id)"
                  >×</button>
                </div>
              </template>
            </draggable>
          </div>

          <!-- 新增自定义字段 -->
          <div class="fmp-add">
            <input
              v-model="newFieldLabel"
              type="text"
              placeholder="新字段名称，如：微信"
              class="fmp-add-input"
              @keydown.enter="onAddPersonalField"
            />
            <button
              type="button"
              class="fmp-add-btn"
              :disabled="!newFieldLabel.trim()"
              @click="onAddPersonalField"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              添加字段
            </button>
          </div>

          <!-- 恢复被删除的默认字段 -->
          <button type="button" class="fmp-reset-btn" title="恢复被删除的默认字段（姓名/电话/邮箱等）" @click="onResetFields">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
            恢复默认字段
          </button>
        </div>

        <IconPicker
          :open="iconPickerOpen"
          :current="currentFieldIcon"
          @update:open="iconPickerOpen = $event"
          @select="onIconPicked"
        />
      </aside>
    </div>
  </Transition>
</template>

<style scoped>
.fmp-root {
  position: fixed;
  inset: 0;
  z-index: 60;
}
.fmp-overlay {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(1px);
}
.fmp-panel {
  position: absolute;
  top: 0;
  right: 0;
  height: 100%;
  width: 380px;
  max-width: 92vw;
  background: var(--surface-color, #fff);
  border-left: 1px solid var(--border-light, #e5e7eb);
  box-shadow: -12px 0 40px rgba(15, 23, 42, 0.18);
  display: flex;
  flex-direction: column;
}
.fmp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 18px;
  border-bottom: 1px solid var(--border-light, #e5e7eb);
}
.fmp-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-color, #1e293b);
}
.fmp-subtitle {
  font-size: 12px;
  color: var(--text-muted, #64748b);
  margin-top: 2px;
}
.fmp-close {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: none;
  background: var(--bg-soft, #f1f5f9);
  color: var(--text-muted, #64748b);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.fmp-close:hover {
  background: #e2e8f0;
  color: var(--text-color, #1e293b);
}
.fmp-body {
  flex: 1;
  overflow-y: auto;
  padding: 14px 18px 24px;
}
.fmp-group {
  margin-bottom: 18px;
}
.fmp-group-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted, #64748b);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: 8px;
}
.fmp-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.fmp-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border: 1px solid var(--border-light, #e5e7eb);
  border-radius: 10px;
  background: var(--bg-soft, #f8fafc);
  transition: opacity 0.15s;
}
.fmp-hidden {
  opacity: 0.45;
}
.fmp-drag {
  display: inline-flex;
  color: var(--text-muted, #94a3b8);
  cursor: move;
  flex-shrink: 0;
}
.fmp-btn {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 7px;
  border: none;
  background: transparent;
  color: var(--text-muted, #64748b);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.fmp-btn:hover {
  background: #e2e8f0;
  color: var(--text-color, #1e293b);
}
.fmp-eye:hover {
  color: var(--color-primary, #2563eb);
}
.fmp-icon:hover {
  color: var(--color-primary, #2563eb);
}
.fmp-icon-ph {
  font-size: 10px;
  color: var(--text-muted, #94a3b8);
}
.fmp-del:hover {
  background: #fee2e2;
  color: #dc2626;
}
.fmp-label {
  flex: 1;
  min-width: 0;
  border: 1px solid transparent;
  background: transparent;
  font-size: 13px;
  color: var(--text-color, #1e293b);
  padding: 4px 6px;
  border-radius: 6px;
  outline: none;
}
.fmp-label:focus {
  border-color: var(--color-primary, #2563eb);
  background: #fff;
}
.fmp-label[readonly] {
  color: var(--text-muted, #64748b);
  cursor: default;
}
.fmp-badge {
  flex-shrink: 0;
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  background: #e0f2fe;
  color: #0369a1;
}
.fmp-ghost {
  opacity: 0.5;
  background: #dbeafe !important;
}
.fmp-add {
  display: flex;
  gap: 8px;
  margin-top: 6px;
  padding-top: 14px;
  border-top: 1px dashed var(--border-light, #e5e7eb);
}
.fmp-add-input {
  flex: 1;
  min-width: 0;
  border: 1px solid var(--border-light, #e5e7eb);
  border-radius: 8px;
  padding: 7px 10px;
  font-size: 13px;
  outline: none;
}
.fmp-add-input:focus {
  border-color: var(--color-primary, #2563eb);
}
.fmp-add-btn {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: none;
  border-radius: 8px;
  padding: 0 12px;
  font-size: 13px;
  font-weight: 500;
  color: #fff;
  background: var(--color-primary, #2563eb);
  cursor: pointer;
  transition: opacity 0.15s;
}
.fmp-add-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.fmp-reset-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  margin-top: 10px;
  padding: 9px 12px;
  border: 1px dashed var(--border-color, #cbd5e1);
  border-radius: 8px;
  background: transparent;
  color: var(--text-muted, #64748b);
  font-size: 13px;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.fmp-reset-btn:hover {
  background: #f1f5f9;
  color: var(--text-color, #1e293b);
  border-color: var(--color-primary, #2563eb);
}

/* 抽屉动画 */
.fmp-enter-active,
.fmp-leave-active {
  transition: opacity 0.2s ease;
}
.fmp-enter-active .fmp-panel,
.fmp-leave-active .fmp-panel {
  transition: transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}
.fmp-enter-from,
.fmp-leave-to {
  opacity: 0;
}
.fmp-enter-from .fmp-panel,
.fmp-leave-to .fmp-panel {
  transform: translateX(100%);
}
</style>
