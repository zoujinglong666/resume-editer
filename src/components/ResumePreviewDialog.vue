<template>
  <DialogRoot :open="open" @update:open="emit('update:open', $event)">
    <DialogPortal>
      <DialogOverlay class="resume-preview-overlay" :class="{ 'is-template-preview': isTemplateMode }" />
      <DialogContent class="resume-preview-content" :class="{ 'is-template-preview': isTemplateMode }">
        <DialogTitle class="sr-only">{{ headingText }}</DialogTitle>
        <div class="resume-preview-container">
          <!-- Toolbar -->
          <div class="resume-preview-toolbar no-print">
            <div class="resume-preview-toolbar-left">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
              <span>{{ headingText }}</span>
            </div>
            <div class="resume-preview-toolbar-center">
              <Button
                class="resume-preview-zoom-btn"
                @click="zoom = Math.max(0.5, zoom - 0.1)"
                :disabled="zoom <= 0.5"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
              </Button>
              <span class="resume-preview-zoom-label">{{ Math.round(zoom * 100) }}%</span>
              <Button
                class="resume-preview-zoom-btn"
                @click="zoom = Math.min(2, zoom + 0.1)"
                :disabled="zoom >= 2"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
              </Button>
              <Button class="resume-preview-zoom-btn" @click="zoom = 1" title="重置缩放" aria-label="重置缩放">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
              </Button>
            </div>
            <div class="resume-preview-toolbar-right">
              <template v-if="isTemplateMode">
                <Button class="resume-preview-pdf-btn" @click="emit('use-template')">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                  使用此模板
                </Button>
              </template>
              <template v-else>
                <Button class="resume-preview-image-btn" @click="exportImage">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
                  导出图片
                </Button>
                <Button class="resume-preview-pdf-btn" @click="exportPdfVector">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 13h6"/><path d="M9 17h3"/></svg>
                  导出 PDF
                </Button>
              </template>
              <Button class="resume-preview-close-btn" @click="emit('update:open', false)" aria-label="关闭预览">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </Button>
            </div>
          </div>

          <!-- Preview Area -->
          <div class="resume-preview-scroll" ref="scrollArea">
            <div class="resume-preview-page-wrapper" :style="{ transform: `scale(${zoom})`, transformOrigin: 'top center' }">
              <div class="resume-preview-page">
                <!-- 简洁预览版式（与导出完全一致） -->
                <div
                  class="resume-canvas-preview"
                  :style="canvasStyle"
                  v-html="renderedHtml"
                />
              </div>
            </div>
          </div>

          <!-- Bottom Hint -->
          <div class="resume-preview-hint no-print">
            {{ isTemplateMode ? '模板真实版式预览，套用后可继续编辑与导出' : '此为预览版式，导出 PDF 与此完全一致' }}
          </div>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<script setup lang="ts">
import Button from './ui/Button.vue'
import { ref, computed, watch, nextTick } from 'vue'
import { DialogRoot, DialogPortal, DialogOverlay, DialogContent, DialogTitle } from 'reka-ui'
import { useResumeStore } from '../stores/resume'
import { generatePreviewHtml } from '../utils/previewPdf'
import type { ResumeData } from '../types'

const props = withDefaults(defineProps<{
  open: boolean
  mode?: 'resume' | 'template'
  previewData?: ResumeData | null
  heading?: string
}>(), {
  mode: 'resume',
  previewData: null,
  heading: '',
})

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'export-pdf'): void
  (e: 'export-image'): void
  (e: 'use-template'): void
}>()

const store = useResumeStore()
const zoom = ref(0.85)
const scrollArea = ref<HTMLElement | null>(null)

const isTemplateMode = computed(() => props.mode === 'template')
const headingText = computed(() => props.heading || (isTemplateMode.value ? '模板预览' : '导出预览'))

const activeConfig = computed(() => props.previewData?.config ?? store.config)
const activeModules = computed(() => props.previewData?.modules ?? store.modules)
const activeAvatar = computed(() => props.previewData?.avatar ?? store.avatar)

function parseHex(hex: string): [number, number, number] | null {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '')
  if (!m) return null
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)]
}

const canvasStyle = computed(() => {
  const c = activeConfig.value
  const primary = c.primaryColor || '#1E4FA3'
  const rgb = parseHex(primary)
  const rgbStr = rgb ? `${rgb[0]}, ${rgb[1]}, ${rgb[2]}` : '30, 79, 163'
  const mix = (pct: number) => `color-mix(in srgb, ${primary} ${pct}%, white)`
  return {
    fontFamily: c.fontFamily,
    fontSize: `${c.fontSize}px`,
    lineHeight: String(c.lineHeight),
    padding: `${c.pageMargin}px`,
    color: 'var(--text-primary)',
    '--primary-color': primary,
    '--primary-500': primary,
    '--primary-600': primary,
    '--primary-700': primary,
    '--primary-400': mix(78),
    '--primary-300': mix(60),
    '--primary-200': mix(40),
    '--primary-100': mix(20),
    '--primary-50': mix(8),
    '--primary-rgb': rgbStr,
    '--font-family': c.fontFamily,
    '--font-size': `${c.fontSize}px`,
    '--line-height': String(c.lineHeight),
    '--page-margin': `${c.pageMargin}px`,
    '--title-style': c.titleStyle || 'underline',
  }
})

// Generate clean preview HTML from the active resume / template data
const renderedHtml = computed(() => {
  return generatePreviewHtml(activeModules.value, activeAvatar.value, activeConfig.value.titleStyle)
})

// 矢量导出：使用浏览器原生打印（另存为 PDF），文字为矢量、放大不模糊，
// 长内容自动分页。实际打印内容由 App.vue 中的 .resume-print-root 提供。
function exportPdfVector() {
  emit('export-pdf')
}

function exportImage() {
  emit('export-image')
}

function resetView() {
  zoom.value = 0.85
  nextTick(() => {
    if (scrollArea.value) scrollArea.value.scrollTop = 0
  })
}

watch(() => props.open, (v) => {
  if (v) resetView()
})
</script>
