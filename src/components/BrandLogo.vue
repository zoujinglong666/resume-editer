<template>
  <!-- 闪聘 Brand Mark：3/4 透视折纸飞机
       上翼（受光面）+ 下翼（阴影面）+ 中心机身折痕，尾端 V 形缺口
       16px 单色可辨，160px 渐变完整版 -->
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="闪聘"
  >
    <defs>
      <linearGradient :id="upperGradId" x1="19.5" y1="12" x2="4" y2="8" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#2bb39a" />
        <stop offset="100%" stop-color="#129c84" />
      </linearGradient>
    </defs>

    <!-- 上翼：机头 → 翼尖 → 尾翼 V 缺口 → 折痕回机头 -->
    <path
      d="M19.5 12 L5 7.5 L4 9 L9 11.5 Z"
      :fill="upperFill"
    />

    <!-- 中心机身折痕：机头 → 折痕终点（窄三角，增强体面感） -->
    <path
      d="M19.5 12 L9 11.5 L9 12.5 Z"
      :fill="bodyFill"
    />

    <!-- 下翼：机头 → 翼尖 → 尾翼 V 缺口 → 折痕回机头 -->
    <path
      d="M19.5 12 L5 16.5 L4 15 L9 12.5 Z"
      :fill="lowerFill"
    />
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    size?: number | string
    /** 品牌渐变完整版（Landing / 大图）；false = 单色精简版（顶栏小 mark） */
    gradient?: boolean
    /** 单色模式主色 */
    monoColor?: string
  }>(),
  {
    size: 22,
    gradient: false,
    monoColor: '#129c84',
  },
)

const upperGradId = `sp-upper-${Math.random().toString(36).slice(2, 9)}`

const upperFill = computed(() => {
  if (props.gradient) return `url(#${upperGradId})`
  return props.monoColor
})

// 下翼：渐变模式用深色；单色模式用主色 ~60% 透明度
const lowerFill = computed(() => {
  if (props.gradient) return '#0f7e6c'
  return `${props.monoColor}99`
})

// 机身折痕：渐变模式用更深色；单色模式用主色 ~30% 透明度
const bodyFill = computed(() => {
  if (props.gradient) return '#0a5e4f'
  return `${props.monoColor}4d`
})
</script>

<style scoped>
svg {
  display: block;
}
</style>
