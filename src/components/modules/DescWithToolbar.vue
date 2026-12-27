<template>
  <div class="desc-toolbar-wrap" :class="{ focused }">
    <!-- Mini Toolbar — visible only when focused -->
    <div v-show="focused" class="desc-mini-toolbar no-print" @mousedown.prevent>
      <!-- Bold -->
      <Tip text="加粗 (Ctrl+B)">
        <Button type="button" class="desc-mini-btn" :class="{ active: states.bold }" @click="exec('bold')">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h8a4 4 0 014 4 4 4 0 01-4 4H6z"/><path d="M6 12h9a4 4 0 014 4 4 4 0 01-4 4H6z"/></svg>
      </Button>
      </Tip>
      <!-- Italic -->
      <Tip text="斜体 (Ctrl+I)">
        <Button type="button" class="desc-mini-btn" :class="{ active: states.italic }" @click="exec('italic')">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg>
        </Button>
      </Tip>
      <!-- Underline -->
      <Tip text="下划线 (Ctrl+U)">
        <Button type="button" class="desc-mini-btn" :class="{ active: states.underline }" @click="exec('underline')">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3v7a6 6 0 006 6 6 6 0 006-6V3"/><line x1="4" y1="21" x2="20" y2="21"/></svg>
      </Button>
      </Tip>
      <!-- Strike -->
      <Tip text="删除线">
        <Button type="button" class="desc-mini-btn" :class="{ active: states.strikeThrough }" @click="exec('strikeThrough')">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4H9a3 3 0 00-2.83 4M14 12a4 4 0 010 8H6"/><line x1="4" y1="12" x2="20" y2="12"/></svg>
      </Button>
      </Tip>

      <div class="desc-mini-sep"></div>

      <!-- Unordered list -->
      <Tip text="无序列表">
        <Button type="button" class="desc-mini-btn" :class="{ active: states.insertUnorderedList }" @click="toggleList('ul')">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="4" cy="7" r="1.4" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="4" cy="17" r="1.4" fill="currentColor" stroke="none"/><line x1="8" y1="7" x2="21" y2="7"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="17" x2="21" y2="17"/></svg>
        </Button>
      </Tip>
      <!-- Ordered list -->
      <Tip text="有序列表">
        <Button type="button" class="desc-mini-btn" :class="{ active: states.insertOrderedList }" @click="toggleList('ol')">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="10" y1="6" x2="21" y2="6"/><line x1="10" y1="12" x2="21" y2="12"/><line x1="10" y1="18" x2="21" y2="18"/><path d="M4 6h1v4"/><path d="M4 10h2"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/></svg>
        </Button>
      </Tip>

      <div class="desc-mini-sep"></div>

      <!-- Align left -->
      <Tip text="左对齐">
        <Button type="button" class="desc-mini-btn" :class="{ active: states.justifyLeft }" @click="exec('justifyLeft')">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="17" y1="10" x2="3" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="17" y1="18" x2="3" y2="18"/></svg>
        </Button>
      </Tip>
      <!-- Align center -->
      <Tip text="居中">
        <Button type="button" class="desc-mini-btn" :class="{ active: states.justifyCenter }" @click="exec('justifyCenter')">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="21" y1="10" x2="3" y2="10"/><line x1="21" y1="6" x2="3" y2="6"/><line x1="21" y1="14" x2="3" y2="14"/><line x1="21" y1="18" x2="3" y2="18"/></svg>
        </Button>
      </Tip>

      <div class="desc-mini-sep"></div>

      <!-- Clear format -->
      <Tip text="清除格式">
        <Button type="button" class="desc-mini-btn desc-mini-btn-danger" @click="exec('removeFormat')">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
        </Button>
      </Tip>

      <div class="desc-mini-sep"></div>

      <!-- AI 就地动作：写 / 润 / 扩 / 缩 -->
      <Tip text="AI 生成（从零写）">
        <Button type="button" class="desc-mini-btn desc-mini-btn-ai" @click="openAi('generate')">写</Button>
      </Tip>
      <Tip text="AI 润色（基于当前内容）">
        <Button type="button" class="desc-mini-btn desc-mini-btn-ai" :disabled="!canAiEdit" @click="openAi('polish')">润</Button>
      </Tip>
      <Tip text="AI 扩写（基于当前内容）">
        <Button type="button" class="desc-mini-btn desc-mini-btn-ai" :disabled="!canAiEdit" @click="openAi('expand')">扩</Button>
      </Tip>
      <Tip text="AI 缩写（基于当前内容）">
        <Button type="button" class="desc-mini-btn desc-mini-btn-ai" :disabled="!canAiEdit" @click="openAi('shorten')">缩</Button>
      </Tip>
    </div>

    <!-- AI 写内容弹层 -->
    <Teleport to="body">
      <div v-if="aiOpen" class="ai-write-mask" @click.self="closeAi">
        <div class="ai-write-pop">
          <div class="ai-write-head">
            <span class="ai-write-title">✨ AI{{ aiModeLabel }}{{ aiLabel ? '：' + aiLabel : '' }}</span>
            <button class="ai-write-x" @click="closeAi">×</button>
          </div>

          <!-- 生成模式：自由描述 + 目标岗位 -->
          <template v-if="mode === 'generate'">
            <label class="ai-write-field">
              <span class="ai-write-label">这段要写什么（可选）</span>
              <input
                v-model="aiInstruction"
                class="ai-write-input"
                placeholder="例如：突出数据增长与团队协作，3 条要点"
                @keydown.enter="runAi"
              />
            </label>

            <label class="ai-write-field">
              <span class="ai-write-label">目标岗位（可选，用于对齐 JD）</span>
              <input
                v-model="aiTargetJob"
                class="ai-write-input"
                placeholder="例如：高级前端工程师"
                @keydown.enter="runAi"
              />
            </label>
          </template>

          <!-- 润色 / 扩写 / 缩写：基于当前内容，仅补充要求 -->
          <template v-else>
            <div class="ai-write-base">
              <span class="ai-write-base-label">基于当前内容</span>
              <p class="ai-write-base-text">{{ currentFieldText || '（空）' }}</p>
            </div>
            <label class="ai-write-field">
              <span class="ai-write-label">补充要求（可选）</span>
              <input
                v-model="aiInstruction"
                class="ai-write-input"
                :placeholder="mode === 'polish' ? '例如：更突出量化成果' : mode === 'expand' ? '例如：补充技术细节与影响' : '例如：更简练，去掉套话'"
                @keydown.enter="runAi"
              />
            </label>
          </template>

          <div class="ai-write-result" :class="{ streaming: aiStreaming }">
            <div v-if="aiError" class="ai-write-error">{{ aiError }}</div>
            <template v-else-if="aiResult || aiStreaming">
              <DiffView
                v-if="aiResult && !aiStreaming"
                :old-text="currentFieldText"
                :new-text="aiResult"
                class="ai-write-diff"
              />
              <div v-if="aiStreaming" class="ai-write-result-text" v-html="renderResult()"></div>
              <div v-if="aiStreaming" class="ai-write-cursor">▍</div>
            </template>
            <div v-else class="ai-write-placeholder">
              描述你想要的要点或岗位，AI 会基于{{ aiContext ? '已有信息' : '通用经验' }}生成专业简历内容。
            </div>
          </div>

          <div class="ai-write-actions">
            <Button class="ai-write-btn" :disabled="aiStreaming" @click="runAi">
              {{ aiStreaming ? '生成中…' : (aiResult ? '重新生成' : '生成') }}
            </Button>
            <Button
              class="ai-write-btn ai-write-btn-primary"
              :disabled="!aiResult || aiStreaming"
              @click="applyAi"
            >填入此段</Button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Content Editable Area -->
    <div
      ref="editorEl"
      class="item-desc desc-self-toolbar"
      contenteditable="true"
      :data-placeholder="placeholder"
      @focus="onFocus"
      @blur="onBlur"
      @paste="onPaste"
      @keydown="onKeydown"
      @mouseup="updateStates"
      @keyup="updateStates"
      v-sync-html="modelValue"
    ></div>
  </div>
</template>

<script setup lang="ts">
import Button from '../ui/Button.vue'
import Tip from '../ui/Tip.vue'
import { ref, reactive, nextTick, computed } from 'vue'
import { handleListEnter, isCursorInListItem, handlePaste } from '../../utils/smartPaste'
import { useResumeStore } from '../../stores/resume'

const props = defineProps<{
  modelValue: string
  placeholder?: string
  /** 给 AI 的上下文（该模块已有信息），用于生成更贴合的内容 */
  aiContext?: string
  /** AI 弹层标题用的字段名，如「工作经历描述」 */
  aiLabel?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'blur': [e: FocusEvent]
  'ai-apply': [value: string]
}>()

const store = useResumeStore()

const editorEl = ref<HTMLElement | null>(null)
const focused = ref(false)

// ---- AI 帮我写 ----
import { loadAiConfig, aiGenerateContent, aiPolishContent, aiExpandContent, aiShortenContent, hasEffectiveKey } from '../../utils/ai'
import DiffView from '../DiffView.vue'
type AiMode = 'generate' | 'polish' | 'expand' | 'shorten'
const aiModeMeta: Record<AiMode, string> = {
  generate: '生成',
  polish: '润色',
  expand: '扩写',
  shorten: '缩写',
}
const aiOpen = ref(false)
const mode = ref<AiMode>('generate')
const aiInstruction = ref('')
// 目标岗位直接代理全局 store（与 AiPanel 共享、持久化，免重复手填）
const aiTargetJob = computed<string>({
  get: () => store.targetRole,
  set: (v: string) => { store.targetRole = v },
})
const aiResult = ref('')
const aiStreaming = ref(false)
const aiError = ref('')

/** 当前字段纯文本（用于 AI 写内容前后的差异对比） */
function stripHtml(html: string): string {
  const d = document.createElement('div')
  d.innerHTML = html
  return d.textContent || ''
}
const currentFieldText = computed(() => stripHtml(props.modelValue || ''))

const aiModeLabel = computed(() => aiModeMeta[mode.value])
/** 润色/扩写/缩写 依赖当前内容，空内容时禁用对应按钮 */
const canAiEdit = computed(() => currentFieldText.value.trim().length > 0)

function openAi(m: AiMode) {
  mode.value = m
  aiOpen.value = true
  aiResult.value = ''
  aiError.value = ''
  aiInstruction.value = ''
}
function closeAi() {
  if (aiStreaming.value) return
  aiOpen.value = false
}
function renderResult(): string {
  // 把换行转成 <br>，保留 AI 流式输出的可读性
  return aiResult.value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>')
}

async function runAi() {
  if (aiStreaming.value) return
  const cfg = loadAiConfig()
  if (!hasEffectiveKey(cfg)) {
    aiError.value = '请先在 AI 设置里配置 API Key（或确保 .env.local 已写入 Agnes Key）'
    return
  }
  aiError.value = ''
  aiResult.value = ''
  aiStreaming.value = true
  const ctxParts: string[] = []
  if (props.aiContext) ctxParts.push(props.aiContext)
  // 全局目标岗位（来自 AiPanel / 上次填写，已持久化）
  const targetRole = (aiTargetJob.value || store.targetRole || '').trim()
  if (targetRole) ctxParts.push(`目标岗位：${targetRole}`)
  // 全局 JD：自动对齐，用户无需每次粘贴
  const jd = (store.jobDescription || '').trim()
  if (jd) ctxParts.push(`目标职位描述（JD）：\n${jd}`)
  const context = ctxParts.join('\n')
  const prompt = aiInstruction.value.trim()
  const onChunk = (delta: string) => { aiResult.value += delta }
  try {
    let text = ''
    if (mode.value === 'generate') {
      const p = prompt
        ? `请为简历的「${props.aiLabel || '这段内容'}」撰写内容。要求：${prompt}`
        : `请为简历的「${props.aiLabel || '这段内容'}」写一段专业、突出量化成果的内容。`
      text = await aiGenerateContent(cfg!, p, context || undefined, undefined, onChunk)
    } else if (mode.value === 'polish') {
      text = await aiPolishContent(cfg!, currentFieldText.value, prompt || undefined, undefined, onChunk)
    } else if (mode.value === 'expand') {
      text = await aiExpandContent(cfg!, currentFieldText.value, prompt || undefined, undefined, onChunk)
    } else if (mode.value === 'shorten') {
      text = await aiShortenContent(cfg!, currentFieldText.value, prompt || undefined, undefined, onChunk)
    }
    if (!aiResult.value && text) aiResult.value = text
  } catch (e: any) {
    aiError.value = e?.message || 'AI 生成失败，请重试'
  } finally {
    aiStreaming.value = false
  }
}
function applyAi() {
  if (!aiResult.value) return
  emit('ai-apply', aiResult.value)
  aiOpen.value = false
}

// All button states (kept in sync with selection)
const states = reactive({
  bold: false,
  italic: false,
  underline: false,
  strikeThrough: false,
  insertUnorderedList: false,
  insertOrderedList: false,
  justifyLeft: false,
  justifyCenter: false,
  justifyRight: false,
})

// Suppress one blur event when a toolbar button is clicked.
let blurSuppressed = false

function onFocus() {
  focused.value = true
  updateStates()
}

function onBlur(e: FocusEvent) {
  // Defer to let the toolbar button's mousedown complete first.
  // We DO NOT flip blurSuppressed=false here; it's reset by the click handler
  // (or auto-resets after the timeout if no click happened).
  setTimeout(() => {
    if (blurSuppressed) {
      // Suppress this blur: refocus the editor and reapply focus state
      blurSuppressed = false
      editorEl.value?.focus()
      focused.value = true
      return
    }
    focused.value = false
    emit('blur', e)
    if (editorEl.value) {
      let html = editorEl.value.innerHTML
      if (html === '<br>' || html === '<div><br></div>' || html === '<p><br></p>') html = ''
      emit('update:modelValue', html)
    }
  }, 120)
}

function updateStates() {
  const cmds: (keyof typeof states)[] = [
    'bold', 'italic', 'underline', 'strikeThrough',
    'insertUnorderedList', 'insertOrderedList',
    'justifyLeft', 'justifyCenter', 'justifyRight',
  ]
  for (const cmd of cmds) {
    try {
      states[cmd] = document.queryCommandState(cmd as string)
    } catch {
      states[cmd] = false
    }
  }
}

function ensureFocus() {
  if (!editorEl.value) return false
  if (document.activeElement !== editorEl.value) {
    editorEl.value.focus()
  }
  return true
}

function exec(command: string, value?: string) {
  if (!ensureFocus()) return
  blurSuppressed = true
  // Defer to next tick to ensure focus settled
  nextTick(() => {
    document.execCommand(command, false, value)
    updateStates()
    emitValue()
  })
}

function toggleList(type: 'ul' | 'ol') {
  if (!ensureFocus()) return
  blurSuppressed = true
  nextTick(() => {
    const cmd = type === 'ul' ? 'insertUnorderedList' : 'insertOrderedList'
    const oppositeCmd = type === 'ul' ? 'insertOrderedList' : 'insertUnorderedList'
    if (document.queryCommandState(oppositeCmd)) {
      document.execCommand(oppositeCmd, false)
    }
    document.execCommand(cmd, false)
    updateStates()
    emitValue()
  })
}

function emitValue() {
  if (!editorEl.value) return
  let html = editorEl.value.innerHTML
  if (html === '<br>' || html === '<div><br></div>' || html === '<p><br></p>') html = ''
  emit('update:modelValue', html)
}

function onPaste(e: ClipboardEvent) {
  handlePaste(e, emitValue)
}

function onKeydown(e: KeyboardEvent) {
  // Ctrl/Cmd + B/I/U shortcuts
  if ((e.ctrlKey || e.metaKey) && ['b', 'i', 'u'].includes(e.key.toLowerCase())) {
    e.preventDefault()
    const map: Record<string, string> = { b: 'bold', i: 'italic', u: 'underline' }
    exec(map[e.key.toLowerCase()])
    return
  }
  if (e.key === 'Enter') {
    if (e.shiftKey) {
      // Shift+Enter: soft line break (<br>) anywhere
      e.preventDefault()
      document.execCommand('insertLineBreak')
      return
    }
    // Enter (no shift): if inside a list, let handleListEnter manage it
    const li = isCursorInListItem()
    if (li) {
      handleListEnter(e)
      return
    }
    // Not in a list → create a new block (div) for clear paragraph separation
    e.preventDefault()
    document.execCommand('insertHTML', false, '<div><br></div>')
  }
}
</script>

<style scoped>
.desc-toolbar-wrap {
  position: relative;
}

.desc-mini-toolbar {
  display: flex;
  align-items: center;
  gap: 1px;
  padding: 3px 5px;
  background: var(--surface-color, #fff);
  border: 1px solid var(--border-color, #e4e4ec);
  border-radius: 6px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  margin-bottom: 4px;
  width: fit-content;
  flex-wrap: wrap;
  animation: fadeIn 0.12s ease;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(-4px); }
  to   { opacity: 1; transform: translateY(0); }
}

.desc-mini-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 4px 6px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--text-secondary, #575a6b);
  cursor: pointer;
  transition: all 0.12s ease;
  white-space: nowrap;
  min-width: 26px;
  height: 26px;
}

.desc-mini-btn:hover {
  background: var(--primary-50, #ecfdf9);
  color: var(--primary-600, #0f7e6c);
}

.desc-mini-btn.active {
  background: var(--primary-100, #e0e7ff);
  color: var(--primary-700, #4338ca);
}

.desc-mini-btn-danger:hover {
  background: rgba(239, 68, 68, 0.08);
  color: var(--color-error, #ef4444);
}

.desc-mini-sep {
  width: 1px;
  height: 18px;
  background: var(--border-light, #f0f0f5);
  margin: 0 3px;
  align-self: center;
}

/* Editor content — list styling */
.item-desc {
  min-height: 1.5em;
  outline: none;
  line-height: 1.65;
}
.item-desc :deep(ul),
.item-desc :deep(ol) {
  margin: 4px 0;
  padding-left: 1.4em;
  list-style: revert;
}
.item-desc :deep(li) {
  margin-bottom: 3px;
  line-height: 1.6;
}
.item-desc :deep(ul > li::marker) {
  color: var(--primary-500, #129c84);
}
.item-desc :deep(ol > li::marker) {
  color: var(--primary-500, #129c84);
  font-weight: 600;
}

/* ===== AI 帮我写 弹层 ===== */
.desc-mini-btn-ai {
  color: var(--primary-600, #0f7e6c);
}
.desc-mini-btn-ai:hover {
  background: var(--primary-50, #ecfdf9);
  color: var(--primary-700, #4338ca);
}
.ai-write-mask {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(15, 22, 30, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.ai-write-pop {
  width: 100%;
  max-width: 460px;
  background: var(--surface-color, #fff);
  border: 1px solid var(--hairline, rgba(0,0,0,0.08));
  border-radius: 16px;
  box-shadow: 0 24px 60px -16px rgba(15, 30, 40, 0.35);
  padding: 20px;
  animation: aiPopIn 0.14s ease;
}
@keyframes aiPopIn {
  from { opacity: 0; transform: translateY(8px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.ai-write-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}
.ai-write-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--text-primary, #1a1a2e);
}
.ai-write-x {
  width: 28px; height: 28px;
  border: none; border-radius: 8px;
  background: transparent;
  color: var(--text-muted, #94a3b8);
  font-size: 20px; line-height: 1;
  cursor: pointer;
}
.ai-write-x:hover { background: rgba(0,0,0,0.05); }
.ai-write-field {
  display: block;
  margin-bottom: 10px;
}
.ai-write-label {
  display: block;
  font-size: 12px;
  color: var(--text-secondary, #575a6b);
  margin-bottom: 4px;
}
.ai-write-input {
  width: 100%;
  padding: 9px 11px;
  border: 1px solid var(--hairline, rgba(0,0,0,0.12));
  border-radius: 9px;
  font-size: 13px;
  color: var(--text-primary, #1a1a2e);
  background: var(--surface-sunken, #f6f8f9);
  outline: none;
  transition: border-color 0.15s ease;
}
.ai-write-input:focus {
  border-color: var(--primary-500, #129c84);
}
.ai-write-result {
  min-height: 120px;
  max-height: 240px;
  overflow-y: auto;
  padding: 12px;
  border: 1px solid var(--hairline, rgba(0,0,0,0.08));
  border-radius: 10px;
  background: var(--surface-sunken, #f6f8f9);
  font-size: 13px;
  line-height: 1.65;
  color: var(--text-primary, #1a1a2e);
  margin-bottom: 12px;
}
.ai-write-result.streaming {
  background: color-mix(in srgb, var(--primary-50, #ecfdf9) 40%, var(--surface-sunken, #f6f8f9));
}
.ai-write-result-text { white-space: normal; }
.ai-write-cursor {
  display: inline-block;
  color: var(--primary-500, #129c84);
  animation: aiBlink 1s steps(2) infinite;
}
@keyframes aiBlink { 50% { opacity: 0; } }
.ai-write-placeholder {
  color: var(--text-muted, #94a3b8);
  font-size: 13px;
}
.ai-write-error {
  color: var(--color-error, #ef4444);
  font-size: 13px;
  line-height: 1.6;
}
.ai-write-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
}
.ai-write-btn {
  padding: 9px 16px;
  border-radius: 9px;
  border: 1px solid var(--hairline, rgba(0,0,0,0.12));
  background: var(--surface-color, #fff);
  color: var(--text-secondary, #575a6b);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.ai-write-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.ai-write-btn:not(:disabled):hover { border-color: var(--primary-400, #2bb39a); }
.ai-write-btn-primary {
  background: var(--primary-600, #0f7e6c);
  color: #fff;
  border-color: var(--primary-600, #0f7e6c);
}
.ai-write-btn-primary:not(:disabled):hover {
  background: var(--primary-700, #4338ca);
}
/* 就地 AI 迷你按钮（写/润/扩/缩）：窄、字为主 */
.desc-mini-btn-ai {
  font-size: 11px;
  font-weight: 700;
  min-width: 22px;
  padding: 0 5px;
  letter-spacing: 0;
}
.desc-mini-btn-ai:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
/* 润色/扩写/缩写 模式的「基于当前内容」预览 */
.ai-write-base {
  border: 1px dashed var(--hairline, rgba(0,0,0,0.14));
  border-radius: 10px;
  padding: 8px 10px;
  background: var(--surface-sunken, #f6f8f9);
  margin-bottom: 12px;
}
.ai-write-base-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted, #94a3b8);
  text-transform: none;
  letter-spacing: 0;
}
.ai-write-base-text {
  margin: 4px 0 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--text-secondary, #575a6b);
  max-height: 96px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
