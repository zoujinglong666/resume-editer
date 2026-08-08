<script setup lang="ts">
import { ref } from 'vue'
import { useResumeStore } from '../stores/resume'
import Button from './ui/Button.vue'
import {
  exportResumeHtml, exportResumeWord, exportResumeMarkdown,
  type ExportConfig,
} from '../utils/exportResume'
import { exportToDocx } from '../utils/exportFormats'
import { exportResumeImage } from '../utils/previewPdf'
import { showAlert } from '../utils/confirm'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits(['close', 'export-pdf'])

const store = useResumeStore()
const busy = ref('')

function buildConfig(): ExportConfig {
  const c = store.config
  return {
    fontFamily: c.fontFamily,
    fontSize: c.fontSize,
    lineHeight: c.lineHeight,
    pageMargin: c.pageMargin,
    primaryColor: c.primaryColor,
    titleStyle: c.titleStyle,
  }
}

const formats: { key: FmtKey; label: string; desc: string; accent?: boolean }[] = [
  { key: 'pdf', label: 'PDF', desc: '矢量文字 · 打印级清晰', accent: true },
  { key: 'png', label: 'PNG 图片', desc: '高清截图 · 微信直发' },
  { key: 'docx', label: 'Word (.docx)', desc: '原生格式 · Word/WPS 打开' },
  { key: 'word', label: 'Word (.doc)', desc: '兼容旧版 · 双击即开' },
  { key: 'html', label: 'HTML 网页', desc: '自包含单文件 · 链接分享' },
  { key: 'md', label: 'Markdown', desc: '纯文本 · 二次编辑' },
]

type FmtKey = 'pdf' | 'png' | 'docx' | 'word' | 'html' | 'md'

async function run(key: FmtKey) {
  if (busy.value) return
  busy.value = key
  try {
    const modules = store.modules
    const avatar = store.avatar
    switch (key) {
      case 'pdf':
        emit('export-pdf')
        break
      case 'png':
        await exportResumeImage(modules, avatar, {
          ...buildConfig(),
          marginTop: store.config.marginTop,
          marginRight: store.config.marginRight,
          marginBottom: store.config.marginBottom,
          marginLeft: store.config.marginLeft,
        })
        break
      case 'docx': {
        const blob = await exportToDocx(modules, store.config)
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `简历-${new Date().toISOString().slice(0, 10)}.docx`
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
        break
      }
      case 'word':
        exportResumeWord(modules, avatar, buildConfig())
        break
      case 'html':
        exportResumeHtml(modules, avatar, buildConfig())
        break
      case 'md':
        exportResumeMarkdown(modules)
        break
    }
  } catch (err) {
    console.error('导出失败', err)
    await showAlert({ title: '导出失败', description: '请重试，或检查浏览器是否拦截了下载。' })
  } finally {
    busy.value = ''
  }
}
</script>

<template>
  <div v-if="open" class="ec-overlay" @click.self="emit('close')">
    <div class="ec-dialog" role="dialog" aria-modal="true" aria-label="导出简历">
      <header class="ec-head">
        <div>
          <h2 class="ec-title">导出简历</h2>
          <p class="ec-sub">所有格式<strong>永久免费 · 零水印 · 无限次</strong></p>
        </div>
        <Button class="ec-close" tip="关闭" @click="emit('close')">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </Button>
      </header>

      <div class="ec-grid">
        <button
          v-for="f in formats"
          :key="f.key"
          class="ec-card"
          :class="{ 'is-accent': f.accent, 'is-busy': busy === f.key }"
          :disabled="!!busy"
          @click="run(f.key)"
        >
          <span class="ec-card-label">{{ f.label }}</span>
          <span class="ec-card-desc">{{ busy === f.key ? '导出中…' : f.desc }}</span>
          <span v-if="busy === f.key" class="ec-spinner" />
        </button>
      </div>

      <footer class="ec-foot">
        <span class="ec-badge">永久免费</span>
        <span class="ec-badge">无水印</span>
        <span class="ec-badge">无限次导出</span>
        <span class="ec-badge">本地生成</span>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.ec-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(13, 22, 28, 0.5);
  backdrop-filter: blur(4px);
  animation: ec-fade 0.16s ease-out;
}
@keyframes ec-fade { from { opacity: 0 } to { opacity: 1 } }
.ec-dialog {
  width: min(560px, 100%);
  max-height: 90vh;
  overflow-y: auto;
  background: var(--surface-color);
  border-radius: var(--radius-xl);
  border: 1px solid var(--hairline);
  box-shadow: var(--shadow-lg);
  padding: 22px;
  animation: ec-pop 0.18s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes ec-pop { from { opacity: 0; transform: translateY(8px) scale(0.98) } to { opacity: 1; transform: none } }
.ec-head { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 18px; }
.ec-title { font-size: 19px; font-weight: 800; letter-spacing: -0.02em; margin: 0; color: var(--text-primary); }
.ec-sub { font-size: 13px; color: var(--text-secondary); margin: 4px 0 0; }
.ec-sub strong { color: var(--primary-600); font-weight: 700; }
.ec-close {
  width: 32px; height: 32px;
  display: inline-flex; align-items: center; justify-content: center;
  border-radius: 9px; border: 1px solid var(--hairline);
  background: var(--surface-color); color: var(--text-secondary);
  cursor: pointer; transition: background 0.15s ease;
}
.ec-close:hover { background: var(--surface-sunken); }
.ec-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.ec-card {
  position: relative;
  display: flex; flex-direction: column; gap: 4px;
  text-align: left;
  padding: 14px;
  border-radius: 12px;
  border: 1px solid var(--hairline);
  background: var(--surface-color);
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
}
.ec-card:hover:not(:disabled) { transform: translateY(-2px); box-shadow: var(--shadow-md); border-color: var(--primary-300); }
.ec-card.is-accent { border-color: var(--primary-300); background: var(--primary-50); }
.ec-card.is-busy { opacity: 0.7; cursor: progress; }
.ec-card-label { font-size: 14px; font-weight: 700; color: var(--text-primary); }
.ec-card-desc { font-size: 11.5px; line-height: 1.45; color: var(--text-secondary); }
.ec-spinner {
  position: absolute; top: 12px; right: 12px;
  width: 14px; height: 14px;
  border: 2px solid var(--primary-200); border-top-color: var(--primary-600);
  border-radius: 50%; animation: ec-spin 0.7s linear infinite;
}
@keyframes ec-spin { to { transform: rotate(360deg) } }
.ec-foot { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
.ec-badge {
  font-size: 11.5px; font-weight: 600;
  color: var(--primary-700);
  background: var(--primary-50);
  border: 1px solid var(--hairline);
  padding: 4px 10px; border-radius: 999px;
}
@media (max-width: 480px) {
  .ec-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
