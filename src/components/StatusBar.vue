<template>
  <div class="app-statusbar no-print shrink-0">
    <!-- Left: 可操作的完善提示 + 草稿保存状态 -->
    <div class="flex items-center" style="gap: var(--card-gap);">
      <span :title="`当前共 ${charCount} 字符`">
        {{ store.emptyModuleCount > 0 ? `还有 ${store.emptyModuleCount} 个模块待完善` : '资料已完整' }}
      </span>
      <span class="save-status-dot" :class="store.saveStatus" style="display: inline-block;" />
      <Transition name="flash">
        <span v-if="showSavedFlash" class="save-flash">草稿已保存 ✓</span>
      </Transition>
    </div>

    <!-- Center: 最近删除撤销 -->
    <div class="statusbar-center">
      <Transition name="flash">
        <span v-if="showUndoToast" class="undo-toast">
          已删除「{{ store.lastDeleted?.label }}」
          <Button class="undo-link" @click="onUndo">撤销</Button>
        </span>
      </Transition>
    </div>

    <!-- Right: 返回首页（模型切换等高级选项收进设置） -->
    <span class="flex items-center" style="gap: var(--normal-gap);">
      <Button class="ui-chip" tip="返回首页 / 营销页" @click="$emit('home')">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9.5L12 3l9 6.5"/><path d="M5 10v10h14V10"/></svg>
        首页
      </Button>
    </span>
  </div>
</template>

<script setup lang="ts">
import Button from './ui/Button.vue'
import { ref, watch } from 'vue'
import { useResumeStore } from '../stores/resume'

defineProps<{ charCount: number }>()
const store = useResumeStore()
const emit = defineEmits(['home'])

const showSavedFlash = ref(false)
let flashTimer: ReturnType<typeof setTimeout> | null = null
watch(() => store.saveFlashAt, (ts) => {
  if (!ts) return
  showSavedFlash.value = true
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => { showSavedFlash.value = false }, 2000)
})

const showUndoToast = ref(false)
let undoTimer: ReturnType<typeof setTimeout> | null = null
watch(() => store.undoToastAt, (ts) => {
  if (!ts) return
  showUndoToast.value = true
  if (undoTimer) clearTimeout(undoTimer)
  undoTimer = setTimeout(() => { showUndoToast.value = false }, 5000)
})
function onUndo() {
  store.undoLastDelete()
  showUndoToast.value = false
}

// emit 仅用于模板类型检查
void emit
</script>
