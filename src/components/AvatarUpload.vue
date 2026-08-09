<template>
  <div>
    <!-- Avatar Preview -->
    <div v-if="store.avatar.url" class="flex items-center" style="margin-bottom: var(--normal-gap); gap: var(--normal-gap);">
      <div
        class="avatar-container"
        :class="store.avatar.shape === 'circle' ? 'avatar-circle' : 'avatar-rounded'"
        :style="{ width: (store.avatar.width ?? 72) + 'px', height: (store.avatar.height ?? 72) + 'px' }"
      >
        <img :src="store.avatar.url" alt="头像" style="width:100%;height:100%;" />
      </div>
      <Button @click="removeAvatar" class="text-xs text-[var(--color-error)] hover:underline">移除</Button>
    </div>

    <!-- Upload Button -->
    <label class="block w-full">
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        class="hidden"
        @change="onFileChange"
      />
      <div class="avatar-upload-zone">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
        <span>{{ store.avatar.url ? '更换头像' : '点击上传头像' }}</span>
        <span class="avatar-upload-hint">JPG / PNG, ≤2MB</span>
      </div>
    </label>

    <!-- Shape Toggle -->
    <div v-if="store.avatar.url" class="flex items-center" style="margin-top: var(--space-2_5); gap: var(--tight-gap);">
      <span class="avatar-shape-label">形状</span>
      <Button
        @click="setShape('circle')"
        class="avatar-shape-btn"
        :class="{ active: store.avatar.shape === 'circle' }"
      >圆形</Button>
      <Button
        @click="setShape('rounded')"
        class="avatar-shape-btn"
        :class="{ active: store.avatar.shape === 'rounded' }"
      >圆角矩形</Button>
    </div>

    <!-- Size (width / height) -->
    <div v-if="store.avatar.url" class="avatar-size-row">
      <span class="avatar-shape-label">尺寸 (px)</span>
      <div class="avatar-size-inputs">
        <label class="avatar-size-field">
          <span>宽</span>
          <input
            type="number" min="24" max="200" step="1"
            class="ui-input ui-input--dark avatar-size-input"
            :value="store.avatar.width ?? 72"
            @input="onSizeInput('width', $event)"
          />
        </label>
        <label class="avatar-size-field">
          <span>高</span>
          <input
            type="number" min="24" max="200" step="1"
            class="ui-input ui-input--dark avatar-size-input"
            :value="store.avatar.height ?? 72"
            @input="onSizeInput('height', $event)"
          />
        </label>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import Button from './ui/Button.vue'
import { useResumeStore } from '../stores/resume'
import { showAlert } from '../utils/confirm'

const store = useResumeStore()

async function onFileChange(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return

  // Validate size (max 2MB)
  if (file.size > 2 * 1024 * 1024) {
    await showAlert({ title: '图片过大', description: '图片大小不能超过 2MB。' })
    return
  }

  const reader = new FileReader()
  reader.onload = () => {
    compressAndStore(reader.result as string, file.type)
  }
  reader.readAsDataURL(file)
}

function compressAndStore(dataUrl: string, mimeType: string) {
  const img = new Image()
  img.onload = () => {
    const canvas = document.createElement('canvas')
    const MAX_WIDTH = 400
    let { width, height } = img

    if (width > MAX_WIDTH) {
      height = (height * MAX_WIDTH) / width
      width = MAX_WIDTH
    }

    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0, width, height)

    const compressed = canvas.toDataURL(mimeType === 'image/png' ? 'image/webp' : 'image/jpeg', 0.8)
    store.setAvatar(compressed, store.avatar.shape || 'circle')
  }
  img.src = dataUrl
}

function setShape(shape: 'circle' | 'rounded') {
  if (store.avatar.url) {
    store.setAvatar(store.avatar.url, shape)
  }
}
function onSizeInput(which: 'width' | 'height', e: Event) {
  const raw = Number((e.target as HTMLInputElement).value)
  const v = Number.isFinite(raw) ? Math.min(200, Math.max(24, Math.round(raw))) : 72
  const w = which === 'width' ? v : (store.avatar.width ?? 72)
  const h = which === 'height' ? v : (store.avatar.height ?? 72)
  store.setAvatarSize(w, h)
}

function removeAvatar() {
  store.setAvatar('', 'circle')
}
</script>
