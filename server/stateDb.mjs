import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

const HISTORY_LIMIT = 30

export function openStateDb(dbPath) {
  mkdirSync(dirname(dbPath), { recursive: true })
  const db = new DatabaseSync(dbPath)
  db.exec('PRAGMA journal_mode = WAL;')
  db.exec('PRAGMA synchronous = NORMAL;')
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_state (
      key TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      revision INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS app_state_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT NOT NULL,
      payload TEXT NOT NULL,
      saved_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_app_state_history_key ON app_state_history(key, id DESC);
  `)

  const getStmt = db.prepare('SELECT key, payload, updated_at, revision FROM app_state WHERE key = ?')
  const upsertStmt = db.prepare(`
    INSERT INTO app_state (key, payload, updated_at, revision)
    VALUES (?, ?, ?, 1)
    ON CONFLICT(key) DO UPDATE SET
      payload = excluded.payload,
      updated_at = excluded.updated_at,
      revision = app_state.revision + 1
  `)
  const insertHistoryStmt = db.prepare(
    'INSERT INTO app_state_history (key, payload, saved_at) VALUES (?, ?, ?)'
  )
  const pruneHistoryStmt = db.prepare(`
    DELETE FROM app_state_history
    WHERE key = ? AND id NOT IN (
      SELECT id FROM app_state_history WHERE key = ? ORDER BY id DESC LIMIT ?
    )
  `)

  return {
    getState(key) {
      const row = getStmt.get(key)
      if (!row) return { exists: false }
      return {
        exists: true,
        payload: row.payload,
        updatedAt: row.updated_at,
        revision: Number(row.revision),
      }
    },
    putState(key, payload) {
      const now = new Date().toISOString()
      db.exec('BEGIN IMMEDIATE')
      try {
        upsertStmt.run(key, payload, now)
        insertHistoryStmt.run(key, payload, now)
        pruneHistoryStmt.run(key, key, HISTORY_LIMIT)
        db.exec('COMMIT')
      } catch (err) {
        db.exec('ROLLBACK')
        throw err
      }
      const row = getStmt.get(key)
      return {
        exists: true,
        updatedAt: row?.updated_at ?? now,
        revision: Number(row?.revision ?? 1),
      }
    },
    getHistory(key, limit = HISTORY_LIMIT) {
      const safeLimit = Math.max(1, Math.min(100, Number(limit) || HISTORY_LIMIT))
      const rows = db.prepare(
        'SELECT id, payload, saved_at FROM app_state_history WHERE key = ? ORDER BY id DESC LIMIT ?'
      ).all(key, safeLimit)
      return rows.map(r => ({ id: Number(r.id), payload: r.payload, savedAt: r.saved_at }))
    },
    close() {
      db.close()
    },
  }
}
