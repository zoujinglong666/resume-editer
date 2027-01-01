import http from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { createReadStream, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { openStateDb } from './stateDb.mjs'
import { createStateApi } from './stateApi.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const distDir = path.join(root, 'dist')
const dbPath = process.env.RESUME_DB_PATH || path.join(root, 'data', 'resume-editor.sqlite')
const port = Number(process.env.PORT || 4173)

const db = openStateDb(dbPath)
const stateApi = createStateApi(db, () => dbPath)

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
}

async function serveStatic(req, res) {
  if (!existsSync(distDir)) {
    res.statusCode = 503
    res.end('dist not found. Run "npm run build" first.')
    return
  }
  const url = new URL(req.url || '/', 'http://localhost')
  let pathname = decodeURIComponent(url.pathname)
  let filePath = path.join(distDir, pathname)
  if (!filePath.startsWith(distDir)) {
    res.statusCode = 403
    res.end('Forbidden')
    return
  }
  try {
    let info = await stat(filePath)
    if (info.isDirectory()) {
      filePath = path.join(filePath, 'index.html')
      info = await stat(filePath)
    }
    const ext = path.extname(filePath).toLowerCase()
    res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream')
    createReadStream(filePath).pipe(res)
  } catch {
    // SPA fallback
    const indexPath = path.join(distDir, 'index.html')
    try {
      const html = await readFile(indexPath)
      res.setHeader('Content-Type', 'text/html; charset=utf-8')
      res.end(html)
    } catch {
      res.statusCode = 404
      res.end('Not Found')
    }
  }
}

const server = http.createServer((req, res) => {
  stateApi(req, res, () => {
    serveStatic(req, res).catch(err => {
      res.statusCode = 500
      res.end(err instanceof Error ? err.message : String(err))
    })
  })
})

server.listen(port, () => {
  console.log(`Resume Editor running at http://localhost:${port}`)
  console.log(`SQLite database: ${dbPath}`)
})

function shutdown() {
  server.close(() => {
    try { db.close() } catch {}
    process.exit(0)
  })
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
