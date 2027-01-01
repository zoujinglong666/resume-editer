<template>
  <AlertDialogRoot :open="open" @update:open="onOpenChange">
    <AlertDialogPortal>
      <AlertDialogOverlay class="uc-overlay" />
      <AlertDialogContent class="uc-dialog" @open-auto-focus.prevent>
        <AlertDialogTitle class="uc-title">{{ title }}</AlertDialogTitle>
        <AlertDialogDescription v-if="description" class="uc-desc">
          {{ description }}
        </AlertDialogDescription>
        <div class="uc-actions">
          <Button type="button" class="uc-btn uc-btn--ghost" @click="emit('cancel')">
            {{ cancelText }}
          </Button>
          <Button
            v-if="showDiscard"
            type="button"
            class="uc-btn uc-btn--danger"
            @click="emit('discard')"
          >
            {{ discardText }}
          </Button>
          <Button
            v-if="showSave"
            type="button"
            class="uc-btn uc-btn--primary"
            @click="emit('save')"
          >
            {{ saveText }}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialogPortal>
  </AlertDialogRoot>
</template>

<script setup lang="ts">
import { AlertDialogContent, AlertDialogDescription, AlertDialogOverlay, AlertDialogPortal, AlertDialogRoot, AlertDialogTitle } from 'reka-ui'
import Button from './ui/Button.vue'

const props = withDefaults(defineProps<{
  open: boolean
  title: string
  description?: string
  cancelText?: string
  discardText?: string
  saveText?: string
  showDiscard?: boolean
  showSave?: boolean
}>(), {
  cancelText: '取消',
  discardText: '放弃修改',
  saveText: '保存修改',
  showDiscard: true,
  showSave: true,
})

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'cancel'): void
  (e: 'discard'): void
  (e: 'save'): void
}>()

function onOpenChange(value: boolean) {
  emit('update:open', value)
}
void props
</script>

<style scoped>
.uc-overlay {
  position: fixed;
  inset: 0;
  z-index: 3000;
  background: rgba(13, 22, 28, 0.55);
  backdrop-filter: blur(4px);
  animation: uc-fade 0.14s ease-out;
}
@keyframes uc-fade { from { opacity: 0 } to { opacity: 1 } }
.uc-dialog {
  position: fixed;
  top: 50%;
  left: 50%;
  z-index: 3001;
  width: min(460px, calc(100vw - 32px));
  transform: translate(-50%, -50%);
  padding: 22px;
  background: var(--surface-color);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-lg);
  animation: uc-pop 0.16s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes uc-pop {
  from { opacity: 0; transform: translate(-50%, -46%) scale(0.985); }
  to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
}
.uc-title {
  margin: 0 0 8px;
  font-size: 17px;
  font-weight: 800;
  color: var(--text-primary);
}
.uc-desc {
  margin: 0 0 18px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-secondary);
}
.uc-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}
.uc-btn {
  padding: 8px 14px;
  border-radius: 9px;
  border: 1px solid var(--hairline);
  background: var(--surface-color);
  color: var(--text-secondary);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.uc-btn:hover { background: var(--surface-sunken); }
.uc-btn--primary {
  background: var(--primary-600);
  border-color: var(--primary-600);
  color: #fff;
}
.uc-btn--primary:hover { background: var(--primary-700); }
.uc-btn--danger {
  color: var(--color-error);
  border-color: color-mix(in srgb, var(--color-error) 35%, var(--hairline));
  background: color-mix(in srgb, var(--color-error) 8%, var(--surface-color));
}
.uc-btn--danger:hover { background: color-mix(in srgb, var(--color-error) 14%, var(--surface-color)); }
.uc-btn--ghost { border-color: transparent; background: transparent; }
.uc-btn:focus-visible {
  outline: 2px solid var(--primary-400, #5fd0ba);
  outline-offset: 2px;
}
</style>
