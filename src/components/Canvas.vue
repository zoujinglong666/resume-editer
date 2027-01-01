<template>
  <div class="app-canvas-area" ref="scrollContainer">
    <!-- 起手式引导浮层：首次空白简历时，3 步砍冷启动 -->
    <div
      v-if="store.showOnboarding"
      class="onboarding-overlay no-print"
    >
      <div class="onboarding-card">
        <button class="onboarding-close" @click="store.dismissOnboarding()" aria-label="关闭引导">×</button>
        <h2 class="onboarding-title">三步拿到第一份简历</h2>
        <p class="onboarding-sub">选一个行业模板起步，改几个字就能导出。无需从空白开始。</p>
        <div class="onboarding-steps">
          <button class="onboarding-step" @click="store.requestOpenTemplateGallery = true">
            <span class="onboarding-step-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="13" y2="17"/></svg></span>
            <span class="onboarding-step-title">从模板开始</span>
            <span class="onboarding-step-desc">各行业专业简历，套用即带示例内容</span>
          </button>
          <button class="onboarding-step" @click="store.requestOpenAiOptimize = true">
            <span class="onboarding-step-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg></span>
            <span class="onboarding-step-title">粘贴 JD 优化</span>
            <span class="onboarding-step-desc">按目标岗位对齐你的经历</span>
          </button>
          <button class="onboarding-step" @click="store.requestOpenAiPanel = true">
            <span class="onboarding-step-icon"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.6L19 9.2l-4.3 2.4L13.8 16 12 20l-1.8-4-4.3-2.4L13 9.2z"/><path d="M19 14l.9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9z"/></svg></span>
            <span class="onboarding-step-title">AI 生成初稿</span>
            <span class="onboarding-step-desc">描述背景，自动写出一段简历</span>
          </button>
        </div>
        <button class="onboarding-skip" @click="store.dismissOnboarding()">我先自己写，跳过引导</button>
      </div>
    </div>

    <div ref="canvasEl" class="a4-canvas relative" id="resume-canvas">
      <!-- Page Break Lines -->
      <div
        v-for="n in pageBreakCount"
        v-if="store.showPageBreaks"
        :key="`pb-${n}`"
        class="page-break-line no-print"
        :style="{ top: `${n * 297}mm` }"
      >
        <span class="page-break-label">A4 分页线</span>
      </div>

      <!-- New Document Model Rendering -->
      <template v-if="store.useNewModel && store.docRef">
        <draggable
          :list="elementsList"
          item-key="id"
          handle=".drag-handle"
          animation="200"
          ghost-class="sortable-ghost"
          drag-class="sortable-drag"
          @end="onElementDragEnd"
        >
          <template #item="{ element: el }">
            <ContextMenuRoot @update:open="(o: boolean) => o && store.selectElement(el.id)">
              <ContextMenuTrigger as-child>
                <div
                  class="element-wrapper relative group"
                  :class="{ 'is-selected': store.selectedElementId === el.id }"
                  :data-element-id="el.id"
                  @click.stop="onElementClick(el.id)"
                >
                  <!-- Selection Indicator -->
                  <div
                    v-if="store.selectedElementId === el.id"
                    class="absolute -inset-1 rounded pointer-events-none"
                    style="border: 2px solid var(--accent-color); border-radius: 6px;"
                  />

                  <!-- Drag Handle -->
                  <Tip text="拖拽排序">
                    <span class="drag-handle absolute top-2 left-2 opacity-0 group-hover:opacity-100 transition-opacity z-20" style="cursor: move;">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="5" r="2"/><circle cx="15" cy="5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="19" r="2"/><circle cx="15" cy="19" r="2"/></svg>
                    </span>
                  </Tip>

                  <!-- Render Node -->
                  <RenderNode
                    :element="el"
                    :is-selected="store.selectedElementId === el.id"
                    @select="onElementSelect"
                  />
                </div>
              </ContextMenuTrigger>
              <ContextMenuPortal>
                <ContextMenuContent class="rk-context-content" :collision-padding="8">
                  <template v-for="(item, idx) in elementMenuItemsFor(el.id)" :key="idx">
                    <ContextMenuSeparator v-if="item.divider" class="rk-context-separator" />
                    <ContextMenuItem
                      v-else
                      class="rk-context-item"
                      :disabled="item.disabled"
                      :data-danger="item.danger ? '' : undefined"
                      @select="item.action?.()"
                    >
                      <span v-if="item.icon" class="rk-context-icon" v-html="item.icon" />
                      <span class="rk-context-label">{{ item.label }}</span>
                      <span v-if="item.shortcut" class="rk-context-shortcut">{{ item.shortcut }}</span>
                    </ContextMenuItem>
                  </template>
                </ContextMenuContent>
              </ContextMenuPortal>
            </ContextMenuRoot>
          </template>
        </draggable>

        <!-- Empty state -->
        <div v-if="store.getElements.length === 0" class="text-center py-20 text-[var(--text-muted)]">
          暂无元素，请添加内容
        </div>
      </template>

      <!-- Old Module-based Rendering (Fallback) -->
      <template v-else>
        <!-- Draggable Module List -->
        <draggable
          :list="store.modules"
          item-key="id"
          handle=".drag-handle"
          animation="200"
          ghost-class="sortable-ghost"
          drag-class="sortable-drag"
          @end="onDragEnd"
        >
          <template #item="{ element: mod }">
            <ContextMenuRoot @update:open="(o: boolean) => o && store.selectModule(mod.id)">
              <ContextMenuTrigger as-child>
                <div
                  v-show="mod.visible"
                  class="module-section relative group"
                  :class="[
                    store.selectedModuleId === mod.id ? 'is-selected' : '',
                    `title-style-${store.config.titleStyle || 'underline'}`,
                    `module-type-${mod.type}`
                  ]"
                  :data-module-id="mod.id"
                  @click.stop="onModuleClick(mod.id)"
                >
              <!-- Selection outline indicator -->
              <div
                v-if="store.selectedModuleId === mod.id"
                class="absolute -inset-1 rounded pointer-events-none no-print"
                style="border: 1.5px solid var(--primary-500); border-radius: 6px; box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary-500) 8%, transparent);"
              />

              <!-- Module Header -->
              <div class="flex items-center relative z-10" style="gap: var(--tight-gap); margin-bottom: var(--space-2);">
                <Tip text="拖拽排序">
                  <span class="drag-handle">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="5" r="2"/><circle cx="15" cy="5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="19" r="2"/><circle cx="15" cy="19" r="2"/></svg>
                  </span>
                </Tip>
                <h2
                  v-show="!mod.hideTitle"
                  class="module-title flex-1 cursor-text"
                  contenteditable="true"
                  :data-placeholder="'模块标题'"
                  @blur="updateModuleTitle(mod.id, $event)"
                  @paste="onPaste($event)"
                  @click.stop
                >{{ mod.title }}</h2>
                <Tip :text="mod.hideTitle ? '显示标题' : '隐藏标题'">
                  <span
                    class="title-toggle no-print"
                    :class="{ hidden: mod.hideTitle }"
                    @click.stop="store.toggleModuleTitle(mod.id)"
                  >
                  <svg v-if="!mod.hideTitle" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16"/><path d="M4 12h16"/></svg>
                  <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h6"/><path d="M14 7h6"/><path d="M4 12h16"/><line x1="4" y1="16" x2="20" y2="8" stroke-width="1.5"/></svg>
                </span>
                </Tip>
                <Tip text="显示/隐藏">
                  <span
                    class="eye-toggle no-print"
                    :class="{ hidden: !mod.visible }"
                    @click.stop="store.toggleModuleVisibility(mod.id)"
                  >
                  <svg v-if="mod.visible" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19m-6.72-1.07a3 3 0 11-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
                </span>
                </Tip>
              </div>

              <!-- Module Content by Type -->
              <div class="relative z-10">
                <PersonalInfoModule v-if="mod.type === 'personal'" :module="mod" />
                <EducationModule v-else-if="mod.type === 'education'" :module="mod" />
                <ExperienceModule v-else-if="mod.type === 'experience' || (mod.type === 'project' && mod.title === '专业经历')" :module="mod" />
                <ProjectModule v-else-if="mod.type === 'project'" :module="mod" />
                <SkillModule v-else-if="mod.type === 'skill'" :module="mod" />
                <StrengthModule v-else-if="mod.type === 'strength'" :module="mod" />
                <CustomModule v-else-if="mod.type === 'custom'" :module="mod" />
              </div>

              <!-- 空模块提示：避免用户以为「坏了」 -->
              <div
                v-if="['experience', 'education', 'project'].includes(mod.type) && (mod.items?.length ?? 0) === 0"
                class="module-empty-hint no-print"
              >
                <div class="module-empty-title">「{{ mod.title }}」还没有内容</div>
                <div class="module-empty-sub">点击下方「＋ 添加条目」开始填写，或先编辑其它模块</div>
              </div>

              <!-- Add Item Button -->
              <Button
                v-if="mod.type === 'personal'"
                class="add-item-btn no-print"
                style="display: none;"
              >+</Button>
              <Button
                v-else-if="mod.type === 'skill'"
                class="add-item-btn no-print"
                @click.stop="store.addItem(mod.id)"
              >+ 添加技能</Button>
              <Button
                v-else-if="mod.type === 'strength'"
                class="add-item-btn no-print"
                @click.stop="store.addItem(mod.id)"
              >+ 添加优势</Button>
              <Button
                v-else
                class="add-item-btn no-print"
                @click.stop="store.addItem(mod.id)"
              >+ 添加条目</Button>
                </div>
              </ContextMenuTrigger>
              <ContextMenuPortal>
                <ContextMenuContent class="rk-context-content" :collision-padding="8">
                  <template v-for="(item, idx) in moduleMenuItemsFor(mod.id)" :key="idx">
                    <ContextMenuSeparator v-if="item.divider" class="rk-context-separator" />
                    <ContextMenuItem
                      v-else
                      class="rk-context-item"
                      :disabled="item.disabled"
                      :data-danger="item.danger ? '' : undefined"
                      @select="item.action?.()"
                    >
                      <span v-if="item.icon" class="rk-context-icon" v-html="item.icon" />
                      <span class="rk-context-label">{{ item.label }}</span>
                      <span v-if="item.shortcut" class="rk-context-shortcut">{{ item.shortcut }}</span>
                    </ContextMenuItem>
                  </template>
                </ContextMenuContent>
              </ContextMenuPortal>
            </ContextMenuRoot>
          </template>
        </draggable>

        <!-- Empty state hint -->
        <div v-if="!store.modules.some(m => m.visible)" class="text-center py-20 text-[var(--text-muted)]">
          所有模块已隐藏，请在左侧面板开启显示
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import Button from './ui/Button.vue'
import Tip from './ui/Tip.vue'
import { ref, watch, nextTick, computed, onMounted } from 'vue'
import draggable from 'vuedraggable'
import { useResumeStore } from '../stores/resume'
import { showConfirm } from '../utils/confirm'
import RenderNode from './editor/RenderNode.vue'
// ResumeModule type not used directly in template
import PersonalInfoModule from './modules/PersonalInfoModule.vue'
import EducationModule from './modules/EducationModule.vue'
import ExperienceModule from './modules/ExperienceModule.vue'
import ProjectModule from './modules/ProjectModule.vue'
import SkillModule from './modules/SkillModule.vue'
import StrengthModule from './modules/StrengthModule.vue'
import CustomModule from './modules/CustomModule.vue'
import {
  ContextMenuRoot,
  ContextMenuTrigger,
  ContextMenuPortal,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
} from 'reka-ui'
import type { ContextMenuItem as MenuItem } from './ItemContextMenu.vue'
import type { ResumeElement } from '../types'

const store = useResumeStore()
const canvasEl = ref<HTMLElement | null>(null)
const scrollContainer = ref<HTMLElement | null>(null)

// ---- Page Break Lines ----
const pageBreakCount = ref(0)

function updatePageBreakCount() {
  if (!canvasEl.value) return
  const pxPerMm = 96 / 25.4
  const heightMm = canvasEl.value.scrollHeight / pxPerMm
  pageBreakCount.value = Math.max(0, Math.floor(heightMm / 297))
}

onMounted(() => {
  updatePageBreakCount()
  const ro = new ResizeObserver(() => updatePageBreakCount())
  if (canvasEl.value) ro.observe(canvasEl.value)
})

// ---- Element Context Menu (Reka UI) ----

// ---- Module Context Menu (Reka UI) ----

// ---- Computed ----

// Writable computed for draggable (new model)
const elementsList = computed<ResumeElement[]>({
  get() {
    return store.getElements
  },
  set(newElements: ResumeElement[]) {
    // Update order of elements based on new order from drag
    if (!store.docRef || !store.currentPage) return
    const page = store.currentPage
    newElements.forEach((el, index) => {
      const element = page.elements.find(e => e.id === el.id)
      if (element) {
        element.order = index
      }
    })
  }
})

function moduleMenuItemsFor(moduleId: string): MenuItem[] {
  const mod = store.modules.find(m => m.id === moduleId)
  if (!mod) return []

  const visModules = store.modules.filter(m => m.visible)
  const idx = visModules.findIndex(m => m.id === moduleId)
  const isFirst = idx <= 0
  const isLast = idx >= visModules.length - 1

  const items: MenuItem[] = []

  items.push({
    label: mod.visible ? '隐藏模块' : '显示模块',
    icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    action: () => store.toggleModuleVisibility(moduleId)
  })

  items.push({ label: '', divider: true })

  items.push({
    label: '重命名模块',
    icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    action: () => {
      nextTick(() => {
        const el = canvasEl.value?.querySelector(`[data-module-id="${moduleId}"] .module-title`) as HTMLElement | null
        el?.focus()
      })
    }
  })

  items.push({ label: '', divider: true })

  if (!isFirst) {
    items.push({
      label: '上移模块',
      icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><polyline points="5 12 12 5 19 12"/></svg>',
      action: () => swapModuleOrder(moduleId, 'up')
    })
  }
  if (!isLast) {
    items.push({
      label: '下移模块',
      icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><polyline points="19 12 12 19 5 12"/></svg>',
      action: () => swapModuleOrder(moduleId, 'down')
    })
  }

  items.push({ label: '', divider: true })

  if (mod.type !== 'personal') {
    const typeNames: Record<string, string> = {
      education: '教育条目', experience: '工作条目',
      project: '项目条目', skill: '技能', strength: '优势',
      custom: '自定义条目'
    }
    items.push({
      label: `添加${typeNames[mod.type] || '条目'}`,
      icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
      action: () => store.addItem(moduleId)
    })
  }

  if (mod.type !== 'personal') {
    items.push({ label: '', divider: true })
    items.push({
      label: '删除模块',
      icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
      danger: true,
      action: async () => {
        const ok = await showConfirm({
          title: '删除模块',
          description: `确定删除「${mod.title}」吗？该模块下的所有内容都会被移除。`,
          confirmText: '删除',
          cancelText: '取消',
        })
        if (ok) store.removeModule(moduleId)
      }
    })
  }

  return items
}

function swapModuleOrder(moduleId: string, dir: 'up' | 'down') {
  const visModules = store.modules.filter(m => m.visible)
  const idx = visModules.findIndex(m => m.id === moduleId)
  if (idx < 0) return
  if (dir === 'up' && idx > 0) {
    const prev = visModules[idx - 1]
    const curr = visModules[idx]
    const tmp = prev.order
    prev.order = curr.order
    curr.order = tmp
  }
  if (dir === 'down' && idx < visModules.length - 1) {
    const curr = visModules[idx]
    const next = visModules[idx + 1]
    const tmp = curr.order
    curr.order = next.order
    next.order = tmp
  }
}

// ---- New Model: Element Operations ----

function onElementClick(elementId: string) {
  store.selectElement(elementId)
}

function onElementSelect(elementId: string) {
  store.selectElement(elementId)
}

function elementMenuItemsFor(elementId: string): MenuItem[] {
  const element = store.getElements.find(e => e.id === elementId)
  if (!element) return []

  const typeNames: Record<string, string> = {
    'text': '文本',
    'heading': '标题',
    'paragraph': '段落',
    'rich-text': '富文本',
    'divider': '分割线',
    'module': '模块',
    'item': '条目',
    'image': '图片',
    'avatar': '头像',
    'shape': '形状',
    'icon': '图标',
    'skill-bar': '技能条'
  }

  const items: MenuItem[] = []

  items.push({
    label: `元素类型: ${typeNames[element.type] || element.type}`,
    icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="13" y2="17"/></svg>',
    disabled: true
  })

  items.push({ label: '', divider: true })

  if (['text', 'heading', 'paragraph', 'rich-text'].includes(element.type)) {
    items.push({
      label: '编辑内容',
      icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
      action: () => {
        // Focus will be handled by RenderNode's dblclick
      }
    })
    items.push({ label: '', divider: true })
  }

  items.push({
    label: '删除元素',
    icon: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>',
    danger: true,
    action: () => store.removeElement(elementId)
  })

  return items
}

function onElementDragEnd() {
  // Order is updated via the writable computed in elementsList
}

// ---- Expose ----

defineExpose({ canvasEl })

function onDragEnd() {
  // Order is already updated by vuedraggable via the list binding
}

function onModuleClick(moduleId: string) {
  store.selectModule(moduleId)
}

function updateModuleTitle(moduleId: string, e: FocusEvent) {
  const el = e.target as HTMLElement
  store.updateModule(moduleId, { title: el.innerText })
}

function onPaste(e: ClipboardEvent) {
  e.preventDefault()
  const text = e.clipboardData?.getData('text/plain') || ''
  document.execCommand('insertText', false, text)
}

// Watch for selection changes — scroll the module into view
watch(() => store.selectedModuleId, (newId) => {
  if (!newId) return
  nextTick(() => {
    const el = canvasEl.value?.querySelector(`[data-module-id="${newId}"]`)
    if (el && scrollContainer.value) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  })
})

// Watch for element selection changes — scroll the element into view
watch(() => store.selectedElementId, (newId) => {
  if (!newId) return
  nextTick(() => {
    const el = canvasEl.value?.querySelector(`[data-element-id="${newId}"]`)
    if (el && scrollContainer.value) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  })
})
</script>

<style scoped>
/* ===== Onboarding overlay (起手式引导浮层) ===== */
.onboarding-overlay {
  position: absolute;
  inset: 0;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(251, 252, 252, 0.72);
  backdrop-filter: saturate(1.2) blur(2px);
  padding: 24px;
}
.onboarding-card {
  position: relative;
  width: 100%;
  max-width: 620px;
  background: var(--surface-color, #fff);
  border: 1px solid var(--hairline, rgba(0,0,0,0.08));
  border-radius: 18px;
  box-shadow: 0 24px 60px -20px rgba(15, 30, 40, 0.25);
  padding: 32px 32px 26px;
}
.onboarding-close {
  position: absolute;
  top: 14px;
  right: 16px;
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--text-muted, #94a3b8);
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}
.onboarding-close:hover { background: rgba(0,0,0,0.05); color: var(--text-secondary, #475569); }
.onboarding-title {
  margin: 0 0 8px;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--text-primary, #10161c);
}
.onboarding-sub {
  margin: 0 0 22px;
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-secondary, #475569);
}
.onboarding-steps {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.onboarding-step {
  display: flex;
  flex-direction: column;
  gap: 6px;
  text-align: left;
  padding: 16px 14px;
  border-radius: 14px;
  border: 1px solid var(--hairline, rgba(0,0,0,0.08));
  background: var(--surface-sunken, #f6f8f9);
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
}
.onboarding-step:hover {
  transform: translateY(-3px);
  border-color: var(--primary-500, #0F7E6C);
  box-shadow: 0 12px 28px -12px color-mix(in srgb, var(--primary-500) 40%, transparent);
}
.onboarding-step-icon { font-size: 22px; line-height: 1; }
.onboarding-step-title { font-size: 15px; font-weight: 700; color: var(--text-primary, #10161c); }
.onboarding-step-desc { font-size: 12px; line-height: 1.5; color: var(--text-muted, #94a3b8); }
.onboarding-skip {
  display: block;
  width: 100%;
  margin-top: 18px;
  padding: 10px;
  border: none;
  background: transparent;
  color: var(--text-muted, #94a3b8);
  font-size: 13px;
  cursor: pointer;
  transition: color 0.15s ease;
}
.onboarding-skip:hover { color: var(--text-secondary, #475569); }

/* ===== 空模块提示 ===== */
.module-empty-hint {
  padding: 20px 12px 6px;
  text-align: center;
  line-height: 1.6;
}
.module-empty-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary, #475569);
}
.module-empty-sub {
  margin-top: 2px;
  font-size: 12px;
  color: var(--text-muted, #94a3b8);
}
@media (max-width: 640px) {
  .onboarding-steps { grid-template-columns: 1fr; }
}

/* Element wrapper styles for new model */
.element-wrapper {
  position: relative;
  transition: all 0.2s ease;
  margin-bottom: 4px;
}

.element-wrapper:last-child {
  margin-bottom: 0;
}

.element-wrapper:hover {
  background-color: color-mix(in srgb, var(--primary-500) 4%, transparent);
}

.element-wrapper.is-selected {
  z-index: 10;
}

.element-wrapper .drag-handle {
  opacity: 0;
  transition: opacity 0.2s ease;
}

.element-wrapper:hover .drag-handle {
  opacity: 0.6;
}

.element-wrapper.is-selected .drag-handle {
  opacity: 0.8;
}

/* Page break indicator line */
.page-break-line {
  position: absolute;
  left: 0;
  right: 0;
  border-top: 2px dashed var(--border-color);
  pointer-events: none;
  z-index: 5;
}
.page-break-label {
  position: absolute;
  right: 8px;
  top: -18px;
  font-size: 10px;
  color: var(--text-muted);
  background: var(--surface-color);
  padding: 0 4px;
  border-radius: 2px;
}
@media (prefers-reduced-motion: reduce) {
  .onboarding-step:hover { transform: none; }
}
</style>
