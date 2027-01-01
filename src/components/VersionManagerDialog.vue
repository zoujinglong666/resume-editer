<template>
  <div v-if="open" class="vm-overlay" @click.self="close">
    <div class="vm-dialog" role="dialog" aria-modal="true" aria-label="岗位版本管理">
      <header class="vm-head">
        <div>
          <h2 class="vm-title">岗位版本管理</h2>
          <p class="vm-sub">每份简历绑定一个目标岗位与 JD；投不同岗位时切换版本，内容互不改写。</p>
        </div>
        <div class="vm-head-actions">
          <button type="button" class="vm-btn" @click="openHistory">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>
            历史快照
          </button>
          <button type="button" class="vm-btn vm-btn--primary" @click="openCreate">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
            按 JD 新建版本
          </button>
          <button type="button" class="vm-close" aria-label="关闭" @click="close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
      </header>

      <div class="vm-body">
        <aside class="vm-list">
          <div class="vm-list-head">
            <span>全部版本</span>
            <span class="vm-count">{{ filteredVersions.length }} / {{ store.versions.length }}</span>
          </div>
          <div v-if="store.versions.length" class="vm-list-tools">
            <input
              v-model="searchQuery"
              type="search"
              class="vm-search"
              placeholder="搜索版本名 / 目标岗位 / JD"
              aria-label="搜索版本"
            />
            <button
              type="button"
              class="vm-sort-btn"
              :title="sortMode === 'updated' ? '当前按更新时间排序，点击按名称排序' : '当前按名称排序，点击按更新时间排序'"
              @click="sortMode = sortMode === 'updated' ? 'name' : 'updated'"
            >{{ sortMode === 'updated' ? '最近更新' : '按名称' }}</button>
          </div>
          <div class="vm-list-scroll">
            <button
              v-for="ver in filteredVersions"
              :key="ver.id"
              type="button"
              class="vm-item"
              :class="{ active: ver.id === selectedId, current: ver.id === store.activeVersionId }"
              @click="selectVersion(ver.id)"
            >
              <div class="vm-item-top">
                <span class="vm-item-name">{{ ver.name }}</span>
                <span v-if="ver.id === store.activeVersionId" class="vm-badge">当前</span>
              </div>
              <div class="vm-item-meta">
                <span class="vm-item-role">{{ ver.targetRole || '未关联岗位' }}</span>
                <span v-if="ver.jdMatch" class="vm-score">{{ ver.jdMatch.score }} 分</span>
                <span v-else-if="ver.jobDescription" class="vm-tag">已关联 JD</span>
              </div>
              <div class="vm-item-sub">
                更新 {{ formatDate(ver.updatedAt) }}
                <span v-if="ver.id === store.activeVersionId && store.activeVersionDirty" class="vm-dirty" title="草稿已自动保存，但版本快照尚未更新"> · 版本待更新</span>
              </div>
            </button>
            <div v-if="!store.versions.length" class="vm-list-empty">
              <p>还没有岗位版本。按目标岗位和 JD 保存一份快照，投不同岗位时一键切换。</p>
              <button type="button" class="vm-btn vm-btn--primary vm-btn--small" @click="openCreate">
                ＋ 创建第一份版本
              </button>
            </div>
            <div v-else-if="!filteredVersions.length" class="vm-list-empty">
              <p>没有匹配「{{ searchQuery }}」的版本。</p>
              <button type="button" class="vm-btn vm-btn--small" @click="searchQuery = ''">清空搜索</button>
            </div>
          </div>
        </aside>

        <section class="vm-detail">
          <!-- 历史快照恢复 -->
          <template v-if="historyOpen">
            <div class="vm-detail-head">
              <div>
                <h3>历史快照</h3>
                <p>来自本地 SQLite 自动保存记录（最近 30 次）。恢复会覆盖当前草稿，但不会删除版本。</p>
              </div>
              <button type="button" class="vm-btn vm-btn--small" @click="historyOpen = false">返回版本</button>
            </div>
            <div v-if="historyLoading" class="vm-history-empty">正在读取历史快照…</div>
            <div v-else-if="historyError" class="vm-history-empty">
              {{ historyError }}
            </div>
            <div v-else-if="!historyList.length" class="vm-history-empty">
              还没有历史快照。
            </div>
            <div v-else class="vm-history-list">
              <div v-for="item in historyList" :key="item.id" class="vm-history-item">
                <div class="vm-history-info">
                  <strong>#{{ item.id }} · {{ formatDate(item.savedAt) }}</strong>
                  <span>{{ Math.round(item.payload.length / 1024) }} KB · 自动保存</span>
                </div>
                <button type="button" class="vm-btn vm-btn--small" @click="handleRestoreHistory(item)">
                  恢复此快照
                </button>
              </div>
            </div>
          </template>

          <!-- 新建版本 -->
          <template v-else-if="creating">
            <div class="vm-detail-head">
              <div>
                <h3>按 JD 新建版本</h3>
                <p>基于当前编辑中的简历内容创建快照，并绑定新的目标岗位与 JD。</p>
              </div>
            </div>

            <div class="vm-form">
              <div class="vm-row-2">
                <label class="vm-field">
                  <span>版本名称</span>
                  <input v-model="form.name" type="text" placeholder="如：飞鹤 · Agent Harness 版" />
                </label>
                <label class="vm-field">
                  <span>目标岗位</span>
                  <input v-model="form.targetRole" type="text" placeholder="如：高级 AI Agent 应用开发工程师" />
                </label>
              </div>
              <label class="vm-field">
                <span>职位描述（JD） <em class="vm-optional">可选</em></span>
                <textarea v-model="form.jobDescription" rows="9" placeholder="粘贴该岗位的 JD 原文，后续在 AI 助手做匹配度分析与 JD 优化时会自动使用…" />
                <small class="vm-hint">{{ form.jobDescription.trim().length }} 字 · 只保存在本机浏览器</small>
              </label>
            </div>

            <div class="vm-actions">
              <button type="button" class="vm-btn vm-btn--primary" @click="submitCreate(true)">创建并切换</button>
              <button type="button" class="vm-btn" @click="submitCreate(false)">仅创建</button>
              <button type="button" class="vm-btn vm-btn--ghost" @click="creating = false">取消</button>
            </div>
          </template>

          <!-- 版本详情 -->
          <template v-else-if="selectedVersion">
            <div class="vm-detail-head">
              <div>
                <h3>{{ selectedVersion.name }}</h3>
                <p>创建于 {{ formatDate(selectedVersion.createdAt) }} · 最近更新 {{ formatDate(selectedVersion.updatedAt) }}</p>
              </div>
              <span v-if="selectedVersion.id === store.activeVersionId" class="vm-current-pill">当前激活</span>
            </div>

            <div v-if="selectedVersion.id === store.activeVersionId && store.activeVersionDirty" class="vm-warning">
              草稿已自动保存，但版本快照尚未更新。完成编辑后点击「用当前简历更新此版本」保存；切换前也会提示。
            </div>

            <div class="vm-form">
              <div class="vm-row-2">
                <label class="vm-field">
                  <span>版本名称</span>
                  <input v-model="draft.name" type="text" placeholder="版本名称" />
                </label>
                <label class="vm-field">
                  <span>目标岗位</span>
                  <input v-model="draft.targetRole" type="text" placeholder="目标岗位（可选）" />
                </label>
              </div>
              <label class="vm-field">
                <span>职位描述（JD）</span>
                <textarea v-model="draft.jobDescription" rows="8" placeholder="粘贴该岗位的 JD 原文，保存后绑定到此版本…" />
                <small class="vm-hint">
                  {{ draft.jobDescription.trim().length }} 字 · 修改 JD 后原匹配分析会失效，需在 AI 助手重新分析
                </small>
              </label>
            </div>

            <div class="vm-actions">
              <button
                type="button"
                class="vm-btn vm-btn--primary"
                :disabled="!draftDirty"
                @click="handleSaveMeta"
              >保存版本信息</button>

              <button
                v-if="selectedVersion.id !== store.activeVersionId"
                type="button"
                class="vm-btn vm-btn--primary-outline"
                @click="handleSwitch(selectedVersion.id)"
              >切换到此版本</button>
              <button
                v-else
                type="button"
                class="vm-btn"
                :disabled="!store.activeVersionDirty"
                @click="handleUpdateActive"
              >用当前简历更新此版本</button>

              <button type="button" class="vm-btn" @click="handleDuplicate">复制为新版本</button>
              <button type="button" class="vm-btn" @click="handleExport">导出 JSON</button>
              <button type="button" class="vm-btn vm-btn--danger" @click="handleDelete">删除</button>
            </div>

            <!-- JD 匹配结果 -->
            <div v-if="selectedVersion.jdMatch" class="vm-match">
              <div class="vm-match-head">
                <span class="vm-match-title">JD 匹配分析</span>
                <span class="vm-match-score" :style="{ color: scoreColor(selectedVersion.jdMatch.score) }">
                  {{ selectedVersion.jdMatch.score }} 分
                </span>
                <span v-if="selectedVersion.jdMatch.analyzedAt" class="vm-match-time">
                  {{ formatDate(selectedVersion.jdMatch.analyzedAt) }}
                </span>
              </div>
              <div v-if="selectedVersion.jdMatch.matched?.length" class="vm-match-block">
                <strong>已匹配</strong>
                <ul><li v-for="(s, i) in selectedVersion.jdMatch.matched" :key="i">{{ s }}</li></ul>
              </div>
              <div v-if="selectedVersion.jdMatch.missing?.length" class="vm-match-block vm-match-block--warn">
                <strong>缺失 / 偏弱</strong>
                <ul><li v-for="(s, i) in selectedVersion.jdMatch.missing" :key="i">{{ s }}</li></ul>
              </div>
              <div v-if="selectedVersion.jdMatch.suggestions?.length" class="vm-match-block">
                <strong>改进建议</strong>
                <ul><li v-for="(s, i) in selectedVersion.jdMatch.suggestions" :key="i">{{ s }}</li></ul>
              </div>
            </div>
            <div v-else class="vm-match vm-match--empty">
              <div>
                <strong>尚未分析这个版本的 JD 匹配度</strong>
                <p>在 AI 助手的「JD 匹配度」里分析后，结果会自动保存到这个版本。</p>
              </div>
              <button type="button" class="vm-btn vm-btn--small" @click="handleSwitchAndAnalyze(selectedVersion.id)">
                {{ selectedVersion.id === store.activeVersionId ? '去 AI 助手分析' : '切换并去 AI 分析' }}
              </button>
            </div>
          </template>

          <div v-else class="vm-empty-detail">
            <p>选择左侧版本查看详情，或点击「按 JD 新建版本」。</p>
          </div>
        </section>
      </div>
    </div>

    <UnsavedChangesDialog
      :open="!!pendingDraftAction"
      title="有未保存的版本信息修改"
      :description="draftLeaveDescription"
      cancel-text="继续编辑"
      discard-text="放弃修改并关闭"
      save-text="保存并关闭"
      @cancel="cancelDraftLeave"
      @discard="confirmDraftLeave(false)"
      @save="confirmDraftLeave(true)"
      @update:open="onDraftDialogOpenChange"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useResumeStore } from '../stores/resume'
import { showConfirm, showPrompt } from '../utils/confirm'
import { showToast } from '../utils/toast'
import { restoreLocalStatePayload } from '../utils/localDb'
import UnsavedChangesDialog from './UnsavedChangesDialog.vue'
import type { ResumeVersion } from '../types'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits(['update:open'])
const store = useResumeStore()

const selectedId = ref<string | null>(null)
const creating = ref(false)
const form = ref({ name: '', targetRole: '', jobDescription: '' })
const draft = ref({ name: '', targetRole: '', jobDescription: '' })

const searchQuery = ref('')
const sortMode = ref<'updated' | 'name'>('updated')
const historyOpen = ref(false)
const historyLoading = ref(false)
const historyError = ref('')
const historyList = ref<Array<{ id: number; savedAt: string; payload: string }>>([])
type DraftAction = { kind: 'close' } | { kind: 'select'; id: string } | { kind: 'create' }
const pendingDraftAction = ref<DraftAction | null>(null)

const selectedVersion = computed(() => store.versions.find(v => v.id === selectedId.value) ?? null)

const filteredVersions = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const list = store.versions.filter(v => {
    if (!q) return true
    return [v.name, v.targetRole || '', v.jobDescription || ''].some(text => text.toLowerCase().includes(q))
  })
  return [...list].sort((a, b) => {
    if (sortMode.value === 'name') return a.name.localeCompare(b.name, 'zh-CN')
    return Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
  })
})

const draftLeaveDescription = computed(() => {
  const action = pendingDraftAction.value
  if (!action) return ''
  const target = action.kind === 'select'
    ? `切换到「${store.versions.find(v => v.id === action.id)?.name || '另一个版本'}」并查看详情`
    : action.kind === 'create'
      ? '新建版本'
      : '关闭版本管理器'
  return `当前版本「${selectedVersion.value?.name || '未命名版本'}」的信息修改还没有保存。${target}前请选择保存或放弃本次修改。`
})

const draftDirty = computed(() => {
  const v = selectedVersion.value
  if (!v) return false
  return draft.value.name.trim() !== v.name
    || draft.value.targetRole !== (v.targetRole ?? '')
    || draft.value.jobDescription !== (v.jobDescription ?? '')
})

function syncDraft(v: ResumeVersion | null) {
  draft.value = {
    name: v?.name ?? '',
    targetRole: v?.targetRole ?? '',
    jobDescription: v?.jobDescription ?? '',
  }
}

function applySelectVersion(id: string) {
  creating.value = false
  historyOpen.value = false
  selectedId.value = id
  syncDraft(store.versions.find(v => v.id === id) ?? null)
}

function selectVersion(id: string) {
  if (id === selectedId.value && !creating.value) return
  if (draftDirty.value) {
    pendingDraftAction.value = { kind: 'select', id }
    return
  }
  applySelectVersion(id)
}

function applyClose() {
  emit('update:open', false)
}

function close() {
  if (draftDirty.value) {
    pendingDraftAction.value = { kind: 'close' }
    return
  }
  applyClose()
}

function applyOpenCreate() {
  creating.value = true
  historyOpen.value = false
  form.value = {
    name: '',
    targetRole: store.targetRole || '',
    jobDescription: '',
  }
}

function openCreate() {
  if (draftDirty.value) {
    pendingDraftAction.value = { kind: 'create' }
    return
  }
  applyOpenCreate()
}

function cancelDraftLeave() {
  pendingDraftAction.value = null
}

function confirmDraftLeave(save: boolean) {
  const action = pendingDraftAction.value
  pendingDraftAction.value = null
  if (!action) return
  if (save && draftDirty.value) handleSaveMeta()
  if (action.kind === 'select') applySelectVersion(action.id)
  else if (action.kind === 'create') applyOpenCreate()
  else applyClose()
}

function onDraftDialogOpenChange(openState: boolean) {
  if (!openState) cancelDraftLeave()
}

async function openHistory() {
  historyOpen.value = true
  creating.value = false
  historyLoading.value = true
  historyError.value = ''
  try {
    const res = await fetch('/api/state/history?limit=10', { headers: { Accept: 'application/json' } })
    const contentType = res.headers.get('content-type') || ''
    if (!res.ok || !contentType.includes('application/json')) throw new Error('本地数据库不可用')
    const data = await res.json()
    historyList.value = Array.isArray(data.history) ? data.history : []
  } catch (err) {
    historyList.value = []
    historyError.value = err instanceof Error ? `读取历史失败：${err.message}` : '读取历史失败'
  } finally {
    historyLoading.value = false
  }
}

async function handleRestoreHistory(item: { id: number; savedAt: string; payload: string }) {
  const ok = await showConfirm({
    title: `恢复历史快照 #${item.id}`,
    description: `将恢复到 ${formatDate(item.savedAt)} 的草稿状态。当前未保存的编辑会被覆盖，版本列表保留，请确认。`,
    confirmText: '恢复并重载',
    cancelText: '取消',
  })
  if (!ok) return
  try {
    // 校验快照是合法状态 JSON
    JSON.parse(item.payload)
    restoreLocalStatePayload(item.payload)
    location.reload()
  } catch {
    showToast({ type: 'error', title: '快照损坏', description: '该快照无法解析，未执行恢复' })
  }
}

function submitCreate(activate: boolean) {
  const role = form.value.targetRole.trim()
  const name = form.value.name.trim() || role || `版本 ${store.versions.length + 1}`
  const id = store.createVersionWithJd({
    name,
    targetRole: role,
    jobDescription: form.value.jobDescription,
    activate,
  })
  creating.value = false
  selectedId.value = id
  syncDraft(store.versions.find(v => v.id === id) ?? null)
  showToast({
    type: 'success',
    title: activate ? '已创建并切换版本' : '已创建版本',
    description: name,
  })
  if (activate) close()
}

function handleSwitch(id: string) {
  if (id === store.activeVersionId) return
  store.requestSwitchVersion(id)
  if (!store.pendingSwitchVersionId) close()
}

function handleUpdateActive() {
  if (!store.activeVersionId || !store.activeVersionDirty) return
  store.updateActiveVersion()
  syncDraft(selectedVersion.value)
  showToast({ type: 'success', title: '已更新当前版本', description: store.activeVersionName })
}

function handleSaveMeta() {
  const v = selectedVersion.value
  if (!v) return
  const jdBefore = v.jobDescription ?? ''
  const jdChanged = draft.value.jobDescription !== jdBefore
  store.updateVersionMeta(v.id, {
    name: draft.value.name,
    targetRole: draft.value.targetRole,
    jobDescription: draft.value.jobDescription,
  })
  syncDraft(store.versions.find(x => x.id === v.id) ?? null)
  showToast({
    type: 'success',
    title: '版本信息已保存',
    description: jdChanged ? 'JD 已更新，原匹配分析已清除，请重新分析' : undefined,
  })
}

async function handleDuplicate() {
  const v = selectedVersion.value
  if (!v) return
  const name = await showPrompt({
    title: '复制为新版本',
    description: '基于该版本的简历内容与 JD 复制一份，可继续针对新岗位修改。',
    defaultValue: `${v.name} 副本`,
    placeholder: '新版本名称',
  })
  if (name == null) return
  const newId = store.duplicateVersion(v.id, name)
  if (!newId) return
  selectVersion(newId)
  showToast({ type: 'success', title: '已复制为新版本', description: name.trim() || `${v.name} 副本` })
}

async function handleDelete() {
  const v = selectedVersion.value
  if (!v) return
  const ok = await showConfirm({
    title: '删除版本',
    description: `确定删除「${v.name}」？该操作不可恢复，其他版本不受影响。`,
    confirmText: '删除',
    cancelText: '取消',
  })
  if (!ok) return
  const idx = store.versions.findIndex(x => x.id === v.id)
  store.deleteVersion(v.id)
  const remaining = store.versions
  if (remaining.length) {
    const next = remaining[Math.min(idx, remaining.length - 1)]
    selectVersion(next.id)
  } else {
    selectedId.value = null
    syncDraft(null)
  }
  showToast({ type: 'success', title: '已删除版本', description: v.name })
}

function handleExport() {
  const v = selectedVersion.value
  if (!v) return
  const payload = {
    ...v.data,
    meta: { ...v.data.meta, lastSaved: v.updatedAt },
    targetRole: v.targetRole ?? '',
    jobDescription: v.jobDescription ?? '',
    jdMatch: v.jdMatch ?? null,
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const safeName = v.name.replace(/[\\/:*?"<>|]/g, '_')
  const ymd = new Date().toISOString().slice(0, 10)
  a.href = url
  a.download = `简历版本-${safeName}-${ymd}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  showToast({ type: 'success', title: '已导出 JSON', description: v.name })
}

function handleSwitchAndAnalyze(id: string) {
  store.requestAiTab = 'jd'
  store.requestOpenAiPanel = true
  store.requestSwitchVersion(id)
  if (!store.pendingSwitchVersionId) close()
}

function scoreColor(score: number): string {
  if (score >= 80) return '#10b981'
  if (score >= 60) return '#3b82f6'
  if (score >= 40) return '#f59e0b'
  return '#ef4444'
}

function formatDate(iso?: string): string {
  if (!iso) return ''
  try {
    const d = new Date(iso)
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    const hh = String(d.getHours()).padStart(2, '0')
    const mi = String(d.getMinutes()).padStart(2, '0')
    return `${d.getFullYear()}-${mm}-${dd} ${hh}:${mi}`
  } catch {
    return ''
  }
}

watch(() => props.open, (isOpen) => {
  if (!isOpen) return
  const initial = store.activeVersionId || store.versions[0]?.id || null
  selectedId.value = initial
  creating.value = false
  historyOpen.value = false
  searchQuery.value = ''
  pendingDraftAction.value = null
  syncDraft(store.versions.find(v => v.id === initial) ?? null)
})
</script>

<style scoped>
.vm-overlay {
  position: fixed;
  inset: 0;
  z-index: 2500;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 22px;
  background: rgba(13, 22, 28, 0.55);
  backdrop-filter: blur(4px);
  animation: vm-fade 0.16s ease-out;
}
@keyframes vm-fade { from { opacity: 0 } to { opacity: 1 } }
.vm-dialog {
  width: min(1060px, 100%);
  height: min(720px, 90vh);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--surface-color);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-lg);
  animation: vm-pop 0.18s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes vm-pop { from { opacity: 0; transform: translateY(8px) scale(0.985) } to { opacity: 1; transform: none } }

.vm-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 22px 16px;
  border-bottom: 1px solid var(--hairline);
  flex-shrink: 0;
}
.vm-title {
  margin: 0;
  font-size: 19px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--text-primary);
}
.vm-sub {
  margin: 5px 0 0;
  font-size: 12.5px;
  color: var(--text-secondary);
}
.vm-head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.vm-close {
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 9px;
  border: 1px solid var(--hairline);
  background: var(--surface-color);
  color: var(--text-secondary);
  cursor: pointer;
}
.vm-close:hover { background: var(--surface-sunken); }

.vm-body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 310px minmax(0, 1fr);
}
.vm-list {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-right: 1px solid var(--hairline);
  background: var(--surface-sunken);
}
.vm-list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px 8px;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--text-secondary);
}
.vm-count {
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--surface-color);
  border: 1px solid var(--hairline);
  font-family: var(--font-mono);
  font-size: 11px;
}
.vm-list-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.vm-list-tools {
  display: flex;
  gap: 6px;
  padding: 0 10px 8px;
}
.vm-search {
  flex: 1;
  min-width: 0;
  padding: 6px 8px;
  font-size: 11.5px;
  color: var(--text-primary);
  background: var(--surface-color);
  border: 1px solid var(--hairline);
  border-radius: 7px;
  outline: none;
}
.vm-search:focus {
  border-color: var(--primary-400, #3bb9a4);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--primary-500) 10%, transparent);
}
.vm-sort-btn {
  flex-shrink: 0;
  padding: 6px 8px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
  background: var(--surface-color);
  border: 1px solid var(--hairline);
  border-radius: 7px;
  cursor: pointer;
}
.vm-sort-btn:hover {
  color: var(--primary-700, #0b5f51);
  border-color: var(--primary-300, #7fd0c3);
}
.vm-list-empty {
  padding: 18px 8px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-secondary);
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: flex-start;
}
.vm-list-empty p { margin: 0; }
.vm-history-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.vm-history-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunken);
}
.vm-history-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.vm-history-info strong {
  font-size: 12.5px;
  color: var(--text-primary);
}
.vm-history-info span {
  font-size: 11px;
  color: var(--text-secondary);
}
.vm-history-empty {
  padding: 28px 8px;
  font-size: 12.5px;
  color: var(--text-secondary);
}
.vm-item {
  width: 100%;
  text-align: left;
  padding: 11px 12px;
  border-radius: 11px;
  border: 1px solid transparent;
  background: transparent;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.vm-item:hover { background: color-mix(in srgb, var(--primary-500) 6%, transparent); }
.vm-item.active {
  background: var(--surface-color);
  border-color: var(--primary-300, #7fd0c3);
  box-shadow: 0 2px 8px color-mix(in srgb, var(--primary-500) 8%, transparent);
}
.vm-item-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.vm-item-name {
  font-size: 13px;
  font-weight: 700;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vm-badge {
  flex-shrink: 0;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--primary-700, #0b5f51);
  background: var(--primary-50, #eefaf7);
  border: 1px solid var(--primary-200, #bfe6df);
}
.vm-item-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 5px;
  min-width: 0;
}
.vm-item-role {
  font-size: 11.5px;
  color: var(--text-secondary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.vm-score {
  flex-shrink: 0;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--primary-700, #0b5f51);
  background: var(--primary-50, #eefaf7);
  border-radius: 999px;
  padding: 1px 6px;
}
.vm-tag {
  flex-shrink: 0;
  font-size: 10.5px;
  color: var(--text-secondary);
  background: var(--surface-color);
  border: 1px solid var(--hairline);
  border-radius: 999px;
  padding: 1px 6px;
}
.vm-item-sub {
  margin-top: 5px;
  font-size: 10.5px;
  color: var(--text-muted, #8a94a6);
}
.vm-dirty { color: var(--color-warning, #d97706); font-weight: 600; }

.vm-detail {
  min-width: 0;
  overflow-y: auto;
  padding: 18px 22px 24px;
}
.vm-detail-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.vm-detail-head h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: var(--text-primary);
}
.vm-detail-head p {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: var(--text-secondary);
}
.vm-current-pill {
  flex-shrink: 0;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  color: var(--primary-700, #0b5f51);
  background: var(--primary-50, #eefaf7);
  border: 1px solid var(--primary-200, #bfe6df);
}
.vm-warning {
  margin-bottom: 12px;
  padding: 9px 11px;
  border-radius: 9px;
  font-size: 12px;
  line-height: 1.5;
  color: #92400e;
  background: #fffbeb;
  border: 1px solid #fde68a;
}
.vm-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.vm-row-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 10px;
}
.vm-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}
.vm-field input,
.vm-field textarea {
  width: 100%;
  padding: 8px 10px;
  font-size: 13px;
  font-weight: 400;
  line-height: 1.55;
  color: var(--text-primary);
  background: var(--surface-color);
  border: 1px solid var(--hairline);
  border-radius: 9px;
  outline: none;
  resize: vertical;
  font-family: inherit;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.vm-field input:focus,
.vm-field textarea:focus {
  border-color: var(--primary-400, #3bb9a4);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary-500) 10%, transparent);
}
.vm-optional {
  font-style: normal;
  font-weight: 400;
  font-size: 10.5px;
  color: var(--text-muted, #8a94a6);
}
.vm-hint {
  font-size: 11px;
  font-weight: 400;
  color: var(--text-muted, #8a94a6);
}
.vm-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 14px;
}
.vm-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 8px 13px;
  border-radius: 9px;
  border: 1px solid var(--hairline);
  background: var(--surface-color);
  color: var(--text-secondary);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.vm-btn:hover:not(:disabled) {
  color: var(--primary-700, #0b5f51);
  border-color: var(--primary-300, #7fd0c3);
  background: var(--primary-50, #eefaf7);
}
.vm-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.vm-btn--primary {
  background: var(--primary-600, #0f7e6c);
  border-color: var(--primary-600, #0f7e6c);
  color: #fff;
}
.vm-btn--primary:hover:not(:disabled) {
  background: var(--primary-700, #0b5f51);
  border-color: var(--primary-700, #0b5f51);
  color: #fff;
}
.vm-btn--primary-outline {
  color: var(--primary-700, #0b5f51);
  border-color: var(--primary-300, #7fd0c3);
  background: var(--primary-50, #eefaf7);
}
.vm-btn--danger {
  color: var(--color-error, #dc2626);
  border-color: color-mix(in srgb, var(--color-error, #dc2626) 32%, var(--hairline));
  background: color-mix(in srgb, var(--color-error, #dc2626) 7%, var(--surface-color));
}
.vm-btn--danger:hover:not(:disabled) {
  color: var(--color-error, #dc2626);
  border-color: var(--color-error, #dc2626);
  background: color-mix(in srgb, var(--color-error, #dc2626) 12%, var(--surface-color));
}
.vm-btn--ghost {
  border-color: transparent;
  background: transparent;
}
.vm-btn--small {
  padding: 6px 10px;
  font-size: 12px;
  flex-shrink: 0;
}

.vm-match {
  margin-top: 18px;
  padding: 13px 14px;
  border-radius: 12px;
  border: 1px solid var(--hairline);
  background: var(--surface-sunken);
}
.vm-match-head {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-bottom: 8px;
}
.vm-match-title {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--text-primary);
}
.vm-match-score {
  font-size: 16px;
  font-weight: 800;
  font-family: var(--font-mono);
}
.vm-match-time {
  margin-left: auto;
  font-size: 10.5px;
  color: var(--text-muted, #8a94a6);
}
.vm-match-block {
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.55;
  color: var(--text-secondary);
}
.vm-match-block strong {
  display: block;
  margin-bottom: 3px;
  color: var(--text-primary);
  font-size: 11.5px;
}
.vm-match-block ul {
  margin: 0;
  padding-left: 17px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.vm-match-block--warn strong { color: #b45309; }
.vm-match--empty {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.vm-match--empty strong {
  display: block;
  font-size: 12.5px;
  color: var(--text-primary);
}
.vm-match--empty p {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: var(--text-secondary);
}
.vm-empty-detail,
.vm-empty-detail p {
  padding: 40px 0;
  text-align: center;
  font-size: 12.5px;
  color: var(--text-secondary);
}
@media (max-width: 760px) {
  .vm-overlay { padding: 10px; }
  .vm-dialog { height: 94vh; }
  .vm-body { grid-template-columns: 1fr; grid-template-rows: 200px minmax(0, 1fr); }
  .vm-list { border-right: none; border-bottom: 1px solid var(--hairline); }
  .vm-row-2 { grid-template-columns: 1fr; }
  .vm-head { padding: 15px 15px 12px; }
  .vm-title { font-size: 16px; }
  .vm-sub { display: none; }
  .vm-detail { padding: 14px 15px 18px; }
}
</style>
