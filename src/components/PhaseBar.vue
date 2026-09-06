<template>
  <div class="app-header no-print shrink-0">
    <!-- Left: Logo + Phase Stepper -->
    <div class="app-header-left">
      <span class="app-logo">
        <BrandLogo :size="22" />
        闪聘
      </span>

      <!-- 信任锚点：本地优先徽标（常驻，hover 出数据去向说明） -->
      <span class="trust-badge" title="你的简历数据只保存在本机浏览器。除非你主动使用 AI 优化（内容会发往你自填的模型服务商），否则不会上传到任何服务器。">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
        本地优先
      </span>

      <div class="phase-stepper mobile-hide-stepper">
        <template v-for="(phase, idx) in phases" :key="phase.key">
          <Button
            class="phase-step"
            :class="{
              active: store.currentPhase === phase.key,
              completed: phaseOrder.indexOf(store.currentPhase) > idx
            }"
            @click="store.setPhase(phase.key)"
          >
            <span class="phase-step-num">{{ idx + 1 }}</span>
            <span>{{ phase.label }}</span>
          </Button>
          <div v-if="idx < phases.length - 1" class="phase-divider" />
        </template>
      </div>
    </div>

    <!-- Right: Actions + Save Status -->
    <div class="app-header-right">
      <!-- Phase 1: Fill → next -->
      <template v-if="store.currentPhase === 'fill'">
        <Button
          v-if="store.overallCompletion === 100"
          variant="primary"
          @click="store.setPhase('style')"
        >
          完成填写 →
        </Button>
      </template>

      <!-- Phase 2: Style → export -->
      <template v-if="store.currentPhase === 'style'">
        <Button
          variant="primary"
          @click="store.setPhase('export')"
        >
          继续导出 →
        </Button>
      </template>

      <!-- Phase 3: Export actions -->
      <template v-if="store.currentPhase === 'export'">
        <Button variant="ghost" @click="$emit('preview')">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:4px"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          预览
        </Button>
        <Button variant="primary" @click="$emit('export-pdf')">
          导出
        </Button>

        <!-- Secondary actions, tucked into a reka-ui DropdownMenu -->
        <DropdownMenuRoot>
          <DropdownMenuTrigger as-child>
            <Button
              variant="more"
            >
              更多
              <svg class="more-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuPortal>
            <DropdownMenuContent class="header-more-menu" :side-offset="6" align="end">
              <DropdownMenuItem class="header-more-item" @select="runAction('quick-export-pdf')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 13h6"/><path d="M9 17h3"/></svg>
                预览 PDF
              </DropdownMenuItem>
              <DropdownMenuItem class="header-more-item" @select="runAction('export-image')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>
                导出图片
              </DropdownMenuItem>
              <DropdownMenuSeparator class="header-more-sep" />
              <DropdownMenuItem class="header-more-item" @select="runAction('export-json')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                导出 JSON
              </DropdownMenuItem>
              <DropdownMenuItem class="header-more-item" @select="runAction('import-json')">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                导入 JSON
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenuPortal>
        </DropdownMenuRoot>

        <Button variant="danger" @click="$emit('reset')">
          重置
        </Button>
      </template>

      <!-- 快捷键 & 使用引导：常驻可发现入口 -->
      <Button variant="ghost" tip="快捷键 (?)" :tip-margin="6" class="phasebar-icon-btn" @click="$emit('open-shortcuts')">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01"/><path d="M6 14h12"/></svg>
      </Button>
      <Button variant="ghost" tip="使用引导" :tip-margin="6" class="phasebar-icon-btn" @click="$emit('open-help')">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1 .9-1 1.7"/><path d="M12 17h.01"/></svg>
      </Button>

      <!-- Settings 面板入口（齿轮） -->
      <Button
        variant="ghost"
        tip="设置"
        @click="$emit('open-settings')"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
      </Button>

      <!-- 移动端：编辑抽屉入口（仅窄屏显示） -->
      <Button
        class="mobile-only-edit"
        variant="primary"
        tip="编辑简历内容"
        @click="$emit('toggle-edit')"
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:4px"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
        编辑
      </Button>

      <!-- AI 能力入口：整合「AI 助手 / AI 优化 / AI 解析」为一个菜单，收敛顶部按钮 -->
      <DropdownMenuRoot>
        <DropdownMenuTrigger as-child>
          <Button
            variant="ai"
            :active="aiPanelOpen"
            :tip="'AI 功能'"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:4px"><path d="M12 2a4 4 0 0 1 4 4v1a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4z"/><path d="M16 14h.01"/><path d="M8 14h.01"/><path d="M12 17v4"/><path d="M8 21h8"/></svg>
            AI 助手
            <svg class="more-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="margin-left:2px"><polyline points="6 9 12 15 18 9"/></svg>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuPortal>
          <DropdownMenuContent class="header-more-menu" :side-offset="6" align="end">
            <DropdownMenuItem class="header-more-item" @select="emit('toggle-ai-panel')">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a4 4 0 0 1 4 4v1a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4z"/><path d="M16 14h.01"/><path d="M8 14h.01"/><path d="M12 17v4"/><path d="M8 21h8"/></svg>
              打开 AI 助手
            </DropdownMenuItem>
            <DropdownMenuItem class="header-more-item" @select="emit('ai-optimize')">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.6L19 9.2l-4.3 2.4L13.8 16 12 20l-1.8-4-4.3-2.4L13 9.2z"/><path d="M19 14l.9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9z" transform="translate(-2 -1)"/></svg>
              AI 优化（JD 对齐）
            </DropdownMenuItem>
            <DropdownMenuItem class="header-more-item" @select="emit('ai-parse')">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 13h6"/><path d="M9 17h6"/></svg>
              AI 解析（粘贴文本）
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenuPortal>
      </DropdownMenuRoot>

      <div class="header-divider mobile-hide-action" style="width: 1px; height: 20px; background: var(--sidebar-border); margin: 0 6px;" />

      <div class="save-status mobile-hide-action">
        <span class="save-status-dot" :class="store.saveStatus" />
        <span>
          {{ store.saveStatus === 'saved' ? '已保存' : store.saveStatus === 'saving' ? '保存中' : '未保存' }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useResumeStore } from '../stores/resume'
import Button from './ui/Button.vue'
import BrandLogo from './BrandLogo.vue'
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from 'reka-ui'

const store = useResumeStore()

const props = defineProps<{ aiPanelOpen?: boolean }>()

const emit = defineEmits(['export-pdf', 'import-json', 'export-json', 'reset', 'preview', 'quick-export-pdf', 'export-image', 'ai-optimize', 'ai-parse', 'toggle-ai-panel', 'toggle-edit', 'open-settings', 'open-shortcuts', 'open-help'])

function runAction(e: 'export-pdf' | 'import-json' | 'export-json' | 'reset' | 'preview' | 'quick-export-pdf' | 'export-image') {
  emit(e)
}

const phases = [
  { key: 'fill' as const, label: '填写信息' },
  { key: 'style' as const, label: '定制外观' },
  { key: 'export' as const, label: '导出分享' },
]
const phaseOrder = phases.map(p => p.key)
</script>
