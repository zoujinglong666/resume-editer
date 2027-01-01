import { reactive } from 'vue'

export const RESUME_STATE_KEY = 'resume-editor-data'
const LOCAL_UPDATED_KEY = 'resume-editor-data:local-updated-at'
const SAVE_DEBOUNCE_MS = 180

export const dbStatus = reactive({
  /** 后端 SQLite 接口是否可用 */
  available: false,
  /** 最近一次写库是否成功 */
  connected: false,
  saving: false,
  lastSyncedAt: '',
  error: '',
})

let pendingPayload: string | null = null
let saveTimer: ReturnType<typeof setTimeout> | null = null
let savingPromise: Promise<void> | null = null

function localGet(key: string): string | null {
  try { return window.localStorage.getItem(key) } catch { return null }
}
function localSet(key: string, value: string) {
  try { window.localStorage.setItem(key, value) } catch { /* ignore quota/private mode */ }
}
function localRemove(key: string) {
  try { window.localStorage.removeItem(key) } catch { /* ignore */ }
}

async function saveStateToDb(payload: string): Promise<void> {
  try {
    const res = await fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ payload }),
      keepalive: true,
    })
    const contentType = res.headers.get('content-type') || ''
    if (!res.ok || !contentType.includes('application/json')) {
      throw new Error(`HTTP ${res.status}`)
    }
    const data = await res.json()
    dbStatus.available = true
    dbStatus.connected = true
    dbStatus.saving = false
    dbStatus.error = ''
    dbStatus.lastSyncedAt = data.updatedAt || new Date().toISOString()
    localSet(LOCAL_UPDATED_KEY, String(Date.now()))
  } catch (err) {
    dbStatus.saving = false
    dbStatus.connected = false
    dbStatus.error = err instanceof Error ? err.message : String(err)
  }
}

function flushPending() {
  if (!pendingPayload) return
  const payload = pendingPayload
  pendingPayload = null
  dbStatus.saving = true
  savingPromise = saveStateToDb(payload)
}

function scheduleSave(payload: string) {
  pendingPayload = payload
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    flushPending()
  }, SAVE_DEBOUNCE_MS)
}

/** Pinia persistedstate 的 storage：先同步写 localStorage 缓存，再异步写 SQLite 数据库 */
export const dbStorage: Storage = {
  getItem(key: string): string | null {
    return localGet(key)
  },
  setItem(key: string, value: string) {
    localSet(key, value)
    if (key !== RESUME_STATE_KEY) return
    localSet(LOCAL_UPDATED_KEY, String(Date.now()))
    scheduleSave(value)
  },
  removeItem(key: string) {
    localRemove(key)
    if (key === RESUME_STATE_KEY) localRemove(LOCAL_UPDATED_KEY)
  },
  clear() { /* 不清理其他应用数据 */ },
  key() { return null },
  get length() { return 0 },
}

/**
 * 启动时读取 SQLite 状态：
 * - 数据库有数据且比本地缓存新（或本地缓存为空）→ 用数据库覆盖本地缓存，随后 Pinia 初始化会自动 hydrate。
 * - 数据库为空、本地缓存有数据 → 把本地数据迁移写入数据库。
 * - 本地缓存比数据库新（例如之前离线编辑未同步）→ 把本地数据推送进数据库。
 */
export async function initLocalDb(): Promise<void> {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 2000)
    const res = await fetch('/api/state', {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    }).finally(() => clearTimeout(timer))
    const contentType = res.headers.get('content-type') || ''
    if (!res.ok || !contentType.includes('application/json')) {
      throw new Error(`HTTP ${res.status}`)
    }
    const remote = await res.json()
    dbStatus.available = true
    dbStatus.connected = true

    const localRaw = localGet(RESUME_STATE_KEY)
    const localMark = Number(localGet(LOCAL_UPDATED_KEY) || 0)
    const remoteTime = Date.parse(remote.updatedAt || '') || 0

    if (remote.exists && remote.payload) {
      dbStatus.lastSyncedAt = remote.updatedAt || ''
      const shouldUseRemote = !localRaw || (!localMark && remoteTime > 0) || remoteTime > localMark
      if (shouldUseRemote) {
        localSet(RESUME_STATE_KEY, remote.payload)
        localSet(LOCAL_UPDATED_KEY, String(remoteTime || Date.now()))
      } else if (localRaw && localMark > remoteTime) {
        // 本地缓存更新：补写数据库
        await saveStateToDb(localRaw)
      }
    } else if (localRaw) {
      // 首次启用数据库：把已有 localStorage 数据迁移进去
      await saveStateToDb(localRaw)
    }
  } catch (err) {
    dbStatus.available = false
    dbStatus.connected = false
    dbStatus.error = err instanceof Error ? err.message : String(err)
  }
}

export function restoreLocalStatePayload(payload: string) {
  localSet(RESUME_STATE_KEY, payload)
  localSet(LOCAL_UPDATED_KEY, String(Date.now()))
}

/** 立即把待写入数据刷到数据库（页面隐藏/关闭时调用 keepalive） */
export function flushLocalDb() {
  if (saveTimer) {
    clearTimeout(saveTimer)
    saveTimer = null
  }
  flushPending()
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushLocalDb)
  window.addEventListener('beforeunload', flushLocalDb)
  window.addEventListener('online', () => {
    const raw = localGet(RESUME_STATE_KEY)
    if (raw && !dbStatus.connected) scheduleSave(raw)
  })
}

export function waitForLocalDbSave(): Promise<void> {
  return savingPromise ?? Promise.resolve()
}
