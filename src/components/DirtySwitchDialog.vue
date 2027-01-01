<template>
  <UnsavedChangesDialog
    :open="!!store.pendingSwitchVersionId"
    title="当前版本有未保存的修改"
    :description="description"
    cancel-text="取消"
    discard-text="放弃修改并切换"
    save-text="保存并切换"
    @cancel="store.resolvePendingSwitch('cancel')"
    @discard="store.resolvePendingSwitch('discard')"
    @save="store.resolvePendingSwitch('save')"
    @update:open="onOpenChange"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useResumeStore } from '../stores/resume'
import UnsavedChangesDialog from './UnsavedChangesDialog.vue'

const store = useResumeStore()

const description = computed(() => {
  const currentName = store.activeVersionName || '未命名版本'
  const targetName = store.versions.find(v => v.id === store.pendingSwitchVersionId)?.name || '目标版本'
  return `当前版本「${currentName}」的草稿修改还没有写入版本快照。切换到「${targetName}」会替换当前内容。`
})

function onOpenChange(open: boolean) {
  if (!open) store.resolvePendingSwitch('cancel')
}
</script>
