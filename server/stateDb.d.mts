export interface StateRow {
  exists: boolean
  payload?: string
  updatedAt?: string
  revision?: number
}

export interface StateHistoryRow {
  id: number
  payload: string
  savedAt: string
}

export interface StateDb {
  getState(key: string): StateRow
  putState(key: string, payload: string): StateRow
  getHistory(key: string, limit?: number): StateHistoryRow[]
  close(): void
}

export function openStateDb(dbPath: string): StateDb
