<script setup lang="ts">
import { ref } from 'vue'
import { useResumeStore } from '../stores/resume'
import Button from './ui/Button.vue'
import {
  exportResumeHtml, exportResumeWord, exportResumeMarkdown,
  buildMarkdown, type ExportConfig,
} from '../utils/exportResume'
import { exportToDocx } from '../utils/exportFormats'
import { exportResumeImage } from '../utils/previewPdf'
import { showAlert } from '../utils/confirm'
import { toast } from '../utils/toast'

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
    marginTop: c.marginTop,
    marginRight: c.marginRight,
    marginBottom: c.marginBottom,
    marginLeft: c.marginLeft,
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
  { key: 'copy-md', label: '复制 Markdown', desc: '复制到剪贴板 · 直贴文档', accent: true },
]

type FmtKey = 'pdf' | 'png' | 'docx' | 'word' | 'html' | 'md' | 'copy-md'

// 导出时可直接调整页面边距（上/右/下/左，单位 mm），写入 store.config 后
// 所有导出格式（PDF/PNG/Word/HTML）均统一生效，让导出流程自闭环。
function applyPresetMargin(mm: number) {
  store.config.marginTop = mm
  store.config.marginRight = mm
  store.config.marginBottom = mm
  store.config.marginLeft = mm
}
function applyUniformMargin() {
  const v = store.config.marginTop
  store.config.marginRight = v
  store.config.marginBottom = v
  store.config.marginLeft = v
}
const marginPresets = [4, 8, 12, 16]

async function copyResumeMarkdown(): Promise<boolean> {
  const md = buildMarkdown(store.modules)
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(md)
      return true
    }
  } catch {
    /* 落到 execCommand 兜底 */
  }
  // 非安全上下文 / clipboard 不可用时降级
  const ta = document.createElement('textarea')
  ta.value = md
  ta.style.position = 'fixed'
  ta.style.top = '-9999px'
  ta.style.opacity = '0'
  document.body.appendChild(ta)
  ta.focus()
  ta.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  document.body.removeChild(ta)
  return ok
}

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
        }, { usePreviewHtml: true })
        break
      case 'docx': {
        const blob = await exportToDocx(modules, store.config)
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `简历-${new Date().toISOString().slice(0, 10)}.docx`
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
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
      case 'copy-md': {
        const ok = await copyResumeMarkdown()
        if (ok) toast.success('已复制 Markdown', '可直接粘贴到任意支持 MD 的平台')
        else toast.error('复制失败', '请改用「Markdown」卡片导出 .md 文件后手动复制')
        break
      }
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
          <p class="ec-sub">PDF / PNG / Word / HTML / Markdown / JSON · 文件在本机生成</p>
        </div>
        <Button class="ec-close" tip="关闭" @click="emit('close')">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
        </Button>
      </header>

      <section class="ec-margin">
        <div class="ec-margin-head">
          <span class="ec-margin-title">页面边距 (mm)</span>
          <button type="button" class="ec-margin-uniform" @click="applyUniformMargin">四边统一为「上」</button>
        </div>
        <div class="ec-margin-grid">
          <label class="ec-margin-field">
            <span>上</span>
            <input type="number" min="0" max="60" step="1" v-model.number="store.config.marginTop" />
          </label>
          <label class="ec-margin-field">
            <span>右</span>
            <input type="number" min="0" max="60" step="1" v-model.number="store.config.marginRight" />
          </label>
          <label class="ec-margin-field">
            <span>下</span>
            <input type="number" min="0" max="60" step="1" v-model.number="store.config.marginBottom" />
          </label>
          <label class="ec-margin-field">
            <span>左</span>
            <input type="number" min="0" max="60" step="1" v-model.number="store.config.marginLeft" />
          </label>
        </div>
        <div class="ec-margin-presets">
          <button v-for="mm in marginPresets" :key="mm" type="button" class="ec-margin-preset" @click="applyPresetMargin(mm)">{{ mm }}mm</button>
        </div>
        <p class="ec-margin-hint">边距对所有导出格式（PDF / PNG / Word / HTML）统一生效，也可在左侧「导出」面板中设置。</p>
      </section>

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
        <p class="ec-foot-note">导出过程全部在本机完成，简历内容不会上传到服务器。</p>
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
.ec-margin {
  margin-bottom: 18px;
  padding: 14px;
  border: 1px solid var(--hairline);
  border-radius: 12px;
  background: var(--surface-sunken);
}
.ec-margin-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
.ec-margin-title { font-size: 13.5px; font-weight: 700; color: var(--text-primary); }
.ec-margin-uniform {
  font-size: 11.5px; font-weight: 600;
  color: var(--primary-700);
  background: var(--primary-50);
  border: 1px solid var(--hairline);
  padding: 4px 10px; border-radius: 999px; cursor: pointer;
  transition: background 0.15s ease;
}
.ec-margin-uniform:hover { background: var(--primary-100); }
.ec-margin-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.ec-margin-field {
  display: flex; flex-direction: column; gap: 4px;
  font-size: 11.5px; color: var(--text-secondary);
}
.ec-margin-field input {
  width: 100%;
  padding: 7px 8px;
  font-size: 13px;
  font-family: var(--font-mono);
  text-align: center;
  color: var(--text-primary);
  background: var(--surface-color);
  border: 1px solid var(--hairline);
  border-radius: 8px;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
  -moz-appearance: textfield;
}
.ec-margin-field input:focus {
  border-color: var(--primary-300);
  box-shadow: 0 0 0 3px var(--primary-50);
}
.ec-margin-field input::-webkit-outer-spin-button,
.ec-margin-field input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.ec-margin-presets { display: flex; gap: 6px; margin-top: 10px; }
.ec-margin-preset {
  flex: 1;
  font-size: 12px; font-weight: 600;
  color: var(--text-secondary);
  background: var(--surface-color);
  border: 1px solid var(--hairline);
  padding: 5px 0; border-radius: 8px; cursor: pointer;
  transition: all 0.15s ease;
}
.ec-margin-preset:hover { color: var(--primary-700); border-color: var(--primary-300); background: var(--primary-50); }
.ec-margin-hint { margin: 10px 0 0; font-size: 11.5px; line-height: 1.45; color: var(--text-secondary); }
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
