<template>
  <DialogRoot :open="open" @update:open="emit('update:open', $event)">
    <DialogPortal>
      <DialogOverlay class="ip-overlay" />
      <DialogContent class="ip-content" :aria-describedby="undefined">
        <div class="ip-header">
          <DialogTitle class="ip-title">选择图标</DialogTitle>
          <span class="ip-count">{{ filtered.length }} 个可用</span>
        </div>
        <!-- 图标风格切换 -->
        <div class="ip-families">
          <button
            v-for="f in families"
            :key="f.id"
            type="button"
            class="ip-family-btn"
            :class="{ 'ip-family-btn--active': f.id === activeFamily }"
            @click="activeFamily = f.id"
          >{{ f.label }}</button>
        </div>
        <div class="ip-search">
          <svg class="ip-search-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input
            v-model="query"
            type="text"
            class="ip-search-input"
            placeholder="搜索图标，如 phone、home、user…"
            @keydown.stop
          />
        </div>
        <div class="ip-grid">
          <div v-if="loading" class="ip-loading">图标加载中…</div>
          <template v-else>
            <button type="button" class="ip-cell ip-cell--none" title="无图标" @click="pick('')">无</button>
            <button
              v-for="ic in filtered"
              :key="ic.value"
              type="button"
              class="ip-cell"
              :class="{ 'ip-cell--selected': ic.value === current }"
              :title="ic.label"
              @click="pick(ic.value)"
            >
              <BaseIcon :name="ic.value" :size="18" />
            </button>
          </template>
        </div>
        <div v-if="filtered.length === 0" class="ip-empty">未找到匹配的图标，换一个关键词试试</div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { DialogRoot, DialogPortal, DialogOverlay, DialogContent, DialogTitle } from 'reka-ui'
import { ICON_FAMILIES, searchIcons, ensureIconsLoaded } from '../utils/icons'
import BaseIcon from './BaseIcon.vue'

const props = defineProps<{ open: boolean; current?: string }>()
const emit = defineEmits<{ 'update:open': [boolean]; select: [string] }>()

const families = ICON_FAMILIES
const activeFamily = ref(families[0].id)
const query = ref('')
const loading = ref(false)

// 打开时：定位风格 + 懒加载 iconify 数据集（首次会动态拉取 ~6MB JSON）
watch(
  () => props.open,
  async (o) => {
    if (!o) return
    if (props.current?.includes(':')) {
      const prefix = props.current.split(':')[0]
      const fam = families.find((f) => f.prefixes?.includes(prefix))
      if (fam) activeFamily.value = fam.id
    } else {
      activeFamily.value = 'lucide'
    }
    // 非 lucide 家族需要 iconify 数据集，按需懒加载（仅首次）
    const fam = families.find((f) => f.id === activeFamily.value)
    if (fam?.prefixes) {
      loading.value = true
      await ensureIconsLoaded()
      loading.value = false
    }
  },
)

// 初始仅展示前若干，避免一次性渲染上千个 SVG 卡顿；搜索时展示全部匹配项
const INITIAL_LIMIT = 240
const filtered = computed(() => {
  const list = searchIcons(activeFamily.value, query.value)
  return query.value.trim() ? list : list.slice(0, INITIAL_LIMIT)
})

function pick(name: string) {
  emit('select', name)
  emit('update:open', false)
}
</script>

<style>
.ip-overlay {
  position: fixed;
  inset: 0;
  background: var(--dialog-overlay, rgba(15, 23, 42, 0.5));
  backdrop-filter: var(--dialog-blur, blur(4px));
  -webkit-backdrop-filter: var(--dialog-blur, blur(4px));
  z-index: var(--dialog-z, 1000);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-4, 16px);
  animation: fadeIn 0.18s ease;
}
.ip-content {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: calc(var(--dialog-z, 2000) + 1);
  width: min(560px, 92vw);
  max-height: min(640px, 86vh);
  display: flex;
  flex-direction: column;
  background: var(--surface, #ffffff);
  border: 1px solid var(--border-color, rgba(0, 0, 0, 0.08));
  border-radius: var(--radius-xl, 16px);
  box-shadow: var(--dialog-shadow, 0 24px 64px -16px rgba(15, 23, 42, 0.32));
  overflow: hidden;
}
.ip-header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: var(--space-3, 12px) var(--space-4, 16px) var(--space-2, 8px);
}
.ip-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary, #0f172a);
}
.ip-count {
  font-size: 12px;
  color: var(--text-muted, #64748b);
}
.ip-families {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-1, 4px);
  padding: 0 var(--space-4, 16px) var(--space-2, 8px);
}
.ip-family-btn {
  padding: var(--space-0_5, 3px) var(--space-2, 8px);
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary, #475569);
  background: var(--surface-hover, rgba(0, 0, 0, 0.03));
  border: 1px solid var(--border-color, rgba(0, 0, 0, 0.12));
  border-radius: var(--radius-full, 999px);
  cursor: pointer;
  transition: all 0.15s ease;
}
.ip-family-btn:hover {
  border-color: var(--primary-400, #2d5f7c);
  color: var(--primary-600, #2d5f7c);
}
.ip-family-btn--active {
  color: #fff;
  background: var(--primary-500, #2d5f7c);
  border-color: var(--primary-500, #2d5f7c);
}
.ip-search {
  position: relative;
  padding: 0 var(--space-4, 16px) var(--space-2, 8px);
}
.ip-search-icon {
  position: absolute;
  left: calc(var(--space-4, 16px) + 10px);
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-muted, #94a3b8);
  pointer-events: none;
}
.ip-search-input {
  width: 100%;
  padding: var(--space-1_5, 6px) var(--space-2, 8px) var(--space-1_5, 6px) calc(var(--space-4, 16px) + 30px);
  font-size: 13px;
  color: var(--text-primary, #0f172a);
  background: var(--surface-hover, rgba(0, 0, 0, 0.03));
  border: 1px solid var(--border-color, rgba(0, 0, 0, 0.1));
  border-radius: var(--radius-md, 10px);
  outline: none;
}
.ip-search-input:focus {
  border-color: var(--primary-400, #2d5f7c);
  box-shadow: 0 0 0 3px rgba(45, 95, 124, 0.12);
}
.ip-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: var(--space-1, 4px);
  padding: var(--space-2, 8px) var(--space-4, 16px) var(--space-4, 16px);
  overflow-y: auto;
}
.ip-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1 / 1;
  font-size: 11px;
  color: var(--text-secondary, #334155);
  background: var(--surface-hover, rgba(0, 0, 0, 0.02));
  border: 1px solid transparent;
  border-radius: var(--radius-sm, 8px);
  cursor: pointer;
  transition: all 0.12s ease;
}
.ip-cell:hover {
  background: var(--primary-50, rgba(45, 95, 124, 0.08));
  color: var(--primary-600, #2d5f7c);
  border-color: var(--primary-200, rgba(45, 95, 124, 0.3));
}
.ip-cell--selected {
  background: var(--primary-500, #2d5f7c);
  color: #fff;
  border-color: var(--primary-500, #2d5f7c);
}
.ip-cell--none {
  font-weight: 600;
  color: var(--text-muted, #64748b);
}
.ip-empty {
  padding: 0 var(--space-4, 16px) var(--space-4, 16px);
  font-size: 13px;
  color: var(--text-muted, #64748b);
  text-align: center;
}
.ip-loading {
  grid-column: 1 / -1;
  padding: var(--space-6, 24px) 0;
  font-size: 13px;
  color: var(--text-muted, #64748b);
  text-align: center;
}
@media (max-width: 480px) {
  .ip-grid {
    grid-template-columns: repeat(6, 1fr);
  }
}
</style>
