/**
 * 文本差异计算工具（代码 diff 风格）
 *
 * 思路：
 *   1) 行级 LCS 求编辑脚本，区分 equal / del / add；
 *   2) 连续的 del+add 若数量相等，按位置配对为「修改(mod)」行，
 *      并对每行做单词级（中文按字）内联 diff，精确定位改动点；
 *   3) 数量不等的 del / add 块保持为纯删除 / 纯新增。
 *
 * 输出供 DiffView.vue 渲染：equal 留白、del 红 `-`、add 绿 `+`、mod 黄 `~`（内联高亮）。
 */

export type DiffType = 'equal' | 'del' | 'add' | 'mod'

/** 单词级内联 diff 的一个 token */
export interface DiffToken {
  type: 'equal' | 'del' | 'add'
  text: string
}

export interface DiffSegment {
  type: DiffType
  /** equal / del / add 的文本 */
  text?: string
  /** mod 行的原始文本 */
  oldText?: string
  /** mod 行的新文本 */
  newText?: string
  /** mod 行的单词级内联 diff */
  tokens?: DiffToken[]
}

export interface DiffStats {
  del: number
  add: number
  mod: number
}

/** 通用 LCS 编辑脚本：返回 equal / del / add 序列 */
function lcsOps<T>(a: T[], b: T[], eq: (x: T, y: T) => boolean): ('equal' | 'del' | 'add')[] {
  const n = a.length
  const m = b.length
  // dp[i][j] = 从 a[i..] 与 b[j..] 的最长公共子序列长度
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = eq(a[i], b[j]) ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const ops: ('equal' | 'del' | 'add')[] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (eq(a[i], b[j])) {
      ops.push('equal')
      i++
      j++
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push('del')
      i++
    } else {
      ops.push('add')
      j++
    }
  }
  while (i < n) {
    ops.push('del')
    i++
  }
  while (j < m) {
    ops.push('add')
    j++
  }
  return ops
}

/** 兼顾中英文的分词：CJK 单字成词、ASCII 词串成词、空白与标点各成词 */
function tokenize(s: string): string[] {
  const tokens: string[] = []
  let buf = ''
  let bufType: 'cjk' | 'word' | 'space' | 'punct' | '' = ''
  const push = () => {
    if (buf) {
      tokens.push(buf)
      buf = ''
      bufType = ''
    }
  }
  for (const ch of s) {
    const code = ch.codePointAt(0) as number
    let t: 'cjk' | 'word' | 'space' | 'punct'
    if ((code >= 0x3400 && code <= 0x9fff) || (code >= 0x3000 && code <= 0x303f) || (code >= 0xff00 && code <= 0xffef)) {
      t = 'cjk'
    } else if (
      (code >= 48 && code <= 57) ||
      (code >= 65 && code <= 90) ||
      (code >= 97 && code <= 122) ||
      code === 95
    ) {
      t = 'word'
    } else if (code <= 32 || code === 0x3000) {
      t = 'space'
    } else {
      t = 'punct'
    }
    if (t !== bufType) {
      push()
      bufType = t
    }
    buf += ch
  }
  push()
  return tokens
}

/** 单词级内联 diff（用于 mod 行内部高亮） */
function wordDiff(oldS: string, newS: string): DiffToken[] {
  const a = tokenize(oldS)
  const b = tokenize(newS)
  const ops = lcsOps(a, b, (x, y) => x === y)
  const tokens: DiffToken[] = []
  let i = 0
  let j = 0
  for (const op of ops) {
    if (op === 'equal') tokens.push({ type: 'equal', text: a[i++] })
    else if (op === 'del') tokens.push({ type: 'del', text: a[i++] })
    else tokens.push({ type: 'add', text: b[j++] })
  }
  return tokens
}

/**
 * 计算两段文本的差异。
 * @param oldText 修改前文本
 * @param newText 修改后文本
 */
export function computeDiff(oldText: string, newText: string): DiffSegment[] {
  const a = oldText.split('\n')
  const b = newText.split('\n')
  const ops = lcsOps(a, b, (x, y) => x === y)
  const segments: DiffSegment[] = []
  let i = 0
  let j = 0
  let k = 0
  while (k < ops.length) {
    const op = ops[k]
    if (op === 'equal') {
      segments.push({ type: 'equal', text: a[i++] })
      k++
      continue
    }
    // 收集一段仅含 del / add 的连续区间
    const delLines: string[] = []
    const addLines: string[] = []
    while (k < ops.length && ops[k] !== 'equal') {
      if (ops[k] === 'del') delLines.push(a[i++])
      else addLines.push(b[j++])
      k++
    }
    if (delLines.length === addLines.length) {
      // 数量相等 → 逐行配对；但仅当两侧都非空才视为「修改」，
      // 否则（一侧为空）应归为纯删除 / 纯新增
      for (let t = 0; t < delLines.length; t++) {
        const d = delLines[t]
        const ad = addLines[t]
        if (d && ad) {
          segments.push({
            type: 'mod',
            oldText: d,
            newText: ad,
            tokens: wordDiff(d, ad),
          })
        } else if (ad) {
          segments.push({ type: 'add', text: ad })
        } else {
          segments.push({ type: 'del', text: d })
        }
      }
    } else {
      for (const d of delLines) segments.push({ type: 'del', text: d })
      for (const ad of addLines) segments.push({ type: 'add', text: ad })
    }
  }
  return segments
}

/** 统计删除 / 新增 / 修改行数，用于概览 */
export function diffStats(segs: DiffSegment[]): DiffStats {
  const stats: DiffStats = { del: 0, add: 0, mod: 0 }
  for (const s of segs) {
    if (s.type === 'del') stats.del++
    else if (s.type === 'add') stats.add++
    else if (s.type === 'mod') stats.mod++
  }
  return stats
}
