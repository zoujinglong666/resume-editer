import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'
import { openStateDb } from './server/stateDb.mjs'
import { createStateApi } from './server/stateApi.mjs'

function localSqlitePlugin() {
  let db: ReturnType<typeof openStateDb> | null = null
  let api: ReturnType<typeof createStateApi> | null = null
  let dbPath = ''

  function ensureApi() {
    if (!api) {
      dbPath = process.env.RESUME_DB_PATH || path.resolve(process.cwd(), 'data/resume-editor.sqlite')
      db = openStateDb(dbPath)
      api = createStateApi(db, () => dbPath)
    }
    return api
  }

  function attach(server: { middlewares: { use: (fn: any) => void }; httpServer?: any }) {
    const middleware = ensureApi()
    server.middlewares.use((req: any, res: any, next: any) => middleware(req, res, next))
    console.log(`[resume-db] SQLite: ${dbPath}`)
    server.httpServer?.once('close', () => {
      try { db?.close() } catch { /* ignore */ }
      db = null
      api = null
    })
  }

  return {
    name: 'resume-local-sqlite',
    configureServer(server: any) { attach(server) },
    configurePreviewServer(server: any) { attach(server) },
  }
}

export default defineConfig({
  plugins: [vue(), tailwindcss(), localSqlitePlugin()],
  server: {
    proxy: {
      // 商汤 SenseNova 直连会被浏览器 CORS 拦截（preflight 不过）。
      // dev 下走同源代理转发，避开 CORS；生产部署可设 VITE_SENSENOVA_PROXY 指向同源网关。
      '/api/sensenova': {
        target: 'https://token.sensenova.cn/v1',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/sensenova/, ''),
      },
      // Agnes 2.5 Flash：浏览器直连 apihub.agnes-ai.com 同样可能遇 CORS，
      // dev 下走同源代理 /api/agnes 转发；生产可设 VITE_AGNES_PROXY 指向同源网关。
      '/api/agnes': {
        target: 'https://apihub.agnes-ai.com/v1',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/agnes/, ''),
      },
    },
  },
  build: {
    // 合理阈值：lucide 全量（全站图标基础设施，gzip ~152KB）与按需图标数据集
    // （仅打开图标选择器时拉取，不在首屏）均会超过默认 500KB，属预期，故提高告警阈值。
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          // 核心框架：跨路由共享、变更频率低，独立分包利于浏览器长效缓存
          if (
            id.includes('/vue/') ||
            id.includes('/vue-router/') ||
            id.includes('/pinia') ||
            id.includes('/@vue/') ||
            id.includes('pinia-plugin-persistedstate')
          ) {
            return 'vue-vendor'
          }
          // 保持已动态 import 的重型库独立分包，不被合并回主包
          if (id.includes('html2canvas')) return 'vendor-html2canvas'
          if (id.includes('/docx/')) return 'vendor-docx'
          if (id.includes('reka-ui')) return 'vendor-reka'
          if (id.includes('vuedraggable') || id.includes('sortablejs')) return 'vendor-drag'
          if (id.includes('lucide-vue-next')) return 'vendor-icons'
          // @iconify-json 数据集已在 utils/icons.ts 改为动态 import() 懒加载，
          // 不归并到 vendor，交回 Rolldown 自动切成按需 async chunk，避免被主链路静态拉取。
          if (id.includes('@iconify-json')) return
          if (id.includes('@iconify/vue')) return 'vendor-iconify-runtime'
          return 'vendor'
        },
      },
    },
  },
})
