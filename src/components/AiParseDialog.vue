<template>
  <div v-if="open" class="ai-parse-overlay" @click.self="close">
    <div class="ai-parse-modal" role="dialog" aria-modal="true">
      <div class="ai-parse-header">
        <div class="ai-parse-title">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M9 13h6"/><path d="M9 17h6"/></svg>
          AI 解析简历
        </div>
        <Button class="ai-parse-close" @click="close" aria-label="关闭">&times;</Button>
      </div>

      <!-- Step 1: input -->
      <div v-if="!parsed" class="ai-parse-body">
        <p class="ai-parse-intro">
          粘贴一段纯文本 / Markdown 简历，AI 将自动提取为结构化字段并填充到编辑器。
          解析前请先在右上角 <strong>AI 助手 → 设置</strong> 中配置 API Key。
        </p>
        <textarea
          ref="inputRef"
          class="ai-parse-input"
          v-model="rawText"
          rows="14"
          placeholder="在此粘贴你的简历文本，例如：

AI Agent 应用开发工程师 | 6 年全栈经验
【你的姓名】 | 【手机号】 | 【邮箱】
男 | 【年龄】岁 | 微信：【微信号】

教育经历
【大学名称】 2019-09 ~ 2023-06
本科：计算机科学与技术 | 排名：前 15%"
        />
        <div class="ai-parse-actions">
          <Button class="ai-parse-btn" @click="pasteClipboard" :disabled="isParsing">从剪贴板粘贴</Button>
          <Button
            class="ai-parse-btn ai-parse-btn--primary"
            @click="parse"
            :disabled="isParsing || !canParse"
          >
            <svg v-if="isParsing" class="ai-spinner" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>
            {{ isParsing ? '解析中...' : 'AI 解析' }}
          </Button>
        </div>
        <div v-if="errorState" class="ai-parse-error">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <span>{{ errorState }}</span>
          <Button class="ai-parse-retry" @click="parse">重试</Button>
        </div>
      </div>

      <!-- Step 2: preview + per-section apply -->
      <div v-else class="ai-parse-body">
        <p class="ai-parse-intro">
          已解析完成。勾选要填充的模块，点击「确认填充」写入编辑器（不勾选的模块保持原样）。
        </p>

        <div class="ai-parse-sections">
          <!-- Personal -->
          <section class="ai-parse-sec">
            <label class="ai-parse-sec-head">
              <input type="checkbox" v-model="checks.personal" />
              <span>个人信息</span>
            </label>
            <div class="ai-parse-sec-body" v-if="checks.personal">
              <div v-for="(val, key) in flatPersonal" :key="key" class="ai-parse-kv">
                <span class="ai-parse-k">{{ key }}</span>
                <span class="ai-parse-v">{{ val || '（空）' }}</span>
              </div>
            </div>
          </section>

          <!-- Education -->
          <section class="ai-parse-sec">
            <label class="ai-parse-sec-head">
              <input type="checkbox" v-model="checks.education" />
              <span>教育经历（{{ parsed.education.length }} 段）</span>
            </label>
            <div class="ai-parse-sec-body" v-if="checks.education">
              <div v-for="(e, i) in parsed.education" :key="i" class="ai-parse-item">
                <strong>{{ e.school || '（未命名学校）' }}</strong>
                <span class="ai-parse-muted">{{ [e.degree, e.major, e.dateRange].filter(Boolean).join(' · ') }}</span>
                <p v-if="e.description" class="ai-parse-desc">{{ e.description }}</p>
              </div>
            </div>
          </section>

          <!-- Experience -->
          <section class="ai-parse-sec">
            <label class="ai-parse-sec-head">
              <input type="checkbox" v-model="checks.experience" />
              <span>工作经历（{{ parsed.experience.length }} 段）</span>
            </label>
            <div class="ai-parse-sec-body" v-if="checks.experience">
              <div v-for="(e, i) in parsed.experience" :key="i" class="ai-parse-item">
                <strong>{{ e.company || '（未命名公司）' }}</strong>
                <span class="ai-parse-muted">{{ [e.position, e.dateRange].filter(Boolean).join(' · ') }}</span>
                <p v-if="e.description" class="ai-parse-desc">{{ e.description }}</p>
              </div>
            </div>
          </section>

          <!-- Project -->
          <section class="ai-parse-sec">
            <label class="ai-parse-sec-head">
              <input type="checkbox" v-model="checks.project" />
              <span>项目经历（{{ parsed.project.length }} 段）</span>
            </label>
            <div class="ai-parse-sec-body" v-if="checks.project">
              <div v-for="(p, i) in parsed.project" :key="i" class="ai-parse-item">
                <strong>{{ p.name || '（未命名项目）' }}</strong>
                <span class="ai-parse-muted">{{ [p.role, p.dateRange].filter(Boolean).join(' · ') }}</span>
                <p v-if="p.description" class="ai-parse-desc">{{ p.description }}</p>
              </div>
            </div>
          </section>

          <!-- Strengths -->
          <section class="ai-parse-sec">
            <label class="ai-parse-sec-head">
              <input type="checkbox" v-model="checks.strengths" />
              <span>个人优势（{{ parsed.strengths.length }} 条）</span>
            </label>
            <div class="ai-parse-sec-body" v-if="checks.strengths">
              <ul class="ai-parse-list">
                <li v-for="(s, i) in parsed.strengths" :key="i">{{ s }}</li>
              </ul>
            </div>
          </section>

          <!-- Skills -->
          <section class="ai-parse-sec">
            <label class="ai-parse-sec-head">
              <input type="checkbox" v-model="checks.skills" />
              <span>专业技能（{{ parsed.skills.length }} 类）</span>
            </label>
            <div class="ai-parse-sec-body" v-if="checks.skills">
              <div v-for="(s, i) in parsed.skills" :key="i" class="ai-parse-item">
                <strong v-if="s.name">{{ s.name }}</strong>
                <p class="ai-parse-desc">{{ s.content }}</p>
              </div>
            </div>
          </section>
        </div>

        <div class="ai-parse-actions">
          <Button class="ai-parse-btn" @click="backToEdit">返回修改</Button>
          <Button
            class="ai-parse-btn ai-parse-btn--primary"
            @click="apply"
            :disabled="!hasChecked"
          >确认填充</Button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, nextTick } from 'vue'
import Button from './ui/Button.vue'
import { useResumeStore } from '../stores/resume'
import { loadAiConfig, aiParseResume, type ParsedResume, hasEffectiveKey } from '../utils/ai'
import { showToast } from '../utils/toast'

defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'update:open', value: boolean): void }>()

const store = useResumeStore()

const rawText = ref('')
const inputRef = ref<HTMLTextAreaElement | null>(null)
const isParsing = ref(false)
const errorState = ref('')
const parsed = ref<ParsedResume | null>(null)

const checks = reactive({
  personal: true,
  education: true,
  experience: true,
  project: true,
  strengths: true,
  skills: true,
})

const canParse = computed(() => rawText.value.trim().length > 0)
const hasChecked = computed(() =>
  parsed.value != null &&
  (checks.personal || checks.education || checks.experience ||
   checks.project || checks.strengths || checks.skills),
)

const flatPersonal = computed<Record<string, string>>(() => {
  const p = parsed.value?.personal
  if (!p) return {}
  const out: Record<string, string> = {}
  if (p.name) out['姓名'] = p.name
  if (p.position) out['求职意向'] = p.position
  if (p.phone) out['电话'] = p.phone
  if (p.email) out['邮箱'] = p.email
  if (p.location) out['所在地'] = p.location
  if (p.link) out['个人网站'] = p.link
  if (p.summary) out['简介'] = p.summary
  if (p.extra) {
    for (const [k, v] of Object.entries(p.extra)) {
      if (v) out[k] = v
    }
  }
  return out
})

async function pasteClipboard() {
  try {
    const text = await navigator.clipboard.readText()
    if (text) {
      rawText.value = text
      nextTick(() => inputRef.value?.focus())
    }
  } catch {
    showToast({ type: 'warning', title: '无法读取剪贴板', description: '请手动粘贴（Ctrl/Cmd+V）' })
  }
}

async function parse() {
  const config = loadAiConfig()
  if (!hasEffectiveKey(config)) {
    showToast({ type: 'warning', title: '未配置 API Key', description: '请先在 AI 助手设置中配置' })
    return
  }
  errorState.value = ''
  isParsing.value = true
  const ctrl = new AbortController()
  try {
    parsed.value = await aiParseResume(config!, rawText.value, ctrl.signal)
  } catch (err: unknown) {
    errorState.value = err instanceof Error ? err.message : String(err)
  } finally {
    isParsing.value = false
  }
}

function backToEdit() {
  parsed.value = null
  errorState.value = ''
}

function findModuleByType(type: string): { id: string } | undefined {
  return store.modules.find(m => m.type === type) as { id: string } | undefined
}

// 确保某类型模块存在，返回其 id（不存在则新建）
function ensureModule(type: 'education' | 'experience' | 'project' | 'skill' | 'strength', title: string): string {
  const existing = findModuleByType(type)
  if (existing) return existing.id
  const id = store.addModule(type, title)
  if (!id) throw new Error(`无法创建「${title}」模块`)
  return id
}

function apply() {
  if (!parsed.value) return
  const p = parsed.value
  let count = 0

  try {
    // ---- Personal ----
    if (checks.personal && p.personal) {
      const mod = findModuleByType('personal')
      if (mod) {
        const item = store.modules.find(m => m.id === mod.id)?.items[0]
        if (item) {
          const pf = p.personal
          const setField = (key: string, val?: string) => {
            if (val != null && val !== '') {
              store.updateItem(mod.id, item.id, key, val)
            }
          }
          setField('name', pf.name)
          setField('position', pf.position)
          setField('phone', pf.phone)
          setField('email', pf.email)
          setField('location', pf.location)
          setField('link', pf.link)
          setField('summary', pf.summary)
          // extra 字段（gender/age/wechat/blog/github 等）：写进 item 顶层，
          // 渲染层会按 personalFields 展示；未知 key 也保留数据，便于后续扩展。
          if (pf.extra) {
            for (const [k, v] of Object.entries(pf.extra)) {
              if (v) {
                ;(item as Record<string, unknown>)[k] = v
              }
            }
          }
          count++
        }
      }
    }

    // ---- Education ----
    if (checks.education && p.education.length) {
      const id = ensureModule('education', '教育经历')
      for (const e of p.education) {
        store.addItem(id)
        const items = store.modules.find(m => m.id === id)!.items
        const last = items[items.length - 1]
        if (e.school) store.updateItem(id, last.id, 'school', e.school)
        if (e.degree) store.updateItem(id, last.id, 'degree', e.degree)
        if (e.major) store.updateItem(id, last.id, 'major', e.major)
        if (e.dateRange) store.updateItem(id, last.id, 'dateRange', e.dateRange)
        if (e.description) store.updateItem(id, last.id, 'description', e.description)
      }
      count++
    }

    // ---- Experience ----
    if (checks.experience && p.experience.length) {
      const id = ensureModule('experience', '工作经历')
      for (const e of p.experience) {
        store.addItem(id)
        const items = store.modules.find(m => m.id === id)!.items
        const last = items[items.length - 1]
        if (e.company) store.updateItem(id, last.id, 'company', e.company)
        if (e.position) store.updateItem(id, last.id, 'position', e.position)
        if (e.dateRange) store.updateItem(id, last.id, 'dateRange', e.dateRange)
        if (e.description) store.updateItem(id, last.id, 'description', e.description)
      }
      count++
    }

    // ---- Project ----
    if (checks.project && p.project.length) {
      const id = ensureModule('project', '项目经历')
      for (const pr of p.project) {
        store.addItem(id)
        const items = store.modules.find(m => m.id === id)!.items
        const last = items[items.length - 1]
        if (pr.name) store.updateItem(id, last.id, 'name', pr.name)
        if (pr.role) store.updateItem(id, last.id, 'role', pr.role)
        if (pr.dateRange) store.updateItem(id, last.id, 'dateRange', pr.dateRange)
        if (pr.description) store.updateItem(id, last.id, 'description', pr.description)
        if (pr.link) store.updateItem(id, last.id, 'link', pr.link)
      }
      count++
    }

    // ---- Strengths ----
    if (checks.strengths && p.strengths.length) {
      const id = ensureModule('strength', '个人优势')
      for (const s of p.strengths) {
        store.addItem(id)
        const items = store.modules.find(m => m.id === id)!.items
        const last = items[items.length - 1]
        store.updateItem(id, last.id, 'content', s)
      }
      count++
    }

    // ---- Skills ----
    if (checks.skills && p.skills.length) {
      const id = ensureModule('skill', '专业技能')
      for (const s of p.skills) {
        store.addItem(id)
        const items = store.modules.find(m => m.id === id)!.items
        const last = items[items.length - 1]
        if (s.name) store.updateItem(id, last.id, 'name', s.name)
        store.updateItem(id, last.id, 'content', s.content)
      }
      count++
    }

    if (count > 0) {
      showToast({ type: 'success', title: '填充完成', description: `已应用 ${count} 个模块` })
      close()
    } else {
      showToast({ type: 'warning', title: '未选择模块' })
    }
  } catch (err: unknown) {
    showToast({ type: 'error', title: '填充失败', description: err instanceof Error ? err.message : String(err) })
  }
}

function close() {
  emit('update:open', false)
  // 延迟清理，避免关闭动画期间闪烁
  setTimeout(() => {
    parsed.value = null
    errorState.value = ''
    rawText.value = ''
    checks.personal = checks.education = checks.experience = true
    checks.project = checks.strengths = checks.skills = true
  }, 200)
}
</script>

<style scoped>
.ai-parse-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 24px;
}
.ai-parse-modal {
  width: min(680px, 100%);
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  background: var(--color-bg, #fff);
  border-radius: 14px;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.25);
  overflow: hidden;
}
.ai-parse-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid var(--sidebar-border, #eee);
}
.ai-parse-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  font-size: 15px;
}
.ai-parse-close {
  border: none;
  background: transparent;
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
  color: var(--text-secondary, #888);
}
.ai-parse-body {
  padding: 18px;
  overflow-y: auto;
}
.ai-parse-intro {
  font-size: 13px;
  color: var(--text-secondary, #666);
  margin: 0 0 12px;
  line-height: 1.6;
}
.ai-parse-input {
  width: 100%;
  border: 1px solid var(--sidebar-border, #ddd);
  border-radius: 10px;
  padding: 12px;
  font-size: 13px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  line-height: 1.6;
  resize: vertical;
  box-sizing: border-box;
  background: var(--color-surface, #fafafa);
  color: var(--color-text, #1e1814);
}
.ai-parse-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 14px;
}
.ai-parse-btn {
  padding: 8px 16px;
  border-radius: 9px;
  border: 1px solid var(--sidebar-border, #ddd);
  background: var(--color-surface, #f3f3f3);
  cursor: pointer;
  font-size: 13px;
}
.ai-parse-btn--primary {
  background: var(--color-primary, #e8652b);
  color: #fff;
  border-color: transparent;
}
.ai-parse-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.ai-parse-error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 10px 12px;
  border-radius: 9px;
  background: rgba(239, 68, 68, 0.08);
  color: var(--color-error, #ef4444);
  font-size: 13px;
}
.ai-parse-retry {
  margin-left: auto;
  border: none;
  background: transparent;
  color: var(--color-error, #ef4444);
  text-decoration: underline;
  cursor: pointer;
}
.ai-parse-sections {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ai-parse-sec {
  border: 1px solid var(--sidebar-border, #eee);
  border-radius: 10px;
  overflow: hidden;
}
.ai-parse-sec-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--color-surface, #f7f7f7);
  font-weight: 600;
  font-size: 13px;
  cursor: pointer;
}
.ai-parse-sec-body {
  padding: 10px 14px;
  font-size: 13px;
}
.ai-parse-kv {
  display: flex;
  gap: 8px;
  padding: 2px 0;
}
.ai-parse-k {
  flex: 0 0 72px;
  color: var(--text-secondary, #888);
}
.ai-parse-v {
  flex: 1;
  word-break: break-word;
}
.ai-parse-item {
  padding: 6px 0;
  border-bottom: 1px dashed var(--sidebar-border, #eee);
}
.ai-parse-item:last-child { border-bottom: none; }
.ai-parse-muted {
  display: block;
  color: var(--text-secondary, #888);
  font-size: 12px;
  margin: 2px 0;
}
.ai-parse-desc {
  margin: 4px 0 0;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--color-text, #333);
  line-height: 1.6;
}
.ai-parse-list {
  margin: 0;
  padding-left: 18px;
  line-height: 1.7;
}
.ai-spinner {
  animation: ai-parse-spin 0.9s linear infinite;
}
@keyframes ai-parse-spin {
  to { transform: rotate(360deg); }
}
</style>
