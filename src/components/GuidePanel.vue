<template>
  <div class="app-sidebar no-print">
    <!-- Template Gallery Entry (persistent) -->
    <Button class="template-gallery-trigger" @click="goTemplates">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
      模板库 · 各行业专业简历
    </Button>

    <!-- 0 版本：友好空状态 + 明确首要操作 -->
    <div
      v-if="!store.versions.length"
      class="sidebar-version-card sidebar-version-card--empty"
      role="button"
      tabindex="0"
      @click="$emit('open-versions')"
      @keydown.enter="$emit('open-versions')"
    >
      <div class="sidebar-version-top">
        <span class="sidebar-version-label">岗位版本</span>
        <span class="sidebar-version-count">0 份</span>
      </div>
      <div class="sidebar-version-empty-title">还没有岗位版本</div>
      <div class="sidebar-version-empty-desc">按目标岗位保存版本，投不同 JD 时一键切换，内容互不改写。</div>
      <div class="sidebar-version-empty-cta">新建岗位版本</div>
    </div>

    <!-- 当前岗位版本入口（常驻，点击打开版本管理器） -->
    <div
      v-else
      class="sidebar-version-card"
      role="button"
      tabindex="0"
      @click="$emit('open-versions')"
      @keydown.enter="$emit('open-versions')"
    >
      <div class="sidebar-version-top">
        <span class="sidebar-version-label">岗位版本</span>
        <span class="sidebar-version-count">{{ store.versions.length }} 份</span>
      </div>
      <div class="sidebar-version-name">
        {{ store.activeVersionName || '点击选择版本' }}
      </div>
      <div class="sidebar-version-meta">
        <template v-if="store.activeVersionId">
          <span
            v-if="store.activeVersionDirty"
            class="sidebar-version-tag sidebar-version-tag--warn"
            title="草稿已自动保存，但版本快照尚未更新"
          >版本待更新</span>
          <span v-else class="sidebar-version-tag sidebar-version-tag--ok">已同步到版本</span>
        </template>
        <span v-else class="sidebar-version-tag sidebar-version-tag--warn">未选择版本</span>
        <span v-if="store.activeVersion?.targetRole" class="sidebar-version-role">{{ store.activeVersion.targetRole }}</span>
        <span v-if="store.activeVersion?.jobDescription" class="sidebar-version-jd">已关联 JD</span>
        <span v-else-if="store.activeVersionId" class="sidebar-version-jd sidebar-version-jd--empty">未关联 JD</span>
      </div>
      <div class="sidebar-version-hint">草稿自动保存 · 更新版本快照需手动保存</div>
      <div class="sidebar-version-cta">管理岗位版本</div>
    </div>

    <!-- Phase 1: Fill mode -->
    <template v-if="store.currentPhase === 'fill'">
      <div class="panel-section">
        <div class="panel-section-title">完成进度</div>
        <ProgressRing
          :percentage="store.overallCompletion"
          :label="`${store.emptyModuleCount} 个模块待填写`"
        />
      </div>

      <div class="panel-section">
        <div class="panel-section-title">填写提示</div>
        <div class="text-xs leading-relaxed" style="color: var(--sidebar-muted); display: flex; flex-direction: column; gap: var(--normal-gap);">
          <p>点击左侧模块列表，或直接在画布上点击要编辑的模块。</p>
          <p>标题带 <span style="color: var(--color-error);">*</span> 的字段建议必填。</p>
          <p class="flex items-center" style="gap: var(--tight-gap);">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="5" r="2"/><circle cx="15" cy="5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="9" cy="19" r="2"/><circle cx="15" cy="19" r="2"/></svg>
            拖拽模块可调整顺序
          </p>
          <p>快捷键：<kbd style="padding: var(--space-0_5) var(--space-1); background: rgba(255,255,255,0.08); border-radius: 3px; font-size: 11px; font-family: var(--font-mono);">Ctrl+Z</kbd> 撤销，<kbd style="padding: var(--space-0_5) var(--space-1); background: rgba(255,255,255,0.08); border-radius: 3px; font-size: 11px; font-family: var(--font-mono);">Ctrl+Y</kbd> 重做</p>
        </div>
      </div>

      <div class="panel-section" style="border-bottom: none;">
        <div class="panel-section-title">模块填写状态</div>
        <div style="display: flex; flex-direction: column; gap: var(--space-0_5);">
          <div
            v-for="mod in store.modules"
            :key="mod.id"
            class="sidebar-module-row flex items-center justify-between cursor-pointer"
            :class="{ 'is-selected': store.selectedModuleId === mod.id }"
            @click="store.selectModule(mod.id)"
          >
            <span class="truncate flex-1">{{ mod.title }}</span>
            <span
              v-if="store.completionByModule[mod.id] && store.completionByModule[mod.id].filled < store.completionByModule[mod.id].total"
              class="module-completion-badge shrink-0"
              :class="getBadgeClass(mod.id)"
            >
              {{ store.completionByModule[mod.id].filled }}/{{ store.completionByModule[mod.id].total }}
            </span>
          </div>
        </div>
      </div>
    </template>

    <!-- Phase 2: Style mode -->
    <template v-if="store.currentPhase === 'style'">
      <div class="panel-section" style="border-bottom: none;">
        <Button class="reset-appearance-btn" @click="store.resetAppearance()" tip="将主题、字体、间距等外观恢复为默认设置">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>
          恢复默认设置
        </Button>
      </div>

      <!-- Theme -->
      <div class="panel-section">
        <div class="panel-section-title">主题</div>
        <div class="flex flex-wrap" style="gap: var(--normal-gap);">
          <template v-for="theme in themes" :key="theme.id">
            <Button
              class="theme-dot"
              :class="{ active: store.config.theme === theme.id }"
              :style="{ background: theme.primaryColor }"
              :tip="theme.name"
              @click="store.applyTheme(theme.id)"
            />
          </template>
        </div>
        <div class="theme-preview-bar">
          <span class="theme-preview-name">{{ themeNames[store.config.theme] || '自定义' }}</span>
          <span class="theme-preview-hint">实时预览</span>
        </div>
        <div class="theme-custom-row">
          <span class="sidebar-label" style="margin-bottom: 0;">自定义</span>
          <div class="color-picker-wrapper">
            <input type="color" :value="store.config.primaryColor" @input="store.setPrimaryColor(($event.target as HTMLInputElement).value)" />
          </div>
          <span class="theme-custom-hex">{{ store.config.primaryColor }}</span>
        </div>
      </div>

      <!-- Layout Preset（版式预设：一键切换整体版式） -->
      <div class="panel-section">
        <div class="panel-section-title">版式</div>
        <div class="layout-preset-grid">
          <button
            v-for="p in store.LAYOUT_PRESETS"
            :key="p.id"
            class="layout-preset-btn"
            :class="{ active: isActiveLayout(p) }"
            :tip="p.desc"
            @click="store.applyLayoutPreset(p.id)"
          >
            <span class="layout-preset-name">{{ p.name }}</span>
            <span class="layout-preset-meta">{{ p.fontSize }}px · {{ p.lineHeight }}</span>
          </button>
        </div>
        <p class="layout-preset-hint">一键套用整体版式，底层仍为纵向流布局，导出稳定。</p>
      </div>

      <!-- Title Style -->
      <div class="panel-section">
        <div class="panel-section-title">标题样式</div>
        <div class="title-style-grid">
          <template v-for="s in titleStyles" :key="s.id">
            <Button
              class="title-style-btn"
              :class="{ active: store.config.titleStyle === s.id }"
              :tip="s.name"
              @click="store.setTitleStyle(s.id)"
            >
              <div class="title-style-preview" :class="`preview-${s.id}`">
                <span>{{ s.name }}</span>
              </div>
            </Button>
          </template>
        </div>
      </div>

      <!-- Typography -->
      <div class="panel-section">
        <div class="panel-section-title">字体排版</div>

        <!-- Live Font Preview -->
        <div class="font-live-preview" :style="previewStyle">
          <div class="font-preview-heading">简历标题示例</div>
          <div class="font-preview-body">
            <span class="font-preview-bold">工作经历</span> 中的正文内容展示。
            负责前端开发，使用 Vue.js 构建用户界面。
          </div>
          <div class="font-preview-contact">138xxxx8888 | hello@example.com</div>
        </div>

        <!-- Font Family -->
        <label class="block font-control-group">
          <div class="font-control-header">
            <span class="sidebar-label">字体族</span>
            <span class="font-control-hint">影响全文文字</span>
          </div>
          <div class="sidebar-select-wrapper">
            <select
              :value="store.config.fontFamily"
              @change="updateFontFamily(($event.target as HTMLSelectElement).value)"
              class="sidebar-select"
            >
              <option v-for="f in fonts" :key="f.value" :value="f.value">{{ f.name }}</option>
            </select>
            <svg class="sidebar-select-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
          </div>
        </label>

        <!-- Font Test Entry -->
        <Button class="font-test-trigger" @click="fontTestOpen = true">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>
          字体测试对比
        </Button>

        <!-- Font Size with Quick Presets -->
        <div class="font-control-group">
          <div class="font-control-header">
            <span class="sidebar-label">字号</span>
            <span class="font-control-hint">正文文字大小</span>
          </div>
          <div class="font-size-presets">
          <template v-for="size in fontSizePresets" :key="size">
            <Button
              class="font-preset-btn"
              :class="{ active: store.config.fontSize === size }"
              @click="updateFontSize(size)"
            >{{ size }}</Button>
          </template>
          </div>
          <Slider
            :model-value="store.config.fontSize"
            :min="10" :max="20" :step="1"
            @update:model-value="updateFontSize"
            class="sidebar-slider"
          />
          <div class="sidebar-slider-hints">
            <span>紧凑 10</span>
            <span class="sidebar-slider-current">{{ store.config.fontSize }}px</span>
            <span>宽松 20</span>
          </div>
        </div>

        <!-- Line Height with Visual Indicator -->
        <div class="font-control-group">
          <div class="font-control-header">
            <span class="sidebar-label">行高</span>
            <span class="font-control-hint">段落行间距</span>
          </div>
          <div class="font-lh-visual">
            <div class="font-lh-visual-lines" :style="{ lineHeight: store.config.lineHeight }">
              <div class="font-lh-line" />
              <div class="font-lh-line" />
              <div class="font-lh-line" />
            </div>
            <span class="font-lh-value">{{ store.config.lineHeight }}</span>
          </div>
          <Slider
            :model-value="store.config.lineHeight"
            :min="1.2" :max="2.0" :step="0.1"
            @update:model-value="updateLineHeight"
            class="sidebar-slider"
          />
          <div class="sidebar-slider-hints">
            <span>紧凑 1.2</span>
            <span class="sidebar-slider-current">{{ store.config.lineHeight }}</span>
            <span>宽松 2.0</span>
          </div>
        </div>
      </div>

      <!-- Spacing -->
      <div class="panel-section">
        <div class="panel-section-title">间距</div>
        <label class="block">
          <div class="sidebar-slider-label">
            <span class="sidebar-label" style="margin-bottom: 0;">页边距</span>
            <span class="sidebar-slider-value">{{ store.config.pageMargin }} px</span>
          </div>
          <Slider
            :model-value="store.config.pageMargin"
            :min="8" :max="40" :step="2"
            @update:model-value="updatePageMargin"
            class="sidebar-slider"
          />
          <div class="sidebar-slider-hints">
            <span>8</span>
            <span>40</span>
          </div>
        </label>
      </div>

      <!-- Avatar -->
      <div class="panel-section" style="border-bottom: none;">
        <div class="panel-section-title">头像</div>
        <AvatarUpload />
      </div>
    </template>

    <!-- Phase 3: Export mode -->
    <template v-if="store.currentPhase === 'export'">
      <div class="panel-section">
        <div class="panel-section-title">导出</div>
        <button type="button" class="export-center-entry" @click="$emit('open-export-center')">
          <span class="export-center-entry-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          </span>
          <span class="export-center-entry-body">
            <span class="export-center-entry-title">打开导出中心</span>
            <span class="export-center-entry-desc">PDF / HTML / Word / Markdown / JSON 统一在此导出</span>
          </span>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
        </button>
      </div>

      <!-- 导出页边距：上/右/下/左，单位 mm -->
      <div class="panel-section">
        <div class="panel-section-title">页面边距 (mm)</div>
        <div class="margin-grid">
          <label class="margin-field">
            <span>上</span>
            <input type="number" min="0" max="60" step="1" class="ui-input ui-input--dark margin-input" v-model.number="store.config.marginTop" />
          </label>
          <label class="margin-field">
            <span>右</span>
            <input type="number" min="0" max="60" step="1" class="ui-input ui-input--dark margin-input" v-model.number="store.config.marginRight" />
          </label>
          <label class="margin-field">
            <span>下</span>
            <input type="number" min="0" max="60" step="1" class="ui-input ui-input--dark margin-input" v-model.number="store.config.marginBottom" />
          </label>
          <label class="margin-field">
            <span>左</span>
            <input type="number" min="0" max="60" step="1" class="ui-input ui-input--dark margin-input" v-model.number="store.config.marginLeft" />
          </label>
        </div>
        <div class="margin-presets">
          <span class="margin-presets-label">快速设置</span>
          <div class="margin-preset-btns">
            <button type="button" class="margin-preset-btn" @click="applyPresetMargin(4)">4mm</button>
            <button type="button" class="margin-preset-btn" @click="applyPresetMargin(8)">8mm</button>
            <button type="button" class="margin-preset-btn" @click="applyPresetMargin(12)">12mm</button>
            <button type="button" class="margin-preset-btn" @click="applyPresetMargin(16)">16mm</button>
          </div>
        </div>
        <button type="button" class="margin-uniform-btn" @click="applyUniformMargin">四边统一为「上」的值</button>
      </div>

      <div class="panel-section" style="border-bottom: none;">
        <div class="panel-section-title">保存快照</div>
        <div style="display: flex; flex-direction: column; gap: var(--tight-gap);">
          <input
            v-model="snapshotName"
            type="text"
            placeholder="给当前简历起个名，如：字节内推"
            class="ui-input ui-input--dark"
            @keydown.enter="handleSaveSnapshot"
          />
          <Button
            class="ui-btn ui-btn--primary ui-btn--block snapshot-save-btn"
            @click="handleSaveSnapshot"
          >保存为快照</Button>
        </div>
      </div>

      <div class="panel-section" style="border-bottom: none;">
        <div class="panel-section-title">简历概览</div>
        <div class="text-xs" style="color: var(--sidebar-muted); display: flex; flex-direction: column; gap: var(--list-gap);">
          <div class="flex justify-between">
            <span>总字符数</span>
            <span style="font-family: var(--font-mono); color: var(--sidebar-text);">{{ store.charCount }}</span>
          </div>
          <div class="flex justify-between">
            <span>可见模块</span>
            <span style="font-family: var(--font-mono); color: var(--sidebar-text);">{{ store.modules.filter(m => m.visible).length }}</span>
          </div>
          <div class="flex justify-between">
            <span>完成度</span>
            <span style="font-family: var(--font-mono);"
                  :style="{ color: store.overallCompletion === 100 ? 'var(--color-success)' : 'var(--accent-500)' }">
              {{ store.overallCompletion }}%
            </span>
          </div>
        </div>
      </div>
    </template>
  </div>

  <!-- Font Test Dialog -->
  <FontTestDialog v-model:open="fontTestOpen" />
</template>

<script setup lang="ts">
import Button from './ui/Button.vue'
import Slider from './ui/Slider.vue'
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useResumeStore, THEME_PRESETS, FONT_PRESETS } from '../stores/resume'
import AvatarUpload from './AvatarUpload.vue'
import ProgressRing from './ProgressRing.vue'
import FontTestDialog from './FontTestDialog.vue'

const store = useResumeStore()
const router = useRouter()
function goTemplates() {
  router.push('/templates')
}
const themes = THEME_PRESETS
const fonts = FONT_PRESETS
const fontTestOpen = ref(false)
const snapshotName = ref('')

function handleSaveSnapshot() {
  const name = snapshotName.value.trim()
  if (!name) {
    store.saveVersion(`快照 ${new Date().toLocaleString('zh-CN')}`)
    return
  }
  store.saveVersion(name)
  snapshotName.value = ''
}

// Font size quick presets
const fontSizePresets = [12, 13, 14, 15, 16]

// Live preview style computed from current config
const previewStyle = computed(() => ({
  fontFamily: store.config.fontFamily,
  fontSize: `${store.config.fontSize}px`,
  lineHeight: String(store.config.lineHeight),
}))

// 由 THEME_PRESETS 自动生成，避免新增主题后预览条显示「自定义」
const themeNames: Record<string, string> = Object.fromEntries(
  THEME_PRESETS.map(t => [t.id, t.name])
)

const titleStyles = [
  { id: 'underline', name: '下划线' },
  { id: 'leftbar', name: '侧边条' },
  { id: 'pill', name: '标签' },
  { id: 'centerline', name: '中线' },
  { id: 'dots', name: '圆点' },
  { id: 'minimal', name: '极简' },
  { id: 'grad-underline', name: '渐变线' },
  { id: 'grad-leftbar', name: '渐变条' },
  { id: 'grad-dual', name: '短线' },
  { id: 'grad-pill', name: '渐变胶囊' },
  { id: 'grad-shadow', name: '阴影' },
  { id: 'grad-fade', name: '渐变字' },
  { id: 'grad-band', name: '渐变蓝条' },
  { id: 'thin-underline', name: '细下划线' },
  { id: 'thin-double', name: '细双线' },
  { id: 'thin-leftbar', name: '细左条' },
  { id: 'thin-overline', name: '细顶线' },
  { id: 'thin-box', name: '细框' },
  { id: 'thin-framed', name: '细卡框' },
  { id: 'thin-corner', name: '细直角' },
  { id: 'thin-bracket', name: '细竖框' },
  { id: 'thin-center', name: '居中细线' },
  { id: 'thin-underline-soft', name: '淡细线' },
]

defineEmits(['export-pdf', 'export-json', 'import-json', 'open-versions', 'open-export-center'])

function getBadgeClass(modId: string): string {
  const stats = store.completionByModule[modId]
  if (!stats || stats.total === 0) return 'empty'
  if (stats.filled === stats.total) return 'done'
  if (stats.filled === 0) return 'empty'
  return 'partial'
}

function updateFontFamily(val: string) {
  store.setFontFamily(val)
}
function updateFontSize(val: number) {
  store.config.fontSize = val
  document.documentElement.style.setProperty('--font-size', `${val}px`)
}
function updateLineHeight(val: number) {
  store.config.lineHeight = val
  document.documentElement.style.setProperty('--line-height', String(val))
}
function updatePageMargin(val: number) {
  store.config.pageMargin = val
  document.documentElement.style.setProperty('--page-margin', `${val}px`)
}

// 判断当前 config 是否匹配某个版式预设（用于高亮当前生效的预设）
function isActiveLayout(p: { fontSize: number; lineHeight: number; pageMargin: number; titleStyle: string }) {
  const c = store.config
  return c.fontSize === p.fontSize && c.lineHeight === p.lineHeight &&
    c.pageMargin === p.pageMargin && c.titleStyle === p.titleStyle
}
function applyUniformMargin() {
  const v = store.config.marginTop
  store.config.marginRight = v
  store.config.marginBottom = v
  store.config.marginLeft = v
}
function applyPresetMargin(mm: number) {
  store.config.marginTop = mm
  store.config.marginRight = mm
  store.config.marginBottom = mm
  store.config.marginLeft = mm
}
</script>

<style scoped>
.sidebar-version-card {
  margin-bottom: var(--space-2);
  padding: 10px 11px;
  border-radius: 10px;
  border: 1px solid var(--sidebar-border);
  background: rgba(255, 255, 255, 0.035);
  cursor: pointer;
  transition: background var(--transition-fast), border-color var(--transition-fast);
}
.sidebar-version-card:hover,
.sidebar-version-card:focus-visible {
  background: rgba(255, 255, 255, 0.07);
  border-color: color-mix(in srgb, var(--primary-500) 50%, var(--sidebar-border));
  outline: none;
}
.sidebar-version-card--empty {
  border-style: solid;
  background: rgba(255, 255, 255, 0.02);
}
.sidebar-version-empty-title {
  margin-top: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--sidebar-text);
}
.sidebar-version-empty-desc {
  margin-top: 4px;
  font-size: 11.5px;
  line-height: 1.55;
  color: #9aa3b1;
}
.sidebar-version-empty-cta {
  margin-top: 8px;
  padding: 0;
  text-align: left;
  font-size: 12px;
  font-weight: 600;
  color: var(--primary-300);
  background: transparent;
  border-radius: 0;
}
.sidebar-version-card--empty:hover .sidebar-version-empty-cta {
  background: transparent;
  color: var(--primary-200);
}
.sidebar-version-hint {
  margin-top: 7px;
  font-size: 11px;
  color: #8f97a5;
  opacity: 1;
}
.sidebar-version-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.sidebar-version-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.03em;
  color: var(--sidebar-muted);
}
.sidebar-version-count {
  font-size: 11px;
  font-family: var(--font-mono);
  color: var(--sidebar-muted);
}
.sidebar-version-name {
  margin-top: 5px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--sidebar-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sidebar-version-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  margin-top: 6px;
}
.sidebar-version-tag {
  padding: 0;
  border-radius: 0;
  font-size: 11px;
  font-weight: 500;
  background: transparent;
}
.sidebar-version-tag--ok {
  color: #86d8cd;
  background: transparent;
}
.sidebar-version-tag--warn {
  color: #f0c36d;
  background: transparent;
}
.sidebar-version-role,
.sidebar-version-jd {
  font-size: 11px;
  color: #9aa3b1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}
.sidebar-version-jd--empty { opacity: 1; color: #8892a0; }
.sidebar-version-cta {
  margin-top: 8px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--primary-300);
}
.export-center-entry {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 11px 12px;
  text-align: left;
  border-radius: 10px;
  border: 1px solid var(--sidebar-border);
  background: rgba(255, 255, 255, 0.05);
  color: var(--sidebar-text);
  cursor: pointer;
  transition: background var(--transition-fast), border-color var(--transition-fast);
}
.export-center-entry:hover {
  background: rgba(255, 255, 255, 0.09);
  border-color: color-mix(in srgb, var(--primary-500) 45%, var(--sidebar-border));
}
.export-center-entry-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 9px;
  color: var(--primary-400, #3bb9a4);
  background: color-mix(in srgb, var(--primary-500) 14%, transparent);
}
.export-center-entry-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}
.export-center-entry-title {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--sidebar-text);
}
.export-center-entry-desc {
  font-size: 10.5px;
  line-height: 1.4;
  color: var(--sidebar-muted);
}
.snapshot-save-btn {
  min-height: 38px;
  padding: 10px 14px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.2;
  border-radius: 9px;
}
</style>
