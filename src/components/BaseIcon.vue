<template>
  <Icon
    v-if="isIconify"
    :icon="iconifyName"
    :width="size"
    :height="size"
    :stroke-width="strokeWidth"
  />
  <component
    v-else-if="lucideComp"
    :is="lucideComp"
    :size="size"
    :stroke-width="strokeWidth"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import * as LucideIcons from 'lucide-vue-next'
import { Icon } from '@iconify/vue'

const props = withDefaults(
  defineProps<{
    name?: string | null
    size?: number
    strokeWidth?: number
  }>(),
  { size: 18, strokeWidth: 2 },
)

// lucide 运行时导出的非图标名称，需排除
const EXCLUDE = new Set(['Icon', 'createLucideIcon', 'default', 'icons'])

// 含冒号视为 iconify（如 "mdi:home"），否则视为 lucide 图标名
const isIconify = computed(() => !!props.name && props.name.includes(':'))

// 收窄给 iconify 组件使用，避免 null 类型报错
const iconifyName = computed(() => (isIconify.value ? (props.name as string) : ''))

const lucideComp = computed(() => {
  if (!props.name || isIconify.value) return null
  const comp = (LucideIcons as Record<string, unknown>)[props.name]
  if (comp && (typeof comp === 'object' || typeof comp === 'function') && !EXCLUDE.has(props.name)) {
    return comp as never
  }
  return null
})
</script>
