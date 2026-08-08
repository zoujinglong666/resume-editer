<template>
  <div class="tpl-page">
    <!-- finesse top bar -->
    <header class="tpl-page-bar">
      <div class="tpl-page-bar-inner">
        <button class="tpl-page-brand" @click="goHome">
          <span class="tpl-page-brand-dot" />
          闪聘
        </button>
        <span class="tpl-page-crumb">模板库</span>
        <div class="tpl-page-bar-actions">
          <button class="tpl-page-ghost" @click="goEditor">打开编辑器</button>
          <button class="tpl-page-close" @click="goEditor" aria-label="关闭">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      </div>
    </header>

    <!-- 复用模板库组件（页面模式全屏铺开） -->
    <TemplateGalleryDialog :open="true" @update:open="onClose" />
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import TemplateGalleryDialog from './TemplateGalleryDialog.vue'

const router = useRouter()
function goHome() {
  router.push('/')
}
function goEditor() {
  router.push('/editor')
}
function onClose() {
  // 模板库作为独立路由页：关闭即返回编辑器
  router.push('/editor')
}
</script>

<style scoped>
.tpl-page {
  position: fixed;
  inset: 0;
  z-index: 50;
  overflow: hidden;
  background: var(--app-bg);
  color: var(--text-primary);
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;
}

/* Top bar */
.tpl-page-bar {
  position: sticky;
  top: 0;
  z-index: 20;
  padding: 14px 0;
  background: rgba(238, 240, 242, 0.82);
  backdrop-filter: saturate(1.4) blur(10px);
  box-shadow: 0 1px 0 var(--hairline);
}
.tpl-page-bar-inner {
  max-width: 1180px;
  margin: 0 auto;
  padding: 0 var(--space-6);
  display: flex;
  align-items: center;
  gap: 18px;
}
.tpl-page-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: -0.01em;
  background: none;
  border: none;
  color: var(--text-primary);
  cursor: pointer;
}
.tpl-page-brand-dot {
  width: 12px; height: 12px;
  border-radius: 4px;
  background: linear-gradient(135deg, var(--primary-500), var(--primary-300));
  box-shadow: 0 2px 8px rgba(15, 126, 108, 0.35);
}
.tpl-page-crumb {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary);
  padding-left: 18px;
  border-left: 1px solid var(--hairline);
}
.tpl-page-bar-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: auto;
}
.tpl-page-ghost {
  padding: 8px 16px;
  border-radius: 999px;
  border: 1px solid var(--hairline);
  background: var(--surface-color);
  color: var(--text-secondary);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all var(--transition-fast);
}
.tpl-page-ghost:hover { border-color: var(--primary-300); color: var(--primary-600); }
.tpl-page-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px; height: 36px;
  border-radius: 999px;
  border: 1px solid var(--hairline);
  background: var(--surface-color);
  color: var(--text-muted);
  cursor: pointer;
  transition: all var(--transition-fast);
}
.tpl-page-close:hover { background: var(--border-light); color: var(--text-primary); }

@media (max-width: 640px) {
  .tpl-page-crumb { display: none; }
  .tpl-page-bar-inner { padding: 0 var(--space-4); }
}
</style>
