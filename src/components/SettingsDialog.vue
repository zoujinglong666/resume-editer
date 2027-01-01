<template>
  <DialogRoot :open="open" @update:open="emit('update:open', $event)">
    <DialogPortal>
      <DialogOverlay class="st-overlay" />
      <DialogContent class="st-dialog">
        <!-- Header -->
        <div class="st-header">
          <div class="st-title">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            <span>设置</span>
          </div>
          <Button class="st-close" @click="emit('update:open', false)" aria-label="关闭">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </Button>
        </div>

        <!-- 隐私说明：明确数据归属与出网边界 -->
        <div class="st-privacy">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          <span>我们看不到你的数据。简历内容保存在你本机的 SQLite 数据库（并同步一份浏览器缓存），不会上传到我们的服务器。仅当你主动使用 AI 优化时，内容才会发往你自填的模型服务商。</span>
        </div>

        <div class="st-body">
          <!-- 组 1：编辑与显示 -->
          <section class="st-group">
            <h3 class="st-group-title">编辑与显示</h3>

            <div class="st-row">
              <div class="st-row-text">
                <div class="st-row-label">显示 A4 分页线</div>
                <div class="st-row-hint">在画布上标注每页 A4 边界，便于估算排版。</div>
              </div>
              <Switch :model-value="store.showPageBreaks ? true : false" @update:model-value="store.togglePageBreaks()" />
            </div>

            <div class="st-row">
              <div class="st-row-text">
                <div class="st-row-label">自动保存快照</div>
                <div class="st-row-hint">内容变更后自动生成版本快照，关闭页面也可恢复。</div>
              </div>
              <Switch :model-value="snapshots.autoSnapshot ? true : false" @update:model-value="(v: boolean) => snapshots.setAuto(v)" />
            </div>

            <div class="st-row">
              <div class="st-row-text">
                <div class="st-row-label">兼容旧版编辑模型</div>
                <div class="st-row-hint">仅在排查旧数据或兼容问题时开启；日常编辑请保持关闭。</div>
              </div>
              <Switch
                :model-value="!store.useNewModel"
                @update:model-value="(v: boolean) => { if (v === store.useNewModel) store.toggleModel() }"
              />
            </div>
          </section>

          <!-- 组 2：AI 配置 -->
          <section class="st-group">
            <h3 class="st-group-title">AI 配置</h3>

            <div class="st-field">
              <label>服务商</label>
              <select v-model="aiForm.provider" class="st-select" @change="onProviderChange">
                <option value="deepseek">DeepSeek</option>
                <option value="openai">OpenAI</option>
                <option value="claude">Claude</option>
                <option value="sensenova"> SenseNova</option>
                <option value="agnes">Agnes 2.5 Flash</option>
                <option value="custom">自定义</option>
              </select>
            </div>

            <div class="st-field">
              <label>API Key</label>
              <input
                v-model="aiForm.apiKey"
                :type="showKey ? 'text' : 'password'"
                class="st-input"
                placeholder="sk-..."
                autocomplete="off"
              />
              <button class="st-eye" type="button" @click="showKey = !showKey">
                {{ showKey ? '隐藏' : '显示' }}
              </button>
            </div>

            <div class="st-field">
              <label>Base URL</label>
              <input
                v-model="aiForm.baseUrl"
                type="text"
                class="st-input"
                placeholder="https://api.example.com/v1"
                autocomplete="off"
              />
            </div>

            <div class="st-field">
              <label>模型</label>
              <input
                v-model="aiForm.model"
                type="text"
                class="st-input"
                placeholder="模型名称"
                autocomplete="off"
              />
            </div>

            <!-- DeepSeek 专属：深度思考 -->
            <template v-if="aiForm.provider === 'deepseek'">
              <div class="st-row" style="padding: 6px 0;">
                <div class="st-row-text">
                  <div class="st-row-label">深度思考</div>
                  <div class="st-row-hint">启用 DeepSeek-V4 推理能力（thinking + reasoning_effort）。</div>
                </div>
                <Switch
                  :model-value="aiForm.enableThinking ? true : false"
                  @update:model-value="(v: boolean) => { aiForm.enableThinking = v; if (v && !aiForm.reasoningEffort) aiForm.reasoningEffort = 'high' }"
                />
              </div>
              <div class="st-field" v-if="aiForm.enableThinking">
                <label>推理强度</label>
                <select v-model="aiForm.reasoningEffort" class="st-select">
                  <option value="low">low（省时）</option>
                  <option value="medium">medium</option>
                  <option value="high">high（最强）</option>
                </select>
              </div>
              <div class="st-doc-link">
                <a href="https://platform.deepseek.com/" target="_blank" rel="noopener">申请 API Key</a>
                <span>·</span>
                <a href="https://api-docs.deepseek.com/zh-cn/" target="_blank" rel="noopener">官方文档</a>
              </div>
            </template>

            <div class="st-ai-actions">
              <Button class="st-btn" @click="saveAi">保存 AI 配置</Button>
              <span class="st-ai-status" :class="aiStatus.type">{{ aiStatus.text }}</span>
            </div>
          </section>

          <!-- 组 3：数据与引导 -->
          <section class="st-group">
            <h3 class="st-group-title">数据与引导</h3>

            <div class="st-row">
              <div class="st-row-text">
                <div class="st-row-label">重新查看起手式引导</div>
                <div class="st-row-hint">再次显示首次进入时的 3 步上手引导。</div>
              </div>
              <Button class="st-btn st-btn--ghost" @click="reopenGuide">查看引导</Button>
            </div>

            <div class="st-row">
              <div class="st-row-text">
                <div class="st-row-label">切换开始方式</div>
                <div class="st-row-hint">在「示例简历 / 空白简历 / 模板库」之间重新选择（会替换当前内容）。</div>
              </div>
              <Button class="st-btn st-btn--ghost" @click="switchStartMode">选择</Button>
            </div>

            <div class="st-row">
              <div class="st-row-text">
                <div class="st-row-label">重置本地数据</div>
                <div class="st-row-hint">清除所有本地简历内容、快照与偏好设置，恢复初始状态。</div>
              </div>
              <Button class="st-btn st-btn--danger" @click="resetAll">重置</Button>
            </div>
          </section>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<script setup lang="ts">
import { ref, reactive, watch } from 'vue'
import Button from './ui/Button.vue'
import Switch from './ui/Switch.vue'
import { DialogRoot, DialogPortal, DialogOverlay, DialogContent } from 'reka-ui'
import { useResumeStore } from '../stores/resume'
import { useSnapshots } from '../composables/useSnapshots'
import { showConfirm, showAlert } from '../utils/confirm'
import type { AiConfig } from '../utils/ai'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ 'update:open': [boolean] }>()

const store = useResumeStore()
const snapshots = useSnapshots()

// ---- AI 配置表单（绑定 store 单例，与 AiPanel 共享）----
const showKey = ref(false)
const aiForm = reactive<AiConfig>(store.aiConfig ? { ...store.aiConfig } : store.getDefaultAiConfigFor('sensenova'))
const aiStatus = reactive<{ type: 'idle' | 'ok' | 'err'; text: string }>({ type: 'idle', text: '' })

function syncAiForm() {
  const src = store.aiConfig
  if (src) {
    aiForm.provider = src.provider
    aiForm.apiKey = src.apiKey
    aiForm.baseUrl = src.baseUrl
    aiForm.model = src.model
    aiForm.temperature = src.temperature
    aiForm.maxTokens = src.maxTokens
  }
}

// 打开弹窗时同步一次最新值
watch(() => props.open, (v) => {
  if (v) {
    syncAiForm()
    aiStatus.type = 'idle'
    aiStatus.text = ''
  }
})

function onProviderChange() {
  // 切换服务商时，若字段为空则用该服务商默认值填充（不覆盖已填内容）
  const def = store.getDefaultAiConfigFor(aiForm.provider)
  if (!aiForm.baseUrl) aiForm.baseUrl = def.baseUrl
  if (!aiForm.model) aiForm.model = def.model
}

function saveAi() {
  if (!aiForm.apiKey.trim()) {
    aiStatus.type = 'err'
    aiStatus.text = '请填写 API Key'
    return
  }
  store.saveAiConfig({ ...aiForm })
  aiStatus.type = 'ok'
  aiStatus.text = '已保存'
}

// ---- 数据与引导 ----
function reopenGuide() {
  store.reopenOnboarding()
  emit('update:open', false)
}

function switchStartMode() {
  // 用非持久化的开关唤起选择层，避免改动 startModeChosen 导致下次刷新又自动弹出
  store.showStartMode = true
  emit('update:open', false)
}

async function resetAll() {
  const ok = await showConfirm({
    title: '重置本地数据',
    description: '将清除所有本地简历内容、版本快照与偏好设置，且不可撤销。确定继续？',
  })
  if (!ok) return
  try {
    localStorage.removeItem('resume-editor-data')
    localStorage.removeItem('resume-editor-snapshots')
    localStorage.removeItem('resume-editor-auto-snapshot')
    localStorage.removeItem('resume-editor-show-page-breaks')
    localStorage.removeItem('resume-editor-onboarded')
    localStorage.removeItem('resume-editor-ai-config')
    await showAlert({ title: '已重置', description: '本地数据已清除，即将刷新页面。' })
    location.reload()
  } catch {
    await showAlert({ title: '重置失败', description: '清除本地数据时发生错误。' })
  }
}
</script>

<style scoped>
.st-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  z-index: 60;
}
.st-dialog {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 520px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 64px);
  background: var(--surface-color, #fff);
  border-radius: 14px;
  box-shadow: 0 24px 64px rgba(15, 23, 42, 0.28);
  z-index: 61;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.st-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-color, #eef0f3);
}
.st-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-color, #1e1814);
}
.st-close {
  background: transparent;
  border: none;
  color: var(--text-muted, #8a8f98);
  cursor: pointer;
  padding: 4px;
  border-radius: 6px;
}
.st-close:hover { background: rgba(0, 0, 0, 0.05); }
.st-privacy {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 20px;
  background: color-mix(in srgb, var(--primary-color, #e8652b) 8%, transparent);
  border-bottom: 1px solid var(--border-color, #eef0f3);
  color: var(--text-color, #1e1814);
  font-size: 12px;
  line-height: 1.5;
}
.st-privacy svg {
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--primary-color, #e8652b);
}
.st-privacy span { opacity: 0.85; }
.st-body {
  padding: 8px 20px 20px;
  overflow-y: auto;
}
.st-group {
  padding: 16px 0;
  border-bottom: 1px solid var(--border-color, #f0f1f4);
}
.st-group:last-child { border-bottom: none; }
.st-group-title {
  margin: 0 0 12px;
  font-size: 13px;
  font-weight: 600;
  color: var(--primary-color, #e8652b);
  letter-spacing: 0.02em;
}
.st-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 0;
}
.st-row-text { flex: 1; }
.st-row-label { font-size: 14px; color: var(--text-color, #1e1814); }
.st-row-hint { font-size: 12px; color: var(--text-muted, #8a8f98); margin-top: 2px; }

.st-field {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 0;
}
.st-field label {
  width: 80px;
  flex-shrink: 0;
  font-size: 13px;
  color: var(--text-muted, #8a8f98);
}
.st-input, .st-select {
  flex: 1;
  height: 34px;
  padding: 0 10px;
  border: 1px solid var(--border-color, #e3e6ea);
  border-radius: 8px;
  font-size: 13px;
  background: var(--bg-color, #fff);
  color: var(--text-color, #1e1814);
  outline: none;
}
.st-input:focus, .st-select:focus { border-color: var(--primary-color, #e8652b); }
.st-eye {
  flex-shrink: 0;
  background: transparent;
  border: 1px solid var(--border-color, #e3e6ea);
  border-radius: 6px;
  font-size: 12px;
  color: var(--text-muted, #8a8f98);
  padding: 4px 8px;
  cursor: pointer;
}
.st-ai-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 10px;
}
.st-ai-status { font-size: 12px; }
.st-ai-status.ok { color: #16a34a; }
.st-ai-status.err { color: #dc2626; }
.st-doc-link {
  font-size: 12px;
  color: var(--text-muted, #8a8f98);
  margin-top: 6px;
}
.st-doc-link a {
  color: var(--primary-color, #e8652b);
  text-decoration: none;
}
.st-doc-link a:hover { text-decoration: underline; }
.st-doc-link span { margin: 0 6px; }

.st-btn {
  font-size: 13px;
  padding: 7px 14px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  background: var(--primary-color, #e8652b);
  color: #fff;
}
.st-btn--ghost {
  background: transparent;
  border: 1px solid var(--border-color, #e3e6ea);
  color: var(--text-color, #1e1814);
}
.st-btn--danger {
  background: #dc2626;
}
.st-btn--danger:hover { background: #b91c1c; }
</style>
