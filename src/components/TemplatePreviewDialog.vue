<template>
  <ResumePreviewDialog
    :open="open"
    mode="template"
    :preview-data="template.data"
    :heading="`模板预览 · ${template.name}`"
    @update:open="emit('update:open', $event)"
    @use-template="handleLoad"
  />
</template>

<script setup lang="ts">
import type { ResumeTemplate } from '../types'
import { showConfirm } from '../utils/confirm'
import ResumePreviewDialog from './ResumePreviewDialog.vue'

defineProps<{ template: ResumeTemplate; open: boolean }>()
const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'load'): void
}>()

async function handleLoad() {
  const ok = await showConfirm({
    title: '使用模板',
    description: '使用此模板将覆盖当前简历内容，确定继续？',
    confirmText: '使用此模板',
    cancelText: '取消',
  })
  if (ok) emit('load')
}
</script>
