import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  server: {
    proxy: {
      // 商汤 SenseNova 直连会被浏览器 CORS 拦截（preflight 不过）。
      // dev 下走同源代理转发，避开 CORS；生产部署可设 VITE_SENSENOVA_PROXY 指向同源网关。
      '/api/sensenova': {
        target: 'https://token.sensenova.cn/v1',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/sensenova/, ''),
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          // 保持已动态 import 的重型库独立分包，不被合并回主包
          if (id.includes('html2canvas') || id.includes('/docx/')) return
          if (id.includes('reka-ui')) return 'vendor-reka'
          if (id.includes('vuedraggable') || id.includes('sortablejs')) return 'vendor-drag'
          if (id.includes('lucide-vue-next')) return 'vendor-icons'
          return 'vendor'
        },
      },
    },
  },
})
