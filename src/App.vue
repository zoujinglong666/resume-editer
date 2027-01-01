<template>
  <TooltipProvider :delay-duration="300">
  <div class="app h-screen flex flex-col overflow-hidden">
    <!-- Header -->
    <PhaseBar
      :ai-panel-open="rightView === 'ai'"
      :editor-panel-open="rightView === 'edit'"
      @open-versions="showVersionManager = true"
      @export-pdf="showExportCenter = true"
      @import-json="handleImport"
      @export-json="handleExport"
      @reset="handleReset"
      @preview="showPreview = true"
      @quick-export-pdf="handleQuickExportPdf"
      @export-image="handleExportImage"
      @ai-optimize="openAiOptimize"
      @ai-parse="showAiParse = true"
      @toggle-ai-panel="rightView = rightView === 'ai' ? 'edit' : 'ai'"
      @toggle-edit="rightView = rightView === 'edit' ? null : 'edit'"
      @open-settings="showSettings = true"
      @open-shortcuts="showShortcuts = true"
      @open-help="store.showOnboarding = true"
    />

    <!-- Settings 面板 -->
    <SettingsDialog v-model:open="showSettings" />

    <!-- Main Content -->
    <div class="app-main" :style="{ '--right-panel-width': `${rightPanelWidth}px` }">
      <GuidePanel
        @open-versions="showVersionManager = true"
        @open-export-center="showExportCenter = true"
        @export-json="handleExport"
        @import-json="handleImport"
      />
      <Canvas />
      <div
        v-if="rightView"
        class="panel-resize-handle no-print"
        role="separator"
        aria-orientation="vertical"
        title="拖动调整右侧面板宽度"
        @mousedown="startRightPanelResize"
      />
      <EditorPanel v-show="rightView === 'edit'" />
      <AiPanel v-show="rightView === 'ai'" class="app-ai-dock" />
    </div>

    <!-- Status Bar -->
    <StatusBar :char-count="store.charCount" @home="goHome" />

    <!-- Resume Preview Dialog -->
    <ResumePreviewDialog v-model:open="showPreview" @export-pdf="exportVectorPdf" @export-image="handleExportImage" />

    <!-- Export Center (unified free multi-format export) -->
    <ExportCenterDialog
      :open="showExportCenter"
      @close="showExportCenter = false"
      @export-pdf="exportVectorPdf"
    />

    <!-- 岗位版本管理器 + 切换时未保存修改确认 -->
    <VersionManagerDialog v-model:open="showVersionManager" />
    <DirtySwitchDialog />

    <!-- AI 解析：粘贴文本简历 → 结构化填充 -->
    <AiParseDialog v-model:open="showAiParse" />

    <!-- 快捷键帮助浮层 -->
    <ShortcutHelpDialog v-model:open="showShortcuts" />

    <!-- 首屏开始方式：示例 / 空白 / 模板（仅新用户首次进入时出现一次） -->
    <StartModeDialog
      v-if="!store.startModeChosen || store.showStartMode"
      @choose="onStartModeChoose"
      @skip="onStartModeSkip"
    />

    <!-- Hidden file input -->
    <input ref="fileInputRef" type="file" accept=".json" class="hidden" @change="onFileSelected" />

    <!-- 画布内浮动富文本工具栏 -->
    <FloatingToolbar />

    <!-- 全局 Toast 通知 -->
    <ToastContainer />
  </div>

  <!-- 矢量导出专用根节点：平时隐藏，打印（另存为 PDF）时显示。
       内容在打印前由画布真实 DOM 克隆注入，保证所见即所得。 -->
  <div class="resume-print-root" aria-hidden="true" ref="printRoot"></div>
  </TooltipProvider>
</template>

<script setup lang="ts">
import { ref, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { TooltipProvider } from 'reka-ui'
import { useResumeStore } from './stores/resume'
import PhaseBar from './components/PhaseBar.vue'
import GuidePanel from './components/GuidePanel.vue'
import Canvas from './components/Canvas.vue'
import EditorPanel from './components/EditorPanel.vue'
import AiPanel from './components/AiPanel.vue'
import StatusBar from './components/StatusBar.vue'
import ResumePreviewDialog from './components/ResumePreviewDialog.vue'
import ExportCenterDialog from './components/ExportCenterDialog.vue'
import VersionManagerDialog from './components/VersionManagerDialog.vue'
import DirtySwitchDialog from './components/DirtySwitchDialog.vue'
import FloatingToolbar from './components/FloatingToolbar.vue'
import AiParseDialog from './components/AiParseDialog.vue'
import ShortcutHelpDialog from './components/ShortcutHelpDialog.vue'
import StartModeDialog from './components/StartModeDialog.vue'
import SettingsDialog from './components/SettingsDialog.vue'
import ToastContainer from './components/ToastContainer.vue'
import { useRouter } from 'vue-router'
import { useSnapshots } from './composables/useSnapshots'
import { generatePreviewHtml, exportResumeImage } from './utils/previewPdf'
import { showAlert, showConfirm } from './utils/confirm'

const { installGlobalGuard } = useSnapshots()

const store = useResumeStore()
const router = useRouter()
const showPreview = ref(false)
const showExportCenter = ref(false)
const showVersionManager = ref(false)
const showAiParse = ref(false)
const showSettings = ref(false)
// 初始值直接按视口宽度决定：移动端默认全屏画布（右侧面板改为抽屉由按钮唤起），
// 避免「刚进入移动端右侧栏会闪现、需刷新才正常」的问题。
const isNarrowInitial =
  typeof window !== 'undefined' && window.innerWidth <= 720
const rightView = ref<'edit' | 'ai' | null>(isNarrowInitial ? null : 'edit')
const rightPanelWidth = ref(330)
const MIN_RIGHT_PANEL_WIDTH = 280
const MAX_RIGHT_PANEL_WIDTH = 560
let resizingRightPanel = false
let resizeStartX = 0
let resizeStartWidth = 330

function onRightPanelResizeMove(e: MouseEvent) {
  if (!resizingRightPanel) return
  const delta = resizeStartX - e.clientX
  rightPanelWidth.value = Math.min(
    MAX_RIGHT_PANEL_WIDTH,
    Math.max(MIN_RIGHT_PANEL_WIDTH, resizeStartWidth + delta),
  )
}
function stopRightPanelResize() {
  if (!resizingRightPanel) return
  resizingRightPanel = false
  document.body.style.cursor = ''
  document.body.style.userSelect = ''
  window.removeEventListener('mousemove', onRightPanelResizeMove)
  window.removeEventListener('mouseup', stopRightPanelResize)
}
function startRightPanelResize(e: MouseEvent) {
  e.preventDefault()
  resizingRightPanel = true
  resizeStartX = e.clientX
  resizeStartWidth = rightPanelWidth.value
  document.body.style.cursor = 'col-resize'
  document.body.style.userSelect = 'none'
  window.addEventListener('mousemove', onRightPanelResizeMove)
  window.addEventListener('mouseup', stopRightPanelResize)
}
const showShortcuts = ref(false)

// ---- 首屏开始方式（示例 / 空白 / 模板）----
async function onStartModeChoose(mode: 'sample' | 'blank' | 'template') {
  // 非首次进入时切换会覆盖现有简历内容，先确认（首次无内容可丢，不必打扰）
  if (store.startModeChosen) {
    const ok = await showConfirm({
      title: '切换开始方式',
      description: '这会替换当前简历内容且不可撤销。建议先导出一份 JSON 备份。确定继续？',
      confirmText: '继续',
      cancelText: '取消',
    })
    if (!ok) {
      store.showStartMode = false
      return
    }
  }
  store.chooseStartMode(mode)
  store.showStartMode = false
}

function onStartModeSkip() {
  store.startModeChosen = true
  store.showStartMode = false
}
const fileInputRef = ref<HTMLInputElement | null>(null)

// 主动回到落地页（StatusBar 的 home 按钮）
function goHome() {
  router.push('/')
}

// PhaseBar 的「AI 优化」：打开右侧 AI 面板并跳到 JD 优化（替代原复制 prompt 弹窗）
function openAiOptimize() {
  rightView.value = 'ai'
  store.requestAiTab = 'jd-optimize'
}

// 进入编辑器时，按需显示起手式引导浮层
onMounted(() => {
  store.maybeShowOnboarding()
})

// 起手式浮层请求打开对应能力
watch(() => store.requestOpenAiOptimize, (v) => {
  if (v) {
    store.requestOpenAiOptimize = false
    rightView.value = 'ai'
    store.requestAiTab = 'jd-optimize'
  }
})
watch(() => store.requestOpenAiPanel, (v) => {
  if (v) { store.requestOpenAiPanel = false; rightView.value = 'ai' }
})
// 移动端：编辑/AI 抽屉请求关闭 → 回到全屏画布
watch(() => store.requestCloseRightPanel, (v) => {
  if (v) { store.requestCloseRightPanel = false; rightView.value = null }
})

// 视口跨越 720px 边界时，按方向重置右侧面板：
// 宽→窄（进入移动端）：收起为全屏画布（null），避免右侧栏残留显示；
// 窄→宽（回到 web 端）：恢复为编辑栏（edit）。
// 用「上一次是否窄屏」判断边界穿越，而不是只看当前 rightView 的值，
// 这样无论是首次加载、拖窄窗口还是 DevTools 切移动视口都能正确收起/恢复。
let wasNarrow = isNarrowInitial
function syncRightViewForViewport() {
  if (typeof window === 'undefined') return
  const narrow = window.innerWidth <= 720
  if (narrow !== wasNarrow) {
    wasNarrow = narrow
    rightView.value = narrow ? null : 'edit'
  }
}
let resizeHandler: (() => void) | null = null
onMounted(() => {
  resizeHandler = () => syncRightViewForViewport()
  window.addEventListener('resize', resizeHandler)
})
onUnmounted(() => {
  if (resizeHandler) window.removeEventListener('resize', resizeHandler)
  stopRightPanelResize()
})


// 矢量导出：把同一份简洁预览 HTML 渲染到打印专用根节点，
// 由浏览器原生打印（另存为 PDF）输出，文字为矢量、放大不模糊。
// 内容来自画布真实 DOM 的克隆（所见即所得），不再用 generatePreviewHtml 另画。
const printRoot = ref<HTMLElement | null>(null)

function exportVectorPdf() {
  const root = printRoot.value
  if (!root) {
    window.print()
    return
  }
  // 把四边距写入根节点 CSS 变量，供打印 CSS（@media print）统一应用边距，
  // 这样无论主路径（画布克隆）还是兜底路径（独立预览 HTML）都能拿到一致边距，
  // 不再依赖 @page margin 或内联 padding 单独生效。
  const mt = store.config.marginTop ?? store.config.pageMargin ?? 12
  const mr = store.config.marginRight ?? store.config.pageMargin ?? 12
  const mb = store.config.marginBottom ?? store.config.pageMargin ?? 12
  const ml = store.config.marginLeft ?? store.config.pageMargin ?? 12
  const rs = document.documentElement.style
  rs.setProperty('--pdf-mt', `${mt}mm`)
  rs.setProperty('--pdf-mr', `${mr}mm`)
  rs.setProperty('--pdf-mb', `${mb}mm`)
  rs.setProperty('--pdf-ml', `${ml}mm`)
  // 清空旧内容，使用与「导出预览」完全一致的预览版式生成 PDF
  root.innerHTML = ''
  const wrap = document.createElement('div')
  wrap.className = 'resume-canvas-preview'
  wrap.style.fontFamily = store.config.fontFamily
  wrap.style.fontSize = `${store.config.fontSize}px`
  wrap.style.lineHeight = String(store.config.lineHeight)
  wrap.style.padding = '0'
  wrap.style.color = 'var(--text-primary)'
  wrap.innerHTML = generatePreviewHtml(store.modules, store.avatar, store.config.titleStyle)
  root.appendChild(wrap)
  // 等待 DOM 与样式应用后再打印
  nextTick(() => window.print())
}

// Initialize CSS vars from persisted config
onMounted(() => {
  document.addEventListener('keydown', handleKeydown)
  // Apply theme colors on app load (after pinia-persisted hydration)
  store.applyCssVarsFromConfig()
  // Apply title style class
  document.documentElement.style.setProperty('--title-style', store.config.titleStyle || 'underline')
  // 自动保存兜底：编辑后自动存档 + 页面隐藏/关闭时强制落盘，确保数据不丢失
  installGlobalGuard()
})
onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown)
})

function handleKeydown(e: KeyboardEvent) {
  // Ctrl/Cmd + Z: Undo
  if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
    e.preventDefault()
    store.undo()
  }
  // Ctrl/Cmd + Y or Ctrl/Cmd + Shift + Z: Redo
  if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
    e.preventDefault()
    store.redo()
  }
  // Ctrl/Cmd + S: 立即保存到本地 + 状态栏提示
  if ((e.ctrlKey || e.metaKey) && e.key === 's') {
    e.preventDefault()
    store.saveNow()
  }
  // Ctrl/Cmd + Shift + S: 导出 JSON 备份
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 's') {
    e.preventDefault()
    handleExport()
  }
  // Ctrl/Cmd + P: 浏览器原生矢量打印导出 PDF
  if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
    e.preventDefault()
    exportVectorPdf()
  }
  // Ctrl/Cmd + D: 复制当前条目
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'd') {
    if (store.selectedItemId && store.selectedModuleId) {
      e.preventDefault()
      store.duplicateItem(store.selectedModuleId, store.selectedItemId)
    }
  }
  // Ctrl/Cmd + Enter: 在当前条目后新增一条
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    if (store.selectedItemId && store.selectedModuleId) {
      e.preventDefault()
      store.addItem(store.selectedModuleId, store.selectedItemId)
    }
  }
  // Esc: 取消当前模块 / 条目选中
  if (e.key === 'Escape') {
    if (store.selectedModuleId || store.selectedItemId) {
      store.selectItem(null)
      store.selectModule(null)
    }
  }
  // ? 或 Ctrl/Cmd + / : 打开快捷键帮助
  if (e.key === '?' || ((e.ctrlKey || e.metaKey) && e.key === '/')) {
    e.preventDefault()
    showShortcuts.value = true
  }
}

function handleImport() {
  fileInputRef.value?.click()
}

function onFileSelected(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = async () => {
    try {
      const data = JSON.parse(reader.result as string)
      store.importData(data)
      await showAlert({ title: '导入成功', description: '简历数据已成功导入。' })
    } catch {
      await showAlert({ title: '导入失败', description: '文件格式错误，请选择有效的 JSON 文件。' })
    }
  }
  reader.readAsText(file)
  if (fileInputRef.value) fileInputRef.value.value = ''
}

function handleExport() {
  const data = store.exportData()
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `resume-${new Date().toISOString().slice(0,10)}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

async function handleReset() {
  const ok = await showConfirm({
    title: '重置内容',
    description: '确定要重置所有内容吗？此操作不可撤销。',
  })
  if (ok) store.resetToDefault()
}

const isQuickExporting = ref(false)
function handleQuickExportPdf() {
  if (isQuickExporting.value) return
  isQuickExporting.value = true
  try {
    exportVectorPdf()
  } finally {
    isQuickExporting.value = false
  }
}

const isExportingImage = ref(false)
async function handleExportImage() {
  if (isExportingImage.value) return
  isExportingImage.value = true
  try {
    await exportResumeImage(store.modules, store.avatar, {
      fontFamily: store.config.fontFamily,
      fontSize: store.config.fontSize,
      lineHeight: store.config.lineHeight,
      pageMargin: store.config.pageMargin,
      primaryColor: store.config.primaryColor,
      marginTop: store.config.marginTop,
      marginRight: store.config.marginRight,
      marginBottom: store.config.marginBottom,
      marginLeft: store.config.marginLeft,
    }, { usePreviewHtml: true })
  } catch (err) {
    console.error('导出图片失败', err)
    await showAlert({ title: '导出失败', description: '导出图片失败，请重试。' })
  } finally {
    isExportingImage.value = false
  }
}
</script>
