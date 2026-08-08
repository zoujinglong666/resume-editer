import { ref, watch } from 'vue'
import { useResumeStore } from '../stores/resume'

export interface Snapshot {
  id: string
  name: string
  timestamp: string
  moduleCount: number
  charCount: number
  data: string // JSON stringified ResumeData
  auto?: boolean
}

const SNAPSHOTS_KEY = 'resume-editor-snapshots'
const AUTO_SNAPSHOT_KEY = 'resume-editor-auto-snapshot'
const MAX_SNAPSHOTS = 20
const AUTO_MIN_INTERVAL = 60 * 1000 // 自动快照最小间隔：60 秒
const FLUSH_COOLDOWN = 5000 // 兜底刷新冷却，避免隐藏/关闭事件重复触发

// ===== 共享单例状态（跨组件一致）=====
const snapshots = ref<Snapshot[]>([])
const autoSnapshot = ref(false)
let lastAutoAt = 0
let lastFlushAt = 0
let editTimer: ReturnType<typeof setTimeout> | null = null
let initialized = false
let guardInstalled = false

function loadSnapshots() {
  try {
    const raw = localStorage.getItem(SNAPSHOTS_KEY)
    snapshots.value = raw ? (JSON.parse(raw) as Snapshot[]) : []
  } catch {
    snapshots.value = []
  }
}

function persist() {
  try {
    localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(snapshots.value))
  } catch {
    /* 忽略持久化失败（隐私模式 / 配额超限）*/
  }
}

export function useSnapshots() {
  const store = useResumeStore()

  function init() {
    if (initialized) return
    initialized = true
    loadSnapshots()
    try {
      // 新用户（从未设置过）默认开启自动保存；已显式关闭过的用户保持关闭
      const v = localStorage.getItem(AUTO_SNAPSHOT_KEY)
      autoSnapshot.value = v === null ? true : v === '1'
    } catch {
      autoSnapshot.value = false
    }
  }

  // 保存一份快照（auto=true 为自动生成）
  function saveSnapshot(name?: string, auto = false) {
    const data = store.exportData()
    const now = Date.now()
    const snap: Snapshot = {
      id: `snap_${now}`,
      name: name?.trim() || '',
      timestamp: new Date().toISOString(),
      moduleCount: data.modules.length,
      charCount: store.charCount,
      data: JSON.stringify(data),
      auto,
    }
    snapshots.value.unshift(snap)
    // 上限 20：超出时优先淘汰最旧的自动快照，尽量保留手动快照
    while (snapshots.value.length > MAX_SNAPSHOTS) {
      const oldestAutoIdx = snapshots.value
        .map((s, i) => ({ s, i }))
        .filter(({ s }) => s.auto)
        .pop()?.i
      if (oldestAutoIdx !== undefined) snapshots.value.splice(oldestAutoIdx, 1)
      else snapshots.value.pop()
    }
    persist()
    if (auto) lastAutoAt = now
  }

  function setAuto(v: boolean) {
    autoSnapshot.value = v
    try {
      localStorage.setItem(AUTO_SNAPSHOT_KEY, v ? '1' : '0')
    } catch {
      /* 忽略 */
    }
    if (v) lastAutoAt = 0 // 开启后立即允许生成首个快照
  }

  function deleteSnapshot(id: string) {
    snapshots.value = snapshots.value.filter((s) => s.id !== id)
    persist()
  }

  function restoreSnapshot(id: string): boolean {
    const snap = snapshots.value.find((s) => s.id === id)
    if (!snap) return false
    try {
      store.importData(JSON.parse(snap.data) as any)
      return true
    } catch {
      return false
    }
  }

  // 全局兜底：内容变更后防抖自动存档 + 页面隐藏/关闭时强制保存，确保数据不丢失
  function installGlobalGuard() {
    if (guardInstalled) return
    guardInstalled = true
    init()

    // 1) 自动快照：内容变更后延迟触发，且满足最小间隔（避免频繁写入）
    watch(
      () => [store.config, store.avatar, store.modules],
      () => {
        if (!autoSnapshot.value) return
        if (editTimer) clearTimeout(editTimer)
        editTimer = setTimeout(() => {
          if (Date.now() - lastAutoAt >= AUTO_MIN_INTERVAL) saveSnapshot(undefined, true)
        }, 1500)
      },
      { deep: true }
    )

    // 2) 页面隐藏/关闭：强制刷新主数据持久化 + 留存最终快照
    const flush = () => {
      const now = Date.now()
      if (now - lastFlushAt < FLUSH_COOLDOWN) return
      lastFlushAt = now
      // 即便主持久化异常，也尽量把主数据再落一次盘
      try {
        ;(store as any).$persist?.()
      } catch {
        /* 忽略 */
      }
      store.saveStatus = 'saved'
      // 开启自动保存时，关闭前留存一份最终状态快照
      if (autoSnapshot.value) saveSnapshot(undefined, true)
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
  }

  return {
    snapshots,
    autoSnapshot,
    init,
    saveSnapshot,
    deleteSnapshot,
    restoreSnapshot,
    setAuto,
    installGlobalGuard,
  }
}
