const DEFAULT_KEY = 'resume-editor-data'
const MAX_BODY_BYTES = 5 * 1024 * 1024

function sendJson(res, status, data) {
  const body = JSON.stringify(data)
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(body)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', chunk => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new Error('payload too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

/**
 * Connect-style middleware for `/api/state` backed by SQLite.
 * GET    /api/state        -> latest saved state (or exists:false)
 * PUT    /api/state        -> save `{ payload }` (also accepts POST)
 * GET    /api/state/history?limit=10 -> recent snapshots for recovery
 * GET    /api/health       -> database health/info
 */
export function createStateApi(db, getDbPath = () => '') {
  return async function stateApi(req, res, next) {
    const url = new URL(req.url || '/', 'http://localhost')
    const pathname = url.pathname
    if (!pathname.startsWith('/api/state') && pathname !== '/api/health') {
      if (next) return next()
      res.statusCode = 404
      res.end('Not Found')
      return
    }

    try {
      if (pathname === '/api/health' && req.method === 'GET') {
        const current = db.getState(DEFAULT_KEY)
        return sendJson(res, 200, {
          ok: true,
          database: 'sqlite',
          file: getDbPath(),
          hasState: current.exists,
          updatedAt: current.updatedAt ?? null,
          revision: current.revision ?? 0,
        })
      }

      if (pathname === '/api/state/history' && req.method === 'GET') {
        const limit = Number(url.searchParams.get('limit') || 10)
        return sendJson(res, 200, { history: db.getHistory(DEFAULT_KEY, limit) })
      }

      if (pathname === '/api/state') {
        if (req.method === 'GET') {
          return sendJson(res, 200, db.getState(DEFAULT_KEY))
        }
        if (req.method === 'PUT' || req.method === 'POST') {
          const raw = await readBody(req)
          let body
          try {
            body = JSON.parse(raw || '{}')
          } catch {
            return sendJson(res, 400, { error: 'invalid json body' })
          }
          const payload = typeof body.payload === 'string'
            ? body.payload
            : JSON.stringify(body.payload ?? body)
          if (!payload || payload === 'null' || payload === '{}') {
            return sendJson(res, 400, { error: 'empty payload' })
          }
          const saved = db.putState(DEFAULT_KEY, payload)
          return sendJson(res, 200, { ok: true, ...saved })
        }
      }

      if (next) return next()
      return sendJson(res, 405, { error: 'method not allowed' })
    } catch (err) {
      return sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) })
    }
  }
}
