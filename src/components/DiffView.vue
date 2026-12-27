<template>
  <div class="diff-view">
    <div v-if="showStats && stats.del + stats.add + stats.mod > 0" class="diff-stats">
      <span class="diff-stat diff-stat-del">− {{ stats.del }} 删除</span>
      <span class="diff-stat diff-stat-add">+ {{ stats.add }} 新增</span>
      <span class="diff-stat diff-stat-mod">~ {{ stats.mod }} 修改</span>
    </div>
    <div class="diff-body">
      <div
        v-for="(seg, idx) in segments"
        :key="idx"
        class="diff-row"
        :class="`diff-${seg.type}`"
      >
        <span class="diff-gutter">{{ gutter(seg.type) }}</span>
        <span class="diff-text">
          <template v-if="seg.type === 'mod' && seg.tokens">
            <span
              v-for="(tk, ti) in seg.tokens"
              :key="ti"
              :class="{
                'diff-inline-del': tk.type === 'del',
                'diff-inline-add': tk.type === 'add',
              }"
              >{{ tk.text }}</span
            >
          </template>
          <template v-else>{{ seg.text }}</template>
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { computeDiff, diffStats, type DiffSegment, type DiffType } from '../utils/diff'

const props = withDefaults(
  defineProps<{
    oldText: string
    newText: string
    showStats?: boolean
  }>(),
  { showStats: true },
)

const segments = computed<DiffSegment[]>(() => computeDiff(props.oldText, props.newText))
const stats = computed(() => diffStats(segments.value))

function gutter(type: DiffType): string {
  switch (type) {
    case 'del':
      return '−'
    case 'add':
      return '+'
    case 'mod':
      return '~'
    default:
      return ' '
  }
}
</script>

<style scoped>
.diff-view {
  border: 1px solid var(--border, #e2e8f0);
  border-radius: 10px;
  overflow: hidden;
  background: var(--panel, #fff);
  font-size: 13px;
  line-height: 1.5;
  margin: 8px 0;
}

.diff-stats {
  display: flex;
  gap: 8px;
  padding: 6px 10px;
  border-bottom: 1px solid var(--border, #e2e8f0);
  background: rgba(15, 23, 42, 0.03);
  flex-wrap: wrap;
}

.diff-stat {
  font-size: 12px;
  font-weight: 600;
  padding: 1px 8px;
  border-radius: 999px;
}
.diff-stat-del {
  color: #c0392b;
  background: rgba(192, 57, 43, 0.1);
}
.diff-stat-add {
  color: #1a7f4b;
  background: rgba(26, 127, 75, 0.1);
}
.diff-stat-mod {
  color: #9a6a00;
  background: rgba(154, 106, 0, 0.12);
}

.diff-body {
  padding: 4px 0;
  max-height: 360px;
  overflow: auto;
}

.diff-row {
  display: flex;
  gap: 8px;
  padding: 1px 10px;
  white-space: pre-wrap;
  word-break: break-word;
  min-height: 1.5em;
}

.diff-gutter {
  flex: 0 0 14px;
  text-align: center;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-weight: 700;
  user-select: none;
  opacity: 0.85;
}

.diff-text {
  flex: 1 1 auto;
}

/* 删除：红底红字 */
.diff-del {
  background: rgba(192, 57, 43, 0.08);
}
.diff-del .diff-gutter,
.diff-del .diff-text {
  color: #c0392b;
}

/* 新增：绿底绿字 */
.diff-add {
  background: rgba(26, 127, 75, 0.08);
}
.diff-add .diff-gutter,
.diff-add .diff-text {
  color: #1a7f4b;
}

/* 修改：黄底 + 内联高亮 */
.diff-mod {
  background: rgba(154, 106, 0, 0.07);
}
.diff-mod .diff-gutter {
  color: #9a6a00;
}
.diff-mod .diff-text {
  color: #475066;
}
.diff-inline-del {
  color: #c0392b;
  text-decoration: line-through;
  text-decoration-color: rgba(192, 57, 43, 0.6);
}
.diff-inline-add {
  color: #1a7f4b;
  background: rgba(26, 127, 75, 0.14);
  border-radius: 3px;
  padding: 0 1px;
}

/* 未改动：灰字 */
.diff-equal .diff-gutter {
  color: #94a3b8;
}
.diff-equal .diff-text {
  color: #64748b;
}

@media (prefers-color-scheme: dark) {
  .diff-view {
    background: #0f172a;
    border-color: #1e293b;
  }
  .diff-stats {
    background: rgba(148, 163, 184, 0.06);
    border-color: #1e293b;
  }
  .diff-equal .diff-text {
    color: #94a3b8;
  }
  .diff-mod .diff-text {
    color: #cbd5e1;
  }
}
</style>
