<template>
  <div class="flex items-start gap-4">
    <div class="flex-1 min-w-0">
      <div v-for="item in module.items" :key="item.id">
        <!-- Name (always rendered as heading) -->
        <div
          v-if="isFieldVisible(item, 'name')"
          class="personal-name"
          contenteditable="true"
          :data-placeholder="'你的姓名'"
          @blur="updateField(item.id, 'name', $event)"
          @paste="onPaste"
        >{{ item.name }}</div>

        <!-- Position -->
        <div
          v-if="isFieldVisible(item, 'position')"
          class="flex items-center"
          style="gap: var(--normal-gap); margin-bottom: var(--space-1);"
        >
          <BaseIcon
            v-if="getFieldIcon(item, 'position')"
            :name="getFieldIcon(item, 'position')"
            :size="14"
            class="personal-field-icon"
          />
          <div
            class="personal-position"
            contenteditable="true"
            :data-placeholder="'目标职位'"
            @blur="updateField(item.id, 'position', $event)"
            @paste="onPaste"
          >{{ item.position }}</div>
        </div>

        <!-- Dynamic Info Row: 联系信息（横排） -->
        <div v-if="visibleContactFields(item).length > 0" class="personal-info-row">
          <template v-for="field in visibleContactFields(item)" :key="field.id">
            <span class="personal-info-item" :class="{ 'personal-field-empty': !item[field.key] }">
              <BaseIcon
                v-if="field.icon"
                :name="field.icon"
                :size="14"
                class="personal-field-icon"
              />
              <select
                v-if="field.type === 'select'"
                class="personal-select"
                :value="item[field.key] || ''"
                @change="onSelectChange(item.id, field.key, $event)"
              >
                <option value="" disabled>{{ field.label }}</option>
                <option v-for="opt in (field.options || [])" :key="opt" :value="opt">{{ opt }}</option>
              </select>
              <input
                v-else-if="field.type === 'date'"
                type="month"
                class="personal-date-input"
                :value="item[field.key] || ''"
                @change="onDateChange(item.id, field.key, $event)"
              />
              <span
                v-else
                contenteditable="true"
                class="personal-info-value"
                v-sync-html="item[field.key]"
                :data-placeholder="field.label"
                @blur="updateField(item.id, field.key, $event)"
                @paste="onPaste"
              ></span>
              <!-- Hover Delete Button (edit mode only) -->
              <button
                type="button"
                class="personal-field-delete-btn no-print"
                :title="'删除字段 ' + field.label"
                @mousedown.prevent
                @click.stop="store.removePersonalField(field.id)"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </span>
          </template>
        </div>

        <!-- 其他信息（横排换行，不显示 label，保持简洁） -->
        <div
          v-if="visibleCustomRowFields(item).length > 0"
          class="personal-extra-row"
        >
          <template v-for="field in visibleCustomRowFields(item)" :key="field.id">
            <span class="personal-extra-item" :class="{ 'personal-field-empty': !item[field.key] }">
              <BaseIcon
                v-if="field.icon"
                :name="field.icon"
                :size="14"
                class="personal-field-icon"
              />
              <select
                v-if="field.type === 'select'"
                class="personal-select"
                :value="item[field.key] || ''"
                @change="onSelectChange(item.id, field.key, $event)"
              >
                <option value="" disabled>{{ field.label }}</option>
                <option v-for="opt in (field.options || [])" :key="opt" :value="opt">{{ opt }}</option>
              </select>
              <input
                v-else-if="field.type === 'date'"
                type="month"
                class="personal-date-input"
                :value="item[field.key] || ''"
                @change="onDateChange(item.id, field.key, $event)"
              />
              <span
                v-else
                contenteditable="true"
                class="personal-extra-value"
                v-sync-html="item[field.key]"
                :data-placeholder="field.label"
                @blur="updateField(item.id, field.key, $event)"
                @paste="onPaste"
              ></span>
              <!-- Hover Delete Button -->
              <button
                type="button"
                class="personal-field-delete-btn no-print"
                :title="'删除字段 ' + field.label"
                @mousedown.prevent
                @click.stop="store.removePersonalField(field.id)"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </span>
          </template>
        </div>

        <!-- Summary -->
        <DescWithToolbar
          v-if="isFieldVisible(item, 'summary')"
          :model-value="item.summary || ''"
          placeholder="个人简介，简要介绍你的背景和优势..."
          ai-label="个人简介"
          :ai-context="buildItemContext(item)"
          @blur="updateField(item.id, 'summary', $event)"
          @ai-apply="(t: string) => applyAiContent(item.id, 'summary', t)"
        />
      </div>
    </div>

    <!-- Avatar Upload -->
    <div class="shrink-0 personal-avatar-col">
      <input ref="avatarInput" type="file" accept="image/jpeg,image/png,image/webp" class="hidden no-print" @change="onAvatarChange" />
      <Tip :text="store.avatar.url ? '点击更换头像' : '点击上传头像'">
        <div
          class="personal-avatar-wrapper cursor-pointer"
          :class="[store.avatar.shape === 'circle' ? 'avatar-circle' : 'avatar-rounded', { 'avatar-empty': !store.avatar.url }]"
          :style="{ width: (store.avatar.width ?? 72) + 'px', height: (store.avatar.height ?? 72) + 'px' }"
          @click="avatarInput?.click()"
        >
        <img v-if="store.avatar.url" :src="store.avatar.url" class="personal-avatar-img" />
        <div v-else class="personal-avatar-placeholder">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
        </div>
      </div>
      </Tip>
      <div v-if="store.avatar.url" class="flex items-center justify-center no-print" style="gap: 4px; margin-top: 4px;">
        <Button class="avatar-shape-btn text-xs" :class="{ active: store.avatar.shape === 'circle' }" @click="setShape('circle')">圆</Button>
        <Button class="avatar-shape-btn text-xs" :class="{ active: store.avatar.shape === 'rounded' }" @click="setShape('rounded')">方</Button>
        <Button class="avatar-shape-btn text-xs text-[var(--color-error)]" @click="removeAvatar">删</Button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import Button from '../ui/Button.vue'
import Tip from '../ui/Tip.vue'
import { ref } from 'vue'
import { useResumeStore } from '../../stores/resume'
import { showAlert } from '../../utils/confirm'
import type { ResumeModule, ModuleItem, PersonalFieldConfig } from '../../types'
import { handlePaste } from '../../utils/smartPaste'
import BaseIcon from '../BaseIcon.vue'
import DescWithToolbar from './DescWithToolbar.vue'

const props = defineProps<{ module: ResumeModule }>()
const store = useResumeStore()
const avatarInput = ref<HTMLInputElement | null>(null)

const RICH_FIELDS = ['description', 'summary', 'content']

// Fields that appear in the contact info row (not displayed as separate rows)
const CONTACT_ROW_KEYS = ['phone', 'email', 'location', 'link']

function normalizeHtml(html: string): string {
  if (!html || html === '<br>' || html === '<div><br></div>' || html === '<p><br></p>') return ''
  return html
}

// 为缺省字段补齐 group/type（兼容旧数据）
function normalizeField(f: PersonalFieldConfig): PersonalFieldConfig {
  if (!f.group) {
    if (['name', 'position', 'summary'].includes(f.key)) f.group = 'basic'
    else if (CONTACT_ROW_KEYS.includes(f.key)) f.group = 'contact'
    else f.group = 'extra'
  }
  if (!f.type) f.type = 'text'
  // 出生年月使用日期（年月）选择器
  if (f.key === 'birthDate') f.type = 'date'
  return f
}

function getFieldsConfig(item: ModuleItem): PersonalFieldConfig[] {
  if (item.personalFields && Array.isArray(item.personalFields)) {
    return [...item.personalFields]
      .map(normalizeField)
      .sort((a, b) => (a.group || '').localeCompare(b.group || '') || a.order - b.order)
  }
  // Fallback: create default fields if not present
  return [
    { id: 'pf_name', key: 'name', label: '姓名', icon: '', visible: true, order: 0, isBuiltin: true, group: 'basic' },
    { id: 'pf_position', key: 'position', label: '职位', icon: 'Briefcase', visible: true, order: 1, isBuiltin: true, group: 'basic' },
    { id: 'pf_phone', key: 'phone', label: '电话', icon: 'Phone', visible: true, order: 0, isBuiltin: true, group: 'contact' },
    { id: 'pf_email', key: 'email', label: '邮箱', icon: 'Mail', visible: true, order: 1, isBuiltin: true, group: 'contact' },
    { id: 'pf_location', key: 'location', label: '所在地', icon: 'MapPin', visible: true, order: 2, isBuiltin: false, group: 'contact' },
    { id: 'pf_link', key: 'link', label: '个人网站', icon: 'Globe', visible: true, order: 3, isBuiltin: false, group: 'contact' },
    { id: 'pf_summary', key: 'summary', label: '个人简介', icon: '', visible: true, order: 2, isBuiltin: true, group: 'basic' },
  ]
}

function isFieldVisible(item: ModuleItem, key: string): boolean {
  const fields = getFieldsConfig(item)
  const field = fields.find(f => f.key === key)
  if (!field) return true // If not configured, show by default
  return field.visible
}

function getFieldIcon(item: ModuleItem, key: string): string | undefined {
  const fields = getFieldsConfig(item)
  const field = fields.find(f => f.key === key)
  return field?.icon
}

function visibleContactFields(item: ModuleItem): PersonalFieldConfig[] {
  const fields = getFieldsConfig(item)
  return fields.filter(f => f.group === 'contact' && f.visible)
}

function visibleCustomRowFields(item: ModuleItem): PersonalFieldConfig[] {
  const fields = getFieldsConfig(item)
  return fields.filter(f =>
    f.group === 'extra' &&
    f.key !== 'name' && f.key !== 'position' && f.key !== 'summary' &&
    f.visible
  )
}

function updateField(itemId: string, field: string, e: FocusEvent) {
  const target = e.target as HTMLElement
  const isRich = RICH_FIELDS.includes(field)
  const raw = isRich ? target.innerHTML : target.innerText
  const value = isRich ? normalizeHtml(raw) : raw
  store.updateItem(props.module.id, itemId, field, value)
}

function buildItemContext(item: ModuleItem): string {
  const parts: string[] = []
  if (item.name) parts.push(`姓名：${item.name}`)
  if (item.position) parts.push(`目标职位：${item.position}`)
  if (item.summary) parts.push(`已有简介：${item.summary.replace(/<[^>]+>/g, ' ')}`)
  return parts.join('\n')
}

function applyAiContent(itemId: string, field: string, text: string) {
  store.updateItem(props.module.id, itemId, field, normalizeHtml(text))
}

function updateFieldValue(itemId: string, key: string, value: string) {
  store.updateItem(props.module.id, itemId, key, value)
}

function onSelectChange(itemId: string, key: string, e: Event) {
  const target = e.target as HTMLSelectElement
  updateFieldValue(itemId, key, target.value)
}

function onDateChange(itemId: string, key: string, e: Event) {
  const target = e.target as HTMLInputElement
  // month 输入值为 "YYYY-MM"，空值则为 ''
  updateFieldValue(itemId, key, target.value)
}

function onPaste(e: ClipboardEvent) {
  handlePaste(e)
}

async function onAvatarChange(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  if (file.size > 2 * 1024 * 1024) {
    await showAlert({ title: '图片过大', description: '图片大小不能超过 2MB。' })
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    const dataUrl = reader.result as string
    compressAndStore(dataUrl, file.type)
  }
  reader.readAsDataURL(file)
}

function compressAndStore(dataUrl: string, mimeType: string) {
  const img = new Image()
  img.onload = () => {
    const canvas = document.createElement('canvas')
    const MAX_WIDTH = 400
    let { width, height } = img
    if (width > MAX_WIDTH) {
      height = (height * MAX_WIDTH) / width
      width = MAX_WIDTH
    }
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0, width, height)
    const compressed = canvas.toDataURL(mimeType === 'image/png' ? 'image/webp' : 'image/jpeg', 0.8)
    store.setAvatar(compressed, store.avatar.shape || 'circle')
  }
  img.src = dataUrl
}

function setShape(shape: 'circle' | 'rounded') {
  if (store.avatar.url) {
    store.setAvatar(store.avatar.url, shape)
  }
}

function removeAvatar() {
  store.setAvatar('', 'circle')
}
</script>

<style scoped>
.personal-field-icon {
  width: 14px;
  height: 14px;
  flex: 0 0 auto;
  align-self: center;
  vertical-align: middle;
  color: var(--primary-500);
}

.personal-info-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--editor-personal-row-gap-y) var(--editor-personal-row-gap-x);
  font-size: var(--font-size-sm);
  color: var(--text-secondary);
  margin-bottom: 12px;
  padding: var(--editor-personal-row-py) var(--editor-personal-row-px);
  border-radius: var(--editor-card-br);
}

.personal-info-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  position: relative;
  padding: var(--editor-field-py) var(--editor-field-px);
  border-radius: var(--editor-field-br);
  transition: background 0.2s ease;
}

.personal-info-item:hover {
  background: rgba(15, 126, 108, 0.06);
}

.personal-info-item:hover .personal-field-delete-btn {
  opacity: 1;
  visibility: visible;
}

.personal-info-value {
  display: inline-block;
  min-width: 48px;
  outline: none;
  border-radius: 3px;
  padding: 1px 3px;
  line-height: 1;
  transition: background 0.2s ease;
}

.personal-info-value:hover {
  background: rgba(15, 126, 108, 0.06);
}

.personal-info-value:focus {
  background: rgba(15, 126, 108, 0.1);
  box-shadow: 0 0 0 2px rgba(15, 126, 108, 0.2);
}

/* 下拉型字段（性别/政治面貌等） */
.personal-select {
  font-size: var(--font-size-sm);
  color: var(--text-secondary);
  background: transparent;
  border: 1px solid var(--border-color, #d8dce6);
  border-radius: 4px;
  padding: 1px 4px;
  outline: none;
  cursor: pointer;
  max-width: 160px;
}

.personal-select:focus {
  border-color: var(--primary-color, #129c84);
  box-shadow: 0 0 0 2px rgba(15, 126, 108, 0.2);
}

/* 日期（年月）选择器 */
.personal-date-input {
  font-size: var(--font-size-sm);
  color: var(--text-secondary);
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  padding: 1px 4px;
  outline: none;
  cursor: pointer;
}

.personal-date-input:hover {
  background: rgba(15, 126, 108, 0.06);
}

.personal-date-input:focus {
  border-color: var(--primary-color, #129c84);
  box-shadow: 0 0 0 2px rgba(15, 126, 108, 0.2);
}

.personal-field-delete-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  padding: 0;
  margin-left: 2px;
  border: none;
  border-radius: 50%;
  background: rgba(239, 68, 68, 0.1);
  color: var(--color-error, #ef4444);
  cursor: pointer;
  opacity: 0;
  visibility: hidden;
  transition: all 0.15s ease;
  flex-shrink: 0;
  position: relative;
  z-index: 5;
}

/* 让点击始终命中按钮本身，避免 SVG 子元素干扰 */
.personal-field-delete-btn svg {
  pointer-events: none;
}

.personal-field-delete-btn:hover {
  background: var(--color-error, #ef4444);
  color: #fff;
  transform: scale(1.1);
}

.personal-name {
  font-size: 22px;
  font-weight: 800;
  color: var(--primary-700, #4338ca);
  line-height: 1.25;
  margin-bottom: 8px;
  letter-spacing: -0.3px;
  padding: 2px 4px;
  border-radius: 4px;
  outline: none;
  transition: background 0.2s ease;
}

.personal-name:hover {
  background: rgba(15, 126, 108, 0.06);
}

.personal-name:focus {
  background: rgba(15, 126, 108, 0.1);
  box-shadow: 0 0 0 2px rgba(15, 126, 108, 0.2);
}

.personal-position {
  font-size: 15px;
  font-weight: 600;
  color: var(--primary-500, #129c84);
  margin-bottom: 10px;
  padding: 2px 4px;
  border-radius: 4px;
  outline: none;
  transition: background 0.2s ease;
}

.personal-position:hover {
  background: rgba(15, 126, 108, 0.06);
}

.personal-position:focus {
  background: rgba(15, 126, 108, 0.1);
  box-shadow: 0 0 0 2px rgba(15, 126, 108, 0.2);
}

.personal-summary {
  font-size: var(--font-size-sm);
  color: var(--text-secondary);
  line-height: 1.65;
  margin-top: 8px;
  padding: 6px 8px;
  border-radius: 6px;
  transition: all 0.2s ease;
  outline: none;
}

.personal-summary:hover {
  background: rgba(15, 126, 108, 0.04);
}

.personal-summary:focus {
  background: rgba(15, 126, 108, 0.1);
  box-shadow: 0 0 0 2px rgba(15, 126, 108, 0.2);
  border-color: var(--primary-200);
}

.personal-extra-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--editor-personal-row-gap-y) var(--editor-personal-row-gap-x);
  font-size: var(--font-size-sm);
  color: var(--text-secondary);
  margin-bottom: 8px;
  padding: var(--editor-personal-row-py) var(--editor-personal-row-px);
  border-radius: var(--editor-card-br);
}

.personal-extra-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
  position: relative;
  padding: var(--editor-field-py) var(--editor-field-px);
  border-radius: var(--editor-field-br);
  transition: background 0.2s ease;
}

.personal-extra-item:hover {
  background: rgba(15, 126, 108, 0.06);
}

.personal-extra-item:hover .personal-field-delete-btn {
  opacity: 1;
  visibility: visible;
}

.personal-extra-value {
  display: inline-block;
  min-width: 48px;
  outline: none;
  border-radius: 3px;
  padding: 1px 3px;
  line-height: 1;
  transition: background 0.2s ease;
}

.personal-extra-value:hover {
  background: rgba(15, 126, 108, 0.06);
}

.personal-extra-value:focus {
  background: rgba(15, 126, 108, 0.1);
  box-shadow: 0 0 0 2px rgba(15, 126, 108, 0.2);
}

/* 打印时隐藏未填写的字段，避免留空标签 */
@media print {
  .personal-field-empty {
    display: none !important;
  }
}

.personal-avatar-wrapper {
  width: 72px;
  height: 72px;
  border: 1.5px solid var(--primary-200, var(--border-color));
  background: var(--primary-50, var(--bg-color));
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: border-color 0.2s ease;
}
.personal-avatar-wrapper:hover {
  border-color: var(--primary-color);
}
.personal-avatar-wrapper.avatar-circle {
  border-radius: 50%;
}
.personal-avatar-wrapper.avatar-rounded {
  border-radius: 6px;
}
.personal-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.personal-avatar-placeholder {
  color: var(--primary-300, var(--text-secondary));
  display: flex;
  align-items: center;
  justify-content: center;
}
.avatar-shape-btn {
  padding: 1px 4px;
  border: 1px solid var(--border-color);
  border-radius: 3px;
  background: transparent;
  cursor: pointer;
  color: var(--text-secondary);
}
.avatar-shape-btn.active {
  background: var(--primary-color);
  color: #fff;
  border-color: var(--primary-color);
}
</style>
