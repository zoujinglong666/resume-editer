<template>
  <div class="start-mask no-print" @click.self="emit('skip')">
    <div class="start-card" role="dialog" aria-modal="true" aria-label="选择开始方式">
      <div class="start-head">
        <div class="start-title">选择你的开始方式</div>
        <div class="start-sub">首次进入只出现一次；之后可在「设置 → 数据与引导 → 切换开始方式」中重新选择</div>
      </div>

      <div class="start-options">
        <button class="start-option" @click="emit('choose', 'sample')">
          <span class="start-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>
          </span>
          <span class="start-name">使用示例简历</span>
          <span class="start-desc">加载一份完整示例，边看效果边改成自己的</span>
        </button>

        <button class="start-option" @click="emit('choose', 'blank')">
          <span class="start-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
          </span>
          <span class="start-name">从空白开始</span>
          <span class="start-desc">只保留结构，逐项填写你的真实经历</span>
        </button>

        <button class="start-option" @click="emit('choose', 'template')">
          <span class="start-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="21" x2="9" y2="9"/></svg>
          </span>
          <span class="start-name">从模板开始</span>
          <span class="start-desc">打开模板库，挑选合适的版式与内容</span>
        </button>
      </div>

      <button class="start-skip" @click="emit('skip')">稍后再说，直接进入</button>
    </div>
  </div>
</template>

<script setup lang="ts">
const emit = defineEmits<{
  (e: 'choose', mode: 'sample' | 'blank' | 'template'): void
  (e: 'skip'): void
}>()
</script>

<style scoped>
.start-mask {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(2px);
  padding: 24px;
}

.start-card {
  width: min(880px, 100%);
  background: var(--surface, #fff);
  border-radius: 14px;
  box-shadow: 0 18px 50px rgba(15, 23, 42, 0.22);
  padding: 26px 26px 18px;
}

.start-head {
  text-align: center;
  margin-bottom: 20px;
}

.start-title {
  font-size: 19px;
  font-weight: 700;
  color: var(--text-primary, #1f2329);
}

.start-sub {
  margin-top: 6px;
  font-size: 13px;
  color: var(--text-muted, #94a3b8);
}

.start-options {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

.start-option {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 18px 16px;
  border: 1px solid var(--border-color, #e5e7eb);
  border-radius: 10px;
  background: var(--surface, #fff);
  cursor: pointer;
  text-align: left;
  transition: all 0.16s ease;
}

.start-option:hover {
  border-color: var(--primary-color, #129c84);
  background: rgba(15, 126, 108, 0.05);
  transform: translateY(-1px);
}

.start-icon {
  color: var(--primary-color, #129c84);
}

.start-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary, #1f2329);
}

.start-desc {
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-muted, #94a3b8);
}

.start-skip {
  display: block;
  margin: 16px auto 0;
  padding: 6px 10px;
  border: none;
  background: transparent;
  color: var(--text-muted, #94a3b8);
  font-size: 13px;
  cursor: pointer;
}

.start-skip:hover {
  color: var(--text-secondary, #475569);
}

@media (max-width: 720px) {
  .start-options {
    grid-template-columns: 1fr;
  }
}
</style>
