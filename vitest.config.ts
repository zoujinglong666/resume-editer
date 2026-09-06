import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // sanitizeRichHtml 依赖 DOMParser，需要 DOM 环境
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
  },
})
