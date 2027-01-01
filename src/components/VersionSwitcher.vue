<template>
  <DropdownMenuRoot>
    <DropdownMenuTrigger as-child>
      <button
        type="button"
        class="version-switcher-trigger"
        :class="{ 'is-dirty': store.activeVersionDirty }"
        :title="triggerTitle"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>
        </svg>
        <span class="version-switcher-label">
          <span class="version-switcher-eyebrow">当前岗位版本</span>
          <span class="version-switcher-name">{{ activeLabel }}</span>
        </span>
        <span v-if="store.activeVersionDirty" class="version-switcher-dot" aria-label="有未保存修改" />
        <svg class="version-switcher-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>
    </DropdownMenuTrigger>

    <DropdownMenuPortal>
      <DropdownMenuContent class="header-more-menu version-menu" :side-offset="6" align="end">
        <div class="version-menu-head">
          <span>岗位版本</span>
          <span class="version-menu-count">{{ store.versions.length }} 份</span>
        </div>

        <div v-if="!store.versions.length" class="version-menu-empty">
          还没有保存的版本，点击下方「存为新版本」创建第一份。
        </div>

        <DropdownMenuItem
          v-for="ver in store.versions"
          :key="ver.id"
          class="header-more-item version-menu-item"
          :class="{ 'is-current': ver.id === store.activeVersionId }"
          @select="onSwitch(ver.id)"
          @click="onSwitch(ver.id)"
        >
          <span class="version-menu-dot" />
          <span class="version-menu-main">
            <span class="version-menu-name">{{ ver.name }}</span>
            <span class="version-menu-meta">
              {{ ver.targetRole || '未关联岗位' }}
              <template v-if="ver.jdMatch"> · {{ ver.jdMatch.score }} 分</template>
              <template v-else-if="ver.jobDescription"> · 已关联 JD</template>
              · 更新 {{ formatShortDate(ver.updatedAt) }}
            </span>
          </span>
          <span v-if="ver.id === store.activeVersionId" class="version-menu-check">当前</span>
        </DropdownMenuItem>

        <DropdownMenuSeparator class="header-more-sep" />

        <DropdownMenuItem
          v-if="store.activeVersionId"
          class="header-more-item"
          :disabled="!store.activeVersionDirty"
          @select="onUpdateActive"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
          保存修改到当前版本
        </DropdownMenuItem>
        <DropdownMenuItem class="header-more-item" @select="onSaveAs">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
          存为新版本…
        </DropdownMenuItem>
        <DropdownMenuItem class="header-more-item" @select="emit('open-manager')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
          管理全部版本 / 按 JD 新建…
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from 'reka-ui'
import { useResumeStore } from '../stores/resume'
import { showPrompt } from '../utils/confirm'
import { showToast } from '../utils/toast'

const emit = defineEmits(['open-manager'])
const store = useResumeStore()

const activeLabel = computed(() => {
  if (store.activeVersionName) return store.activeVersionName
  return store.versions.length ? '选择版本' : '版本'
})

const triggerTitle = computed(() => {
  if (!store.activeVersionName) return '切换或管理岗位版本'
  return store.activeVersionDirty
    ? `${store.activeVersionName} · 草稿有改动未写入版本快照`
    : `当前版本：${store.activeVersionName}`
})

function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    const now = new Date()
    const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
    const diffDays = Math.round((startOfDay(now) - startOfDay(d)) / 86400000)
    if (diffDays === 0) return '今天'
    if (diffDays === 1) return '昨天'
    const md = `${d.getMonth() + 1}月${d.getDate()}日`
    return d.getFullYear() === now.getFullYear() ? md : `${d.getFullYear()}年${md}`
  } catch {
    return ''
  }
}

function onSwitch(id: string) {
  store.requestSwitchVersion(id)
}

function onUpdateActive() {
  if (!store.activeVersionId || !store.activeVersionDirty) return
  store.updateActiveVersion()
  showToast({ type: 'success', title: '已保存', description: `当前修改已写入版本「${store.activeVersionName}」` })
}

async function onSaveAs() {
  const defaultName = store.targetRole || `版本 ${store.versions.length + 1}`
  const name = await showPrompt({
    title: '存为新版本',
    description: '输入版本名称（建议带上目标岗位，如：飞鹤 · Agent Harness 版）',
    defaultValue: defaultName,
    placeholder: '版本名称',
  })
  if (name == null) return
  const v = name.trim() || defaultName
  store.saveVersion(v)
  showToast({ type: 'success', title: '已保存新版本', description: v })
}
</script>

<style scoped>
.version-switcher-trigger {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  max-width: 190px;
  padding: 0 9px;
  border-radius: 9px;
  border: 1px solid var(--sidebar-border);
  background: rgba(255, 255, 255, 0.04);
  color: var(--sidebar-text);
  cursor: pointer;
  transition: background var(--transition-fast), border-color var(--transition-fast);
}
.version-switcher-trigger:hover,
.version-switcher-trigger[data-state='open'] {
  background: var(--sidebar-hover);
  border-color: rgba(255, 255, 255, 0.16);
}
.version-switcher-trigger.is-dirty {
  border-color: color-mix(in srgb, var(--color-warning, #f59e0b) 55%, transparent);
}
.version-switcher-label {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  min-width: 0;
  line-height: 1.15;
}
.version-switcher-eyebrow {
  font-size: 9px;
  letter-spacing: 0.04em;
  color: var(--sidebar-muted);
}
.version-switcher-name {
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 600;
}
.version-switcher-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--color-warning, #f59e0b);
  flex-shrink: 0;
}
.version-switcher-chevron {
  flex-shrink: 0;
  color: var(--sidebar-muted);
}
@media (max-width: 1350px) {
  .version-switcher-eyebrow { display: none; }
  .version-switcher-trigger { height: 30px; max-width: 150px; }
  .version-switcher-name { max-width: 100px; }
}
@media (max-width: 1040px) {
  .version-switcher-trigger { max-width: 132px; padding: 0 7px; }
  .version-switcher-name { max-width: 80px; }
}
</style>
