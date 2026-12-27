import { describe, it, expect } from 'vitest'
import { computeDiff, diffStats } from './diff'

describe('computeDiff', () => {
  it('完全相同 → 全 equal', () => {
    const segs = computeDiff('负责后端开发', '负责后端开发')
    expect(segs.every((s) => s.type === 'equal')).toBe(true)
    expect(diffStats(segs)).toEqual({ del: 0, add: 0, mod: 0 })
  })

  it('纯新增 → 全 add', () => {
    const segs = computeDiff('', '新增的一行')
    expect(segs).toHaveLength(1)
    expect(segs[0].type).toBe('add')
  })

  it('纯删除 → 全 del', () => {
    const segs = computeDiff('被删的一行', '')
    expect(segs).toHaveLength(1)
    expect(segs[0].type).toBe('del')
  })

  it('单行修改 → mod 且内联 diff 命中改动词', () => {
    const segs = computeDiff('负责后端开发', '负责前端开发')
    expect(segs).toHaveLength(1)
    expect(segs[0].type).toBe('mod')
    const tokens = segs[0].tokens!
    const del = tokens.filter((t) => t.type === 'del').map((t) => t.text).join('')
    const add = tokens.filter((t) => t.type === 'add').map((t) => t.text).join('')
    expect(del).toContain('后')
    expect(add).toContain('前')
  })

  it('多行：一段保留 + 一段修改', () => {
    const before = '负责后端开发\n优化数据库性能'
    const after = '负责后端开发\n优化数据库与缓存性能'
    const segs = computeDiff(before, after)
    const stats = diffStats(segs)
    expect(stats.mod).toBe(1)
    expect(stats.del).toBe(0)
    expect(stats.add).toBe(0)
  })
})
