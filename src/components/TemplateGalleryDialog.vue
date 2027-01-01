<template>
  <DialogRoot :open="open" @update:open="emit('update:open', $event)">
    <DialogPortal>
      <DialogOverlay class="tpl-gallery-overlay" />
      <DialogContent class="tpl-gallery-dialog">
        <DialogTitle class="sr-only">模板库</DialogTitle>

        <!-- Header -->
        <div class="tpl-gallery-header">
          <div class="tpl-gallery-title">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
            <span>模板库 · 各行业专业简历</span>
          </div>
          <Button class="tpl-gallery-close" @click="emit('update:open', false)">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </Button>
        </div>

        <!-- Hint -->
        <div class="tpl-gallery-hint">
          选择你的目标人群，一键套用专业排版与内容样例。套用会替换当前简历内容。
        </div>

        <!-- Toolbar: search + category filter -->
        <div class="tpl-gallery-toolbar">
          <div class="tpl-search">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input v-model="search" class="tpl-search-input" type="text" placeholder="搜索模板 / 行业 / 关键词" />
            <Button v-if="search" class="tpl-search-clear" @click="search = ''" aria-label="清除">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </Button>
          </div>
          <div class="tpl-cats">
            <Button
              v-for="c in categories"
              :key="c"
              class="tpl-cat"
              :class="{ 'is-active': activeCat === c }"
              @click="activeCat = c"
            >{{ c }}</Button>
          </div>
        </div>

        <!-- Gallery: grouped by 职业领域 (outer scroll keeps grid height automatic) -->
        <div class="tpl-gallery-scroll">
          <div v-for="grp in grouped" :key="grp.key" class="tpl-group">
            <div class="tpl-group-head">
              <span class="tpl-group-icon">{{ grp.icon }}</span>
              <span class="tpl-group-label">{{ grp.label }}</span>
              <span class="tpl-group-count">{{ grp.items.length }}</span>
            </div>
            <div class="tpl-gallery-grid">
              <div
                v-for="tpl in grp.items"
                :key="tpl.id"
                class="tpl-card"
              >
                <!-- Layout thumbnail -->
                <div class="tpl-card-thumb" :style="{ '--tpl-c': 'var(--primary-500)' }">
                  <div class="tpl-thumb-name">{{ tplName(tpl) }}</div>
                  <div class="tpl-thumb-role">{{ tplRole(tpl) }}</div>
                  <div class="tpl-thumb-sec" :class="thumbClass(tpl.data.config.titleStyle)"><i /><span class="tpl-thumb-title">个人优势</span></div>
                  <div class="tpl-thumb-line" style="width:94%" />
                  <div class="tpl-thumb-line" style="width:80%" />
                  <div class="tpl-thumb-sec" :class="thumbClass(tpl.data.config.titleStyle)"><i /><span class="tpl-thumb-title">工作经历</span></div>
                  <div class="tpl-thumb-line" style="width:88%" />
                  <div class="tpl-thumb-line" style="width:72%" />
                  <div class="tpl-thumb-sec" :class="thumbClass(tpl.data.config.titleStyle)"><i /><span class="tpl-thumb-title">专业技能</span></div>
                  <div class="tpl-thumb-line" style="width:90%" />
                  <div class="tpl-thumb-line" style="width:68%" />
                </div>

                <div class="tpl-card-body">
                  <div class="tpl-card-head">
                    <div class="tpl-card-name">{{ tpl.name }}</div>
                    <span class="tpl-card-chip" :style="{ color: 'var(--primary-600)', borderColor: 'var(--primary-300)' }">{{ tpl.industry }}</span>
                  </div>
                  <div class="tpl-card-desc">{{ tpl.description }}</div>
                  <div class="tpl-card-actions">
                    <Button class="tpl-card-btn tpl-card-btn--ghost" @click="openPreview(tpl)">预览</Button>
                    <Button class="tpl-card-btn tpl-card-btn--primary" :style="{ background: 'linear-gradient(135deg, var(--primary-600), var(--primary-500))' }" @click="useTemplate(tpl)">使用模板</Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div v-if="filtered.length === 0" class="tpl-gallery-empty">
          没有匹配的模板，换个关键词试试。
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>

  <!-- Preview of a built-in template -->
  <TemplatePreviewDialog
    v-if="previewTpl"
    v-model:open="previewOpen"
    :template="previewTpl"
    @load="applyPreview"
  />
</template>

<script setup lang="ts">
import Button from './ui/Button.vue'
import { ref, computed } from 'vue'
import { DialogRoot, DialogPortal, DialogOverlay, DialogContent, DialogTitle } from 'reka-ui'
import type { ResumeTemplate } from '../types'
import { useResumeStore } from '../stores/resume'
import { INDUSTY_TEMPLATES, TEMPLATE_GROUPS, type BuiltInTemplate } from '../templates/industryTemplates'
import TemplatePreviewDialog from './TemplatePreviewDialog.vue'
import { showConfirm } from '../utils/confirm'
import { toast } from '../utils/toast'

defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'update:open', value: boolean): void }>()
const store = useResumeStore()
const templates = INDUSTY_TEMPLATES

// ── 搜索 + 职业领域分组筛选 ──
const search = ref('')
const activeCat = ref('全部')
const categories = computed(() => ['全部', ...TEMPLATE_GROUPS.map(g => g.key)])
// 先按关键词过滤，再按职业领域聚合成分组
const filtered = computed(() => {
  const kw = search.value.trim().toLowerCase()
  return templates.filter(t => {
    const matchKw = !kw
      || t.name.toLowerCase().includes(kw)
      || t.industry.toLowerCase().includes(kw)
      || t.description.toLowerCase().includes(kw)
      || t.category.toLowerCase().includes(kw)
    return matchKw
  })
})
const grouped = computed(() => {
  return TEMPLATE_GROUPS
    .filter(g => activeCat.value === '全部' || activeCat.value === g.key)
    .map(g => ({ ...g, items: filtered.value.filter(t => t.category === g.key) }))
    .filter(g => g.items.length > 0)
})

// ── 缩略图辅助 ──
function tplName(t: BuiltInTemplate): string {
  return t.data.modules.find(m => m.type === 'personal')?.items?.[0]?.name || t.name
}
function tplRole(t: BuiltInTemplate): string {
  return t.data.modules.find(m => m.type === 'personal')?.items?.[0]?.position || t.industry
}
// 将模板的标题样式映射到缩略图的小标题样式类
function thumbClass(style?: string): string {
  const s = style || 'underline'
  if (['leftbar', 'thin-leftbar', 'grad-leftbar', 'grad-dual', 'grad-band'].includes(s)) return 't-leftbar'
  if (['pill', 'grad-pill', 'grad-shadow'].includes(s)) return 't-pill'
  if (['centerline', 'thin-center'].includes(s)) return 't-center'
  if (['dots', 'grad-fade'].includes(s)) return 't-dots'
  if (['minimal', 'thin-overline', 'thin-double', 'thin-box', 'thin-framed', 'thin-corner', 'thin-bracket'].includes(s)) return 't-minimal'
  return 't-underline' // underline / thin-underline / thin-underline-soft / grad-underline
}

const previewTpl = ref<ResumeTemplate | null>(null)
const previewOpen = ref(false)
// 当前预览 / 待套用的模板
const pending = ref<BuiltInTemplate | null>(null)

function wrap(tpl: BuiltInTemplate): ResumeTemplate {
  return {
    id: tpl.id,
    name: tpl.name,
    createdAt: tpl.data.meta.lastSaved,
    updatedAt: tpl.data.meta.lastSaved,
    data: tpl.data,
  }
}

function openPreview(tpl: BuiltInTemplate) {
  pending.value = tpl
  previewTpl.value = wrap(tpl)
  previewOpen.value = true
}

// 预览弹窗点「加载此模板」时触发
function applyPreview() {
  if (pending.value) {
    const name = pending.value.name
    store.importData(pending.value.data)
    previewOpen.value = false
    previewTpl.value = null
    pending.value = null
    emit('update:open', false)
    toast.success('模板加载成功', `已套用「${name}」`)
  }
}

async function useTemplate(tpl: BuiltInTemplate) {
  const ok = await showConfirm({
    title: '使用模板',
    description: `使用「${tpl.name}」模板将替换当前简历内容，确定继续？`,
  })
  if (ok) {
    store.importData(tpl.data)
    emit('update:open', false)
    toast.success('模板加载成功', `已套用「${tpl.name}」`)
  }
}
</script>
