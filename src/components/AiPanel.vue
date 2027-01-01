<template>
  <div class="ai-panel no-print">
    <!-- AI Config Modal -->
    <div v-if="showConfig" class="ai-config-overlay" @click.self="showConfig = false">
      <div class="ai-config-modal">
        <div class="ai-config-header">
          <h3>AI 设置</h3>
          <Button class="ai-close-btn" @click="showConfig = false">&times;</Button>
        </div>
        <div class="ai-config-body">
          <div class="ai-form-group">
            <label>AI 服务商</label>
            <select v-model="configForm.provider" class="ai-select">
              <option value="deepseek">DeepSeek</option>
              <option value="openai">OpenAI (GPT)</option>
              <option value="claude">Anthropic (Claude)</option>
              <option value="sensenova">商汤 SenseNova（免费·推荐）</option>
              <option value="agnes">Agnes 2.5 Flash（免费）</option>
              <option value="custom">自定义端点</option>
            </select>
          </div>
          <div class="ai-form-group">
            <label>API Key</label>
            <div class="ai-input-wrap">
              <input
                v-model="configForm.apiKey"
                :type="showKey ? 'text' : 'password'"
                class="ai-input"
                placeholder="sk-..."
              />
              <Button
                type="button"
                class="ai-key-toggle"
                :tip="showKey ? '隐藏 Key' : '显示 Key'"
                @click="showKey = !showKey"
              >
                <svg v-if="!showKey" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>
                <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-6.5 0-10-7-10-7a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>
              </Button>
            </div>
          </div>
          <div class="ai-form-group">
            <label>Base URL</label>
            <input
              v-model="configForm.baseUrl"
              type="text"
              class="ai-input"
              :placeholder="configForm.provider === 'openai' ? 'https://api.openai.com/v1' : configForm.provider === 'claude' ? 'https://api.anthropic.com/v1' : configForm.provider === 'deepseek' ? 'https://api.deepseek.com' : configForm.provider === 'sensenova' ? 'https://token.sensenova.cn/v1' : 'https://your-api.com/v1'"
            />
          </div>
          <div class="ai-form-group">
            <label>模型</label>
            <select
              v-if="configForm.provider === 'deepseek'"
              v-model="deepseekModelSelect"
              class="ai-input"
            >
              <option value="deepseek-v4-flash">deepseek-v4-flash（快速）</option>
              <option value="deepseek-v4-pro">deepseek-v4-pro（更强）</option>
              <option value="__custom__">自定义…</option>
            </select>
            <select
              v-else-if="configForm.provider === 'sensenova'"
              v-model="configForm.model"
              class="ai-input"
            >
              <option value="sensenova-6.7-flash-lite">sensenova-6.7-flash-lite（免费·多模态）</option>
              <option value="deepseek-v4-flash">deepseek-v4-flash（免费·走商汤端点）</option>
              <option value="sensenova-u1-fast">sensenova-u1-fast（信息图专用）</option>
            </select>
            <select
              v-else-if="configForm.provider === 'agnes'"
              v-model="configForm.model"
              class="ai-input"
            >
              <option value="agnes-2.5-flash">agnes-2.5-flash（免费·512K 上下文）</option>
            </select>
            <input
              v-else
              v-model="configForm.model"
              type="text"
              class="ai-input"
              :placeholder="configForm.provider === 'openai' ? 'gpt-4o-mini' : configForm.provider === 'claude' ? 'claude-3-5-sonnet-20241022' : 'model-name'"
            />
          </div>
          <div
            v-if="configForm.provider === 'deepseek' && deepseekModelSelect === '__custom__'"
            class="ai-form-group"
          >
            <label>自定义模型名</label>
            <input
              v-model="configForm.model"
              type="text"
              class="ai-input"
              placeholder="如 deepseek-chat"
            />
          </div>
          <Button class="ai-save-btn" @click="saveConfig">保存配置</Button>
        </div>
      </div>
    </div>

    <!-- Main Panel -->
    <div class="ai-panel-header">
      <span class="ai-panel-title">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a4 4 0 0 1 4 4v1a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4z"/><path d="M16 14h.01"/><path d="M8 14h.01"/><path d="M12 17v4"/><path d="M8 21h8"/></svg>
        AI 助手
      </span>
      <Button v-if="isBusy" class="ai-stop-btn" @click="stopAll" tip="停止生成">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>
        停止
      </Button>
      <Button class="ai-config-btn" @click="openConfig" tip="AI 设置">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
      </Button>
      <Button class="ai-config-btn ai-collapse-btn" tip="收起 AI 助手" aria-label="收起 AI 助手" @click="store.requestCloseRightPanel = true">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
      </Button>
    </div>

    <!-- 分组：AI 优化 / 简历体检 -->
    <div class="ai-groups">
      <button
        v-for="g in groups"
        :key="g.key"
        class="ai-group"
        :class="{ active: activeGroup === g.key }"
        @click="activeGroup = g.key"
      >{{ g.label }}</button>
    </div>

    <!-- 组内功能按钮 -->
    <div class="ai-features">
      <button
        v-for="f in featuresOf(activeGroup)"
        :key="f.key"
        class="ai-feature"
        :class="{ active: activeFeature === f.key }"
        @click="activeFeature = f.key"
      >
        <span class="ai-feature-icon" v-html="f.icon" />
        <span class="ai-feature-label">{{ f.label }}</span>
      </button>
    </div>

    <!-- Feature Content -->
    <div class="ai-tab-content">
      <!-- Generate -->
      <template v-if="activeFeature === 'generate'">
        <div v-if="store.activeVersionId" class="ai-bound-hint">
          <span class="ai-bound-dot" />
          <span>
            已关联当前版本「{{ store.activeVersionName }}」{{ store.activeVersion?.jobDescription ? ' · 目标岗位与 JD 自动带入' : '' }}，此处修改会同步到当前草稿
          </span>
        </div>
        <div class="ai-section">
          <div class="ai-label-row">
            <label class="ai-label">目标职位</label>
            <button
              v-if="store.targetRole || store.jobDescription"
              type="button"
              class="ai-inline-link"
              @click="clearGenBinding"
            >清空岗位 / JD</button>
          </div>
          <input v-model="genJobTitle" class="ai-input" placeholder="如：高级前端工程师（已绑定版本时自动带入）" />
        </div>
        <div class="ai-section">
          <label class="ai-label">职位描述 (JD)</label>
          <textarea v-model="genJdText" class="ai-textarea" rows="5" placeholder="粘贴职位描述；已关联岗位版本时会自动带入当前版本 JD..." />
        </div>
        <button type="button" class="ai-more-toggle" :aria-expanded="showGenMore" @click="showGenMore = !showGenMore">
          <span>更多生成选项（公司名称 / 自定义提示词）</span>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" :style="{ transform: showGenMore ? 'rotate(180deg)' : 'none' }"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <template v-if="showGenMore">
          <div class="ai-section">
            <label class="ai-label">公司名称</label>
            <input v-model="genForm.company" class="ai-input" placeholder="如：字节跳动" />
          </div>
          <div class="ai-section">
            <label class="ai-label">自定义提示词</label>
            <textarea v-model="genForm.customPrompt" class="ai-textarea" rows="3" placeholder="描述你想生成的内容，如：帮我写一段关于微服务架构优化的工作描述..." />
          </div>
        </template>
        <Button
          class="ai-action-btn"
          :disabled="isGenerating || !hasAiConfig"
          @click="handleGenerate"
        >
          <svg v-if="isGenerating" class="ai-spinner" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>
          {{ isGenerating ? '生成中...' : 'AI 生成内容' }}
        </Button>
      </template>

      <!-- Polish Tab -->
      <template v-if="activeFeature === 'polish'">
        <div class="ai-section">
          <label class="ai-label">选择要润色的模块</label>
          <select v-model="polishModuleId" class="ai-select">
            <option value="">请选择模块</option>
            <option v-for="mod in editableModules" :key="mod.id" :value="mod.id">{{ mod.title }}</option>
          </select>
        </div>
        <div v-if="polishModuleId" class="ai-section">
          <label class="ai-label">选择条目</label>
          <select v-model="polishItemId" class="ai-select">
            <option value="">请选择条目</option>
            <option v-for="(item, idx) in polishItems" :key="item.id" :value="item.id">
              条目 {{ idx + 1 }}: {{ getItemPreview(item) }}
            </option>
          </select>
        </div>
        <div class="ai-section">
          <label class="ai-label">润色要求（可选）</label>
          <input v-model="polishInstruction" class="ai-input" placeholder="如：更突出量化成果、更简洁..." />
        </div>
        <Button
          class="ai-action-btn"
          :disabled="isPolishing || !hasAiConfig || !polishItemId"
          @click="handlePolish"
        >
          <svg v-if="isPolishing" class="ai-spinner" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>
          {{ isPolishing ? '润色中...' : 'AI 润色' }}
        </Button>
      </template>

      <!-- AI Score Tab -->
      <template v-if="activeFeature === 'ai-score'">
        <div class="ai-section">
          <label class="ai-label">目标职位（可选，用于关键词匹配）</label>
          <input v-model="aiScoreJob" class="ai-input" placeholder="如：后端开发工程师" />
        </div>
        <Button
          class="ai-action-btn"
          :disabled="isAiScoring || !hasAiConfig"
          @click="handleAiScore"
        >
          <svg v-if="isAiScoring" class="ai-spinner" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>
          {{ isAiScoring ? '分析中...' : 'AI 深度评分' }}
        </Button>
      </template>

      <!-- Summary Tab -->
      <template v-if="activeFeature === 'summary'">
        <div class="ai-section">
          <label class="ai-label">目标职位（可选）</label>
          <input v-model="summaryJob" class="ai-input" placeholder="如：高级前端工程师" />
        </div>
        <Button
          class="ai-action-btn"
          :disabled="isSummarizing || !hasAiConfig"
          @click="handleSummary"
        >
          <svg v-if="isSummarizing" class="ai-spinner" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>
          {{ isSummarizing ? '生成中...' : 'AI 生成摘要 / 亮点' }}
        </Button>
      </template>

      <!-- JD Match Tab -->
      <template v-if="activeFeature === 'jd'">
        <div class="ai-section">
          <label class="ai-label">目标职位（可选）</label>
          <input v-model="jdJob" class="ai-input" placeholder="如：后端开发工程师" />
        </div>
        <div class="ai-section">
          <label class="ai-label">职位描述 (JD)</label>
          <textarea v-model="jdText" class="ai-textarea" rows="6" placeholder="粘贴职位描述，AI 将分析匹配度、缺失关键词与针对性建议..." />
        </div>
        <Button
          class="ai-action-btn"
          :disabled="isAnalyzingJd || !hasAiConfig"
          @click="handleJdMatch"
        >
          <svg v-if="isAnalyzingJd" class="ai-spinner" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>
          {{ isAnalyzingJd ? '分析中...' : '分析 JD 匹配度' }}
        </Button>
      </template>

      <!-- 离线 ATS 兼容性检查（无需 API Key） -->
      <template v-if="activeFeature === 'ats'">
        <AtsChecker />
      </template>

      <!-- 离线简历评分（无需 API Key） -->
      <template v-if="activeFeature === 'score'">
        <ScoringPanel />
      </template>

      <!-- Optimize Tab -->
      <template v-if="activeFeature === 'optimize'">
        <div class="ai-section">
          <label class="ai-label">目标职位（可选，用于针对性优化）</label>
          <input v-model="optJob" class="ai-input" placeholder="如：AI 应用工程师" />
        </div>
        <p class="ai-hint-text">AI 将通读整份简历，逐模块重写 / 润色所有描述，并给出改进行动清单。</p>
        <Button
          class="ai-action-btn"
          :disabled="isOptimizing || !hasAiConfig"
          @click="handleOptimize"
        >
          <svg v-if="isOptimizing" class="ai-spinner" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>
          {{ isOptimizing ? '优化中...' : '一键优化整份简历' }}
        </Button>
      </template>

      <!-- JD-Optimize Tab (resume-jd-optimizer-cn workflow) -->
      <template v-if="activeFeature === 'jd-optimize'">
        <div class="ai-section">
          <label class="ai-label">目标职位（可选）</label>
          <input v-model="jdoJob" class="ai-input" placeholder="如：高级前端工程师" />
        </div>
        <div class="ai-section">
          <label class="ai-label">职位描述 (JD)</label>
          <textarea v-model="jdoJdText" class="ai-textarea" rows="5" placeholder="粘贴职位描述，AI 将按「解析 JD → 证据映射 → 缺口追问 → 简历重写」流程优化..." />
        </div>
        <div class="ai-section">
          <label class="ai-label">补充素材（可选，回答追问后回填）</label>
          <textarea v-model="jdoExtra" class="ai-textarea" rows="3" placeholder="把 AI 追问的补充素材粘贴到这里，重写时会一并纳入..." />
        </div>

        <div class="ai-jdo-steps">
          <div class="ai-jdo-step" :class="{ active: jdoStage === 'parse', done: isStageDone('parse') }">
            <span class="ai-jdo-dot">1</span> 解析 JD
          </div>
          <div class="ai-jdo-step" :class="{ active: jdoStage === 'map', done: isStageDone('map') }">
            <span class="ai-jdo-dot">2</span> 证据映射
          </div>
          <div class="ai-jdo-step" :class="{ active: jdoStage === 'ask', done: isStageDone('ask') }">
            <span class="ai-jdo-dot">3</span> 缺口追问
          </div>
          <div class="ai-jdo-step" :class="{ active: jdoStage === 'rewrite', done: isStageDone('rewrite') }">
            <span class="ai-jdo-dot">4</span> 简历重写
          </div>
        </div>

        <Button
          class="ai-action-btn"
          :disabled="isJdoRunning || !hasAiConfig || !jdoJdText.trim()"
          @click="handleJdOptimize"
        >
          <svg v-if="isJdoRunning" class="ai-spinner" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>
          {{ isJdoRunning ? '执行中...' : (jdoStage ? '继续流程' : '开始 JD 优化') }}
        </Button>

        <!-- JD 解析结果 -->
        <div v-if="jdoParse" class="ai-result">
          <div class="ai-result-header"><span>① JD 解析</span></div>
          <div class="ai-result-content">
            <div class="ai-score-section"><strong>岗位</strong><p>{{ jdoParse.role || '（未识别）' }}</p></div>
            <div v-if="jdoParse.hardRequirements.length" class="ai-score-section"><strong>硬性门槛</strong><ul><li v-for="(s,i) in jdoParse.hardRequirements" :key="i">{{ s }}</li></ul></div>
            <div v-if="jdoParse.coreSkills.length" class="ai-score-section"><strong>核心技能</strong><ul><li v-for="(s,i) in jdoParse.coreSkills" :key="i">{{ s }}</li></ul></div>
            <div v-if="jdoParse.tools.length" class="ai-score-section"><strong>工具平台</strong><ul><li v-for="(s,i) in jdoParse.tools" :key="i">{{ s }}</li></ul></div>
            <div v-if="jdoParse.bonuses.length" class="ai-score-section"><strong>加分项</strong><ul><li v-for="(s,i) in jdoParse.bonuses" :key="i">{{ s }}</li></ul></div>
            <div v-if="jdoParse.eliminationRisks.length" class="ai-score-section"><strong>淘汰风险</strong><ul><li v-for="(s,i) in jdoParse.eliminationRisks" :key="i" class="ai-weakness-item">{{ s }}</li></ul></div>
            <div v-if="jdoParse.keywords.length" class="ai-score-section">
              <strong>关键词权重</strong>
              <ul>
                <li v-for="(k,i) in jdoParse.keywords" :key="i">
                  {{ k.keyword }} <span class="ai-jdo-weight" :class="`w-${k.weight}`">{{ k.weight }}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <!-- 证据映射结果 -->
        <div v-if="jdoMappings.length" class="ai-result">
          <div class="ai-result-header"><span>② 证据映射</span></div>
          <div class="ai-result-content">
            <div
              v-for="(m, i) in jdoMappings"
              :key="i"
              class="ai-jdo-map"
              :class="`st-${m.status}`"
            >
              <div class="ai-jdo-map-head">
                <span class="ai-jdo-badge">{{ evidenceStatusLabel(m.status) }}</span>
                <span class="ai-jdo-kw">{{ m.keyword }}</span>
              </div>
              <div class="ai-jdo-evidence">证据：{{ m.evidence }}</div>
              <div v-if="m.suggestion" class="ai-jdo-sug">建议：{{ m.suggestion }}</div>
            </div>
          </div>
        </div>

        <!-- 缺口追问结果 -->
        <div v-if="jdoQuestions.length" class="ai-result">
          <div class="ai-result-header">
            <span>③ 缺口追问（可回答后回填上方「补充素材」）</span>
          </div>
          <div class="ai-result-content">
            <ol class="ai-jdo-q">
              <li v-for="(q, i) in jdoQuestions" :key="i">{{ q }}</li>
            </ol>
          </div>
        </div>

        <!-- 重写结果 + 回填 -->
        <div v-if="jdoResult" class="ai-result">
          <div class="ai-result-header">
            <span>④ 简历重写</span>
            <div class="ai-result-actions">
              <Button class="ai-result-btn" @click="applyJdOptimize" tip="回填到自由编排模块">回填全部</Button>
            </div>
          </div>
          <div class="ai-result-content">
            <div v-for="mod in jdoResult.modules" :key="mod.id" class="ai-opt-module">
              <strong>{{ moduleTitle(mod.id) }}</strong>
              <DiffView
                v-for="(it, i) in mod.items"
                :key="i"
                class="ai-opt-diff"
                :old-text="currentItemText(mod.id, i)"
                :new-text="it"
              />
            </div>
            <div v-if="jdoResult.suggestedModules?.length" class="ai-score-section">
              <strong>建议新增模块：</strong>
              <ul>
                <li v-for="(s, i) in jdoResult.suggestedModules" :key="i">
                  <strong>{{ s.title }}</strong>（{{ s.type }}）：{{ s.content }}
                  <Button class="ai-result-btn" @click="addSuggestedModule(s)">新增</Button>
                </li>
              </ul>
            </div>
            <div v-if="jdoResult.actionPlan.length" class="ai-score-section">
              <strong>改进行动清单：</strong>
              <ul><li v-for="(s, i) in jdoResult.actionPlan" :key="i">{{ s }}</li></ul>
            </div>
          </div>
        </div>
      </template>

      <!-- Result Display -->
      <div v-if="resultText" class="ai-result">
        <div class="ai-result-header">
          <span>AI 结果</span>
          <div class="ai-result-actions">
            <Button class="ai-result-btn" @click="applyResult" :disabled="isGenerating" tip="应用到当前选中">应用</Button>
            <Button class="ai-result-btn" @click="copyResult" :disabled="isGenerating" tip="复制">复制</Button>
          </div>
        </div>
        <!-- 润色条目：展示原文 → 改写后的差异对比 -->
        <DiffView
          v-if="activeFeature === 'polish' && polishBefore && resultText"
          class="ai-result-diff"
          :old-text="polishBefore"
          :new-text="resultText"
        />
        <div class="ai-result-content" v-html="renderResult(resultText)" />
        <span v-if="isGenerating" class="ai-type-cursor" />
      </div>

      <!-- Error + Retry -->
      <div v-if="errorState" class="ai-error">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        <span class="ai-error-msg">{{ errorState.msg }}</span>
        <Button class="ai-error-retry" @click="retry">重试</Button>
      </div>

      <!-- AI Score Result -->
      <div v-if="aiScoreResult" class="ai-score-result">
        <div class="ai-score-header">
          <span>AI 评分结果</span>
          <span class="ai-score-total" :style="{ color: aiScoreColor }">{{ aiScoreResult.score }}分</span>
        </div>
        <p class="ai-score-feedback">{{ aiScoreResult.feedback }}</p>
        <div v-if="aiScoreResult.suggestions?.length" class="ai-score-section">
          <strong>改进建议：</strong>
          <ul>
            <li v-for="(s, i) in aiScoreResult.suggestions" :key="i">{{ s }}</li>
          </ul>
        </div>
        <div v-if="aiScoreResult.strengths?.length" class="ai-score-section">
          <strong>亮点：</strong>
          <ul>
            <li v-for="(s, i) in aiScoreResult.strengths" :key="i" class="ai-strength-item">{{ s }}</li>
          </ul>
        </div>
        <div v-if="aiScoreResult.weaknesses?.length" class="ai-score-section">
          <strong>不足：</strong>
          <ul>
            <li v-for="(s, i) in aiScoreResult.weaknesses" :key="i" class="ai-weakness-item">{{ s }}</li>
          </ul>
        </div>
      </div>

      <!-- Summary Result -->
      <div v-if="summaryResult" class="ai-result">
        <div class="ai-result-header">
          <span>AI 摘要 / 亮点</span>
          <div class="ai-result-actions">
            <Button class="ai-result-btn" @click="applySummary" tip="应用到个人简介">应用</Button>
            <Button class="ai-result-btn" @click="copyText(summaryResult.summary)" tip="复制">复制</Button>
          </div>
        </div>
        <div class="ai-result-content">
          <div class="ai-score-section"><strong>个人简介</strong><p>{{ summaryResult.summary }}</p></div>
          <div class="ai-score-section"><strong>一句话亮点</strong><p class="ai-highlight">{{ summaryResult.highlight }}</p></div>
        </div>
      </div>

      <!-- JD Match Result -->
      <div v-if="jdResult" class="ai-score-result">
        <div class="ai-score-header">
          <span>JD 匹配度</span>
          <span class="ai-score-total" :style="{ color: jdScoreColor }">{{ jdResult.score }}分</span>
        </div>
        <div v-if="jdResult.matched?.length" class="ai-score-section">
          <strong>已匹配：</strong>
          <ul><li v-for="(s, i) in jdResult.matched" :key="i" class="ai-strength-item">{{ s }}</li></ul>
        </div>
        <div v-if="jdResult.missing?.length" class="ai-score-section">
          <strong>缺失 / 偏弱：</strong>
          <ul><li v-for="(s, i) in jdResult.missing" :key="i" class="ai-weakness-item">{{ s }}</li></ul>
        </div>
        <div v-if="jdResult.suggestions?.length" class="ai-score-section">
          <strong>改进建议：</strong>
          <ul><li v-for="(s, i) in jdResult.suggestions" :key="i">{{ s }}</li></ul>
        </div>
      </div>

      <!-- Optimize Result -->
      <div v-if="optimizeResult" class="ai-result">
        <div class="ai-result-header">
          <span>优化结果</span>
          <div class="ai-result-actions">
            <Button class="ai-result-btn" @click="applyOptimize" tip="应用到全部模块">应用全部</Button>
          </div>
        </div>
        <div class="ai-result-content">
          <div v-for="mod in optimizeResult.modules" :key="mod.id" class="ai-opt-module">
            <strong>{{ moduleTitle(mod.id) }}</strong>
            <DiffView
              v-for="(it, i) in mod.items"
              :key="i"
              class="ai-opt-diff"
              :old-text="currentItemText(mod.id, i)"
              :new-text="it"
            />
          </div>
          <div v-if="optimizeResult.actionPlan?.length" class="ai-score-section">
            <strong>改进行动清单：</strong>
            <ul><li v-for="(s, i) in optimizeResult.actionPlan" :key="i">{{ s }}</li></ul>
          </div>
        </div>
      </div>

      <!-- No Config Hint -->
      <div v-if="!hasAiConfig" class="ai-hint ai-hint--action">
        <span class="ai-hint-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a4 4 0 0 1 4 4v1a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4z"/><path d="M16 14h.01"/><path d="M8 14h.01"/><path d="M12 17v4"/><path d="M8 21h8"/></svg>
        </span>
        <div class="ai-hint-body">
          <strong>配置 AI 服务后开始使用</strong>
          <span>填写 API Key 即可生成内容、评分与 JD 匹配分析；Key 仅保存在本机。</span>
        </div>
        <button type="button" class="ai-hint-btn" @click="openConfig">去配置</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import Button from './ui/Button.vue'
import AtsChecker from './AtsChecker.vue'
import ScoringPanel from './ScoringPanel.vue'
import { ref, computed, reactive, watch } from 'vue'
import { useResumeStore } from '../stores/resume'
import {
  getDefaultAiConfig,
  aiGenerateContent, aiPolishContent, aiGenerateFromJD, aiScoreResume,
  aiSummarizeResume, aiAnalyzeJDMatch, aiOptimizeResume, buildResumeText,
  hasEffectiveKey,
  type AiConfig,
} from '../utils/ai'
import {
  parseJd, mapEvidence, askFollowups, rewriteResume, buildModuleTextWithIds,
  evidenceStatusLabel,
  type JdParseResult, type EvidenceMapping, type JdOptimizeResult,
} from '../utils/jdOptimizer'
import { showToast } from '../utils/toast'
import { sanitizeRichHtml } from '../utils/sanitizeHtml'
import DiffView from './DiffView.vue'

const store = useResumeStore()

// ---- 三段式分组 ----
type GroupKey = 'improve' | 'check'
type FeatureKey = 'generate' | 'polish' | 'ai-score' | 'summary' | 'jd' | 'optimize' | 'jd-optimize' | 'ats' | 'score'

const groups: { key: GroupKey; label: string }[] = [
  { key: 'improve', label: 'AI 优化' },
  { key: 'check', label: '简历体检' },
]

// 每组下的功能按钮（icon 用内联 svg）
// 注：生成 / 润色等单条写作能力已下沉到每个描述框的「就地 AI（写/润/扩/缩）」，
// 此处面板只保留两件“重活” + 离线体检，避免功能过载。
const features: Record<GroupKey, { key: FeatureKey; label: string; icon: string }[]> = {
  improve: [
    { key: 'optimize', label: '整份优化', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L3 14h9l-1 8 10-12h-9z"/></svg>' },
    { key: 'jd-optimize', label: 'JD 优化', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 4.6L19 9.2l-4.3 2.4L13.8 16 12 20l-1.8-4-4.3-2.4L13 9.2z"/><path d="M19 14l.9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9z" transform="translate(-2 -1)"/></svg>' },
  ],
  check: [
    { key: 'ats', label: 'ATS 检查', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>' },
    { key: 'score', label: '离线评分', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="20" x2="6" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="18" y1="20" x2="18" y2="14"/><line x1="3" y1="20" x2="21" y2="20"/></svg>' },
  ],
}

function featuresOf(g: GroupKey) {
  return features[g]
}

// 当前选中的分组 + 功能（默认进入整份优化）
const activeGroup = ref<GroupKey>('improve')
const activeFeature = ref<FeatureKey>('optimize')

// 外部请求跳转（如 PhaseBar 的「AI 优化」→ jd-optimize）
watch(() => store.requestAiTab, (tab) => {
  if (!tab) return
  const groupFor: Partial<Record<FeatureKey, GroupKey>> = {
    optimize: 'improve', 'jd-optimize': 'improve',
    ats: 'check', score: 'check',
  }
  const g = groupFor[tab as FeatureKey]
  if (g) {
    activeGroup.value = g
    activeFeature.value = tab as FeatureKey
  }
  store.requestAiTab = ''
})

// ---- State ----
const showConfig = ref(false)
const isGenerating = ref(false)
const isPolishing = ref(false)
// 润色前的原文快照，供结果区做差异对比
const polishBefore = ref('')
const isAiScoring = ref(false)
const resultText = ref('')
const aiScoreResult = ref<{ score: number; feedback: string; suggestions?: string[]; strengths?: string[]; weaknesses?: string[] } | null>(null)
const abortController = ref<AbortController | null>(null)
const showKey = ref(false)
const errorState = ref<{ msg: string; cancelled?: boolean } | null>(null)
const retryFn = ref<(() => void) | null>(null)
const isBusy = computed(() =>
  isGenerating.value || isPolishing.value || isAiScoring.value ||
  isSummarizing.value || isAnalyzingJd.value || isOptimizing.value,
)

function stopAll() {
  abortController.value?.abort()
}

function handleErr(err: unknown) {
  if (err instanceof DOMException && err.name === 'AbortError') {
    errorState.value = { msg: '已取消生成', cancelled: true }
  } else {
    errorState.value = { msg: `错误：${err instanceof Error ? err.message : String(err)}` }
  }
}

function retry() {
  errorState.value = null
  retryFn.value?.()
}

// ---- AI Config（与 store 共享单例，Settings 修改后此处同步生效）----
const aiConfig = computed(() => store.aiConfig)
const hasAiConfig = computed(() => hasEffectiveKey(aiConfig.value))

const configForm = reactive<AiConfig>(
  aiConfig.value || getDefaultAiConfig('sensenova'),
)

// DeepSeek 模型下拉（flash / pro / 自定义）
const KNOWN_DEEPSEEK_MODELS = ['deepseek-v4-flash', 'deepseek-v4-pro']
const deepseekModelSelect = computed<string>({
  get() {
    return KNOWN_DEEPSEEK_MODELS.includes(configForm.model)
      ? configForm.model
      : '__custom__'
  },
  set(v: string) {
    if (v === '__custom__') {
      if (KNOWN_DEEPSEEK_MODELS.includes(configForm.model)) configForm.model = ''
    } else {
      configForm.model = v
    }
  },
})

function openConfig() {
  if (aiConfig.value) {
    Object.assign(configForm, aiConfig.value)
  }
  showConfig.value = true
}

function saveConfig() {
  store.saveAiConfig({ ...configForm })
  showConfig.value = false
}

// ---- Generate ----
const genForm = reactive({
  company: '',
  customPrompt: '',
})
const showGenMore = ref(false)
function clearGenBinding() {
  store.targetRole = ''
  store.jobDescription = ''
}
// 目标岗位 / JD 提升为全局 store 状态：与 DescWithToolbar 共享、持久化，免重复粘贴
const genJobTitle = computed<string>({
  get: () => store.targetRole,
  set: (v: string) => { store.targetRole = v },
})
const genJdText = computed<string>({
  get: () => store.jobDescription,
  set: (v: string) => { store.jobDescription = v },
})

async function handleGenerate() {
  if (!aiConfig.value) return
  retryFn.value = handleGenerate
  errorState.value = null
  isGenerating.value = true
  resultText.value = ''
  abortController.value = new AbortController()
  const signal = abortController.value.signal

  try {
    if (genJdText.value && genJobTitle.value) {
      // Generate from JD
      resultText.value = await aiGenerateFromJD(
        aiConfig.value,
        genJobTitle.value,
        genForm.company,
        genJdText.value,
        signal,
        (d) => { resultText.value += d },
      )
    } else {
      // General generation
      const prompt = genForm.customPrompt || `请为以下职位生成工作经历描述：${genJobTitle.value} ${genForm.company ? 'at ' + genForm.company : ''}`
      const context = store.modules.map(m => `${m.title}: ${m.items.map(i => Object.values(i).filter(v => typeof v === 'string').join(' ')).join('; ')}`).join('\n')
      resultText.value = await aiGenerateContent(
        aiConfig.value,
        prompt,
        context,
        signal,
        (d) => { resultText.value += d },
      )
    }
    errorState.value = null
  } catch (err: unknown) {
    handleErr(err)
  } finally {
    isGenerating.value = false
  }
}

// ---- Polish ----
const polishModuleId = ref('')
const polishItemId = ref('')
const polishInstruction = ref('')

const editableModules = computed(() =>
  store.modules.filter(m => m.visible && m.type !== 'personal'),
)

const polishItems = computed(() => {
  const mod = store.modules.find(m => m.id === polishModuleId.value)
  return mod?.items || []
})

function getItemPreview(item: Record<string, unknown>): string {
  const text = (item.description || item.content || item.name || item.title || '') as string
  return text.slice(0, 30) + (text.length > 30 ? '...' : '')
}

async function handlePolish() {
  if (!aiConfig.value || !polishItemId.value) return
  retryFn.value = handlePolish
  errorState.value = null
  isPolishing.value = true
  resultText.value = ''
  abortController.value = new AbortController()
  const signal = abortController.value.signal

  try {
    const mod = store.modules.find(m => m.id === polishModuleId.value)
    const item = mod?.items.find(i => i.id === polishItemId.value)
    if (!item) throw new Error('未找到选中的条目')

    const content = (item.description || item.content || '') as string
    if (!content) throw new Error('该条目没有可润色的内容')
    polishBefore.value = content

    resultText.value = await aiPolishContent(
      aiConfig.value,
      content,
      polishInstruction.value || undefined,
      signal,
      (d) => { resultText.value += d },
    )
    errorState.value = null
  } catch (err: unknown) {
    handleErr(err)
  } finally {
    isPolishing.value = false
  }
}

// ---- AI Score ----
// AI 评分（ATS 友好度近似检查）目标岗位接管全局 store
const aiScoreJob = computed<string>({ get: () => store.targetRole, set: (v: string) => { store.targetRole = v } })
const aiScoreColor = computed(() => {
  if (!aiScoreResult.value) return '#6b7280'
  const s = aiScoreResult.value.score
  if (s >= 80) return '#10b981'
  if (s >= 60) return '#3b82f6'
  if (s >= 40) return '#f59e0b'
  return '#ef4444'
})

async function handleAiScore() {
  if (!aiConfig.value) return
  retryFn.value = handleAiScore
  errorState.value = null
  isAiScoring.value = true
  aiScoreResult.value = null
  abortController.value = new AbortController()
  const signal = abortController.value.signal

  try {
    const resumeText = store.modules
      .filter(m => m.visible)
      .map(m => {
        const items = m.items.map(i =>
          Object.entries(i)
            .filter(([k, v]) => k !== 'id' && k !== 'personalFields' && typeof v === 'string')
            .map(([, v]) => v)
            .join(' '),
        ).join('\n')
        return `【${m.title}】\n${items}`
      })
      .join('\n\n')

    aiScoreResult.value = await aiScoreResume(
      aiConfig.value,
      resumeText,
      aiScoreJob.value || undefined,
      signal,
    )
    errorState.value = null
  } catch (err: unknown) {
    handleErr(err)
  } finally {
    isAiScoring.value = false
  }
}

// ---- Summary (摘要 / 个人亮点) ----
const summaryJob = computed<string>({ get: () => store.targetRole, set: (v: string) => { store.targetRole = v } })
const isSummarizing = ref(false)
const summaryResult = ref<{ summary: string; highlight: string } | null>(null)

async function handleSummary() {
  if (!aiConfig.value) return
  retryFn.value = handleSummary
  errorState.value = null
  isSummarizing.value = true
  summaryResult.value = null
  abortController.value = new AbortController()
  const signal = abortController.value.signal
  try {
    summaryResult.value = await aiSummarizeResume(
      aiConfig.value,
      buildResumeText(store.modules, false),
      summaryJob.value || undefined,
      signal,
    )
    errorState.value = null
  } catch (err: unknown) {
    handleErr(err)
  } finally {
    isSummarizing.value = false
  }
}

function applySummary() {
  if (!summaryResult.value?.summary) return
  const personal = store.modules.find(m => m.type === 'personal')
  const item = personal?.items[0]
  if (personal && item) {
    store.updateItem(personal.id, item.id, 'summary', summaryResult.value.summary)
    showToast({ type: 'success', title: '已应用', description: '个人简介已更新' })
  }
}

function copyText(t: string) {
  if (t) navigator.clipboard.writeText(t)
}

// ---- JD Match (JD 匹配度分析) ----
// 目标岗位 / JD 接管全局 store，与 DescWithToolbar 等共享、持久化
const jdJob = computed<string>({ get: () => store.targetRole, set: (v: string) => { store.targetRole = v } })
const jdText = computed<string>({ get: () => store.jobDescription, set: (v: string) => { store.jobDescription = v } })
const isAnalyzingJd = ref(false)
const jdResult = computed(() => store.jdMatch)

const jdScoreColor = computed(() => {
  if (!jdResult.value) return '#6b7280'
  const s = jdResult.value.score
  if (s >= 80) return '#10b981'
  if (s >= 60) return '#3b82f6'
  if (s >= 40) return '#f59e0b'
  return '#ef4444'
})

async function handleJdMatch() {
  if (!aiConfig.value) return
  if (!jdText.value.trim()) {
    showToast({ type: 'warning', title: '请先粘贴职位描述' })
    return
  }
  retryFn.value = handleJdMatch
  errorState.value = null
  isAnalyzingJd.value = true
  abortController.value = new AbortController()
  const signal = abortController.value.signal
  try {
    const result = await aiAnalyzeJDMatch(
      aiConfig.value,
      buildResumeText(store.modules, false),
      jdText.value,
      jdJob.value || undefined,
      signal,
    )
    // 匹配结果按版本保存，切换版本时自动带出对应结果
    store.setJdMatch({ ...result, analyzedAt: new Date().toISOString() })
    errorState.value = null
  } catch (err: unknown) {
    handleErr(err)
  } finally {
    isAnalyzingJd.value = false
  }
}

// ---- Optimize (一键优化整份简历) ----
// 目标岗位接管全局 store
const optJob = computed<string>({ get: () => store.targetRole, set: (v: string) => { store.targetRole = v } })
const isOptimizing = ref(false)
const optimizeResult = ref<{ modules: { id: string; items: string[] }[]; actionPlan: string[] } | null>(null)

async function handleOptimize() {
  if (!aiConfig.value) return
  retryFn.value = handleOptimize
  errorState.value = null
  isOptimizing.value = true
  optimizeResult.value = null
  abortController.value = new AbortController()
  const signal = abortController.value.signal
  try {
    const optimizable = store.modules.filter(m => m.visible && m.type !== 'personal')
    optimizeResult.value = await aiOptimizeResume(
      aiConfig.value,
      buildResumeText(optimizable, true),
      optJob.value || undefined,
      signal,
    )
    errorState.value = null
  } catch (err: unknown) {
    handleErr(err)
  } finally {
    isOptimizing.value = false
  }
}

function itemTextField(type: string): string {
  if (type === 'experience' || type === 'project' || type === 'education') return 'description'
  return 'content'
}

/** 取模块某条目的当前文本内容（用于 AI 改写前后的差异对比） */
function currentItemText(modId: string, idx: number): string {
  const mod = store.modules.find((m) => m.id === modId)
  const item = mod?.items[idx] as Record<string, unknown> | undefined
  if (!item) return ''
  const field = itemTextField(mod?.type || '')
  const v = item[field]
  return typeof v === 'string' ? v : ''
}

function moduleTitle(id: string): string {
  return store.modules.find((m) => m.id === id)?.title || id
}

function applyOptimize() {
  if (!optimizeResult.value) return
  let applied = 0
  for (const rm of optimizeResult.value.modules) {
    const mod = store.modules.find(m => m.id === rm.id)
    if (!mod) continue
    const field = itemTextField(mod.type)
    rm.items.forEach((text, idx) => {
      const item = mod.items[idx]
      if (item && text.trim()) {
        store.updateItem(mod.id, item.id, field, text.trim())
        applied++
      }
    })
  }
  if (applied) {
    showToast({ type: 'success', title: '已应用优化', description: `更新了 ${applied} 条内容` })
  }
}

// ---- JD Optimize (resume-jd-optimizer-cn workflow) ----
const jdoJob = computed<string>({ get: () => store.targetRole, set: (v: string) => { store.targetRole = v } })
const jdoJdText = computed<string>({ get: () => store.jobDescription, set: (v: string) => { store.jobDescription = v } })
const jdoExtra = ref('')
const isJdoRunning = ref(false)
const jdoStage = ref<'' | 'parse' | 'map' | 'ask' | 'rewrite'>('')
const jdoParse = ref<JdParseResult | null>(null)
const jdoMappings = ref<EvidenceMapping[]>([])
const jdoQuestions = ref<string[]>([])
const jdoResult = ref<JdOptimizeResult | null>(null)

type JdoStageKey = 'parse' | 'map' | 'ask' | 'rewrite'
function isStageDone(stage: JdoStageKey): boolean {
  const order: JdoStageKey[] = ['parse', 'map', 'ask', 'rewrite']
  const cur = jdoStage.value === '' ? -1 : order.indexOf(jdoStage.value)
  return cur > order.indexOf(stage)
}

async function handleJdOptimize() {
  if (!aiConfig.value || !jdoJdText.value.trim()) return
  retryFn.value = handleJdOptimize
  errorState.value = null
  isJdoRunning.value = true
  abortController.value = new AbortController()
  const signal = abortController.value.signal

  const resumeText = buildModuleTextWithIds(store.modules)
  const targetJob = jdoJob.value || undefined

  try {
    // Stage 1: parse JD (always)
    if (!jdoParse.value) {
      jdoStage.value = 'parse'
      jdoParse.value = await parseJd(aiConfig.value, jdoJdText.value, targetJob, signal)
    }
    // Stage 2: evidence mapping
    if (jdoParse.value && jdoMappings.value.length === 0) {
      jdoStage.value = 'map'
      jdoMappings.value = await mapEvidence(aiConfig.value, jdoParse.value, resumeText, signal)
    }
    // Stage 3: follow-up questions
    if (jdoParse.value && jdoMappings.value.length && jdoQuestions.value.length === 0) {
      jdoStage.value = 'ask'
      jdoQuestions.value = await askFollowups(aiConfig.value, jdoParse.value, jdoMappings.value, signal)
    }
    // Stage 4: rewrite
    if (jdoParse.value && jdoMappings.value.length && !jdoResult.value) {
      jdoStage.value = 'rewrite'
      jdoResult.value = await rewriteResume(
        aiConfig.value, jdoParse.value, resumeText, jdoExtra.value.trim(), signal,
      )
    }
    jdoStage.value = ''
    errorState.value = null
  } catch (err: unknown) {
    handleErr(err)
  } finally {
    isJdoRunning.value = false
  }
}

function applyJdOptimize() {
  if (!jdoResult.value) return
  let applied = 0
  for (const rm of jdoResult.value.modules) {
    const mod = store.modules.find(m => m.id === rm.id)
    if (!mod) continue
    const field = itemTextField(mod.type)
    rm.items.forEach((text, idx) => {
      const item = mod.items[idx]
      if (item && text.trim()) {
        store.updateItem(mod.id, item.id, field, text.trim())
        applied++
      }
    })
  }
  if (applied) {
    showToast({ type: 'success', title: '已回填', description: `更新了 ${applied} 条内容到自由编排模块` })
  }
}

function addSuggestedModule(s: { title: string; type: string; content: string }) {
  const type = (['skill', 'strength', 'custom'].includes(s.type) ? s.type : 'custom') as 'skill' | 'strength' | 'custom'
  const id = store.addModule(type, s.title)
  if (id) {
    // 用 content 作为模块首条内容提示
    const mod = store.modules.find(m => m.id === id)
    if (mod && mod.items[0]) {
      store.updateItem(id, mod.items[0].id, 'content', s.content)
    }
    showToast({ type: 'success', title: '已新增模块', description: s.title })
  }
}

// ---- Result Actions ----
function applyResult() {
  if (!resultText.value) return

  // Apply to the selected module/item
  if (polishItemId.value && polishModuleId.value) {
    const mod = store.modules.find(m => m.id === polishModuleId.value)
    const item = mod?.items.find(i => i.id === polishItemId.value)
    if (item) {
      if (item.description !== undefined) {
        store.updateItem(polishModuleId.value, polishItemId.value, 'description', resultText.value)
      } else if (item.content !== undefined) {
        store.updateItem(polishModuleId.value, polishItemId.value, 'content', resultText.value)
      }
    }
  }
}

function copyResult() {
  if (resultText.value) {
    navigator.clipboard.writeText(resultText.value)
  }
}

function renderResult(text: string): string {
  const html = text
    .replace(/\n/g, '<br/>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
  // AI 返回内容不可信，写入 DOM 前统一清洗
  return sanitizeRichHtml(html)
}
</script>
