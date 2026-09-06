import { describe, it, expect } from 'vitest'
import { sanitizeRichHtml, sanitizeRichTextFields, isThreatHtml } from './sanitizeHtml'

describe('sanitizeRichHtml — 恶意 HTML 必须被拦截', () => {
  it('移除 script 标签及其内容（不残留文本）', () => {
    const out = sanitizeRichHtml('<script>alert(1)</script>负责重构')
    expect(out).not.toContain('<script')
    expect(out).not.toContain('alert')
    expect(out).toContain('负责重构')
  })

  it('移除大小写混淆的 script 标签', () => {
    const out = sanitizeRichHtml('<ScRiPt>alert(1)</sCrIpT>ok')
    expect(out.toLowerCase()).not.toContain('script')
    expect(out).toContain('ok')
  })

  it('移除 img + onerror 事件处理器', () => {
    const out = sanitizeRichHtml('<img src=x onerror=alert(1)>文本')
    expect(out).not.toContain('onerror')
    expect(out).not.toContain('<img')
    expect(out).toContain('文本')
  })

  it('移除 svg onload 整棵子树', () => {
    const out = sanitizeRichHtml('<svg onload="alert(1)"><circle/></svg>尾部')
    expect(out).not.toContain('onload')
    expect(out.toLowerCase()).not.toContain('svg')
    expect(out).toContain('尾部')
  })

  it('移除 iframe / object / embed', () => {
    expect(sanitizeRichHtml('<iframe src="//evil.com"></iframe>a')).not.toContain('iframe')
    expect(sanitizeRichHtml('<object data="x"></object>a')).not.toContain('object')
    expect(sanitizeRichHtml('<embed src="x">a')).not.toContain('embed')
  })

  it('移除 style 标签及其内容', () => {
    const out = sanitizeRichHtml('<style>body{display:none}</style>你好')
    expect(out.toLowerCase()).not.toContain('style')
    expect(out).not.toContain('display')
    expect(out).toContain('你好')
  })

  it('拦截 javascript: 协议的 href', () => {
    const out = sanitizeRichHtml('<a href="javascript:alert(1)">点我</a>')
    expect(out).not.toContain('javascript')
    expect(out).toContain('点我')
  })

  it('拦截含控制字符混淆的 javascript: 协议', () => {
    const out = sanitizeRichHtml('<a href="java\nscript:alert(1)">点我</a>')
    expect(out).not.toContain('javascript')
    expect(out).not.toContain('alert')
  })

  it('拦截 data:base64 链接', () => {
    const out = sanitizeRichHtml('<a href="data:text/html;base64,PHNjcmlwdD4=">x</a>')
    expect(out).not.toContain('base64')
  })

  it('移除任意元素上的事件处理器与 style 属性', () => {
    const out = sanitizeRichHtml('<div onclick="steal()" style="color:red" onmouseover="x()">内容</div>')
    expect(out).not.toContain('onclick')
    expect(out).not.toContain('onmouseover')
    expect(out).not.toContain('style')
    expect(out).toContain('内容')
  })
})

describe('sanitizeRichHtml — 正常富文本必须保留', () => {
  it('保留加粗/斜体等行内语义标签', () => {
    expect(sanitizeRichHtml('<strong>加粗</strong>')).toBe('<strong>加粗</strong>')
    expect(sanitizeRichHtml('<em>强调</em>')).toBe('<em>强调</em>')
    expect(sanitizeRichHtml('<u>下划线</u>')).toBe('<u>下划线</u>')
  })

  it('保留列表结构', () => {
    const out = sanitizeRichHtml('<ul><li>甲</li><li>乙</li></ul>')
    expect(out).toContain('<ul>')
    expect(out).toContain('<li>甲</li>')
    expect(out).toContain('<li>乙</li>')
  })

  it('保留段落与换行', () => {
    expect(sanitizeRichHtml('<p>第一段</p><p>第二段</p>')).toContain('<p>第一段</p>')
    expect(sanitizeRichHtml('第一行<br/>第二行')).toContain('<br>')
  })

  it('保留安全的外链并补上 rel=noopener', () => {
    const out = sanitizeRichHtml('<a href="https://example.com">作品集</a>')
    expect(out).toContain('href="https://example.com"')
    expect(out).toContain('noopener')
    expect(out).toContain('作品集')
  })

  it('保留 mailto / tel 链接', () => {
    expect(sanitizeRichHtml('<a href="mailto:a@b.com">邮件</a>')).toContain('mailto:a@b.com')
    expect(sanitizeRichHtml('<a href="tel:13800138000">电话</a>').toLowerCase()).toContain('tel:13800138000')
  })
})

describe('sanitizeRichHtml — 不得破坏普通文本', () => {
  it('纯文本原样返回', () => {
    expect(sanitizeRichHtml('负责订单系统重构')).toBe('负责订单系统重构')
  })

  it('小于号不构成标签时，文本内容应完整保留', () => {
    // 含 '<' 会走 DOM 解析，序列化时裸 '<' 被转义为 &lt;，但渲染结果与原文一致
    const out = sanitizeRichHtml('QPS 从 100 < 2000')
    const probe = document.createElement('div')
    probe.innerHTML = out
    expect(probe.textContent).toBe('QPS 从 100 < 2000')
  })

  it('空值与非法输入返回空串', () => {
    expect(sanitizeRichHtml('')).toBe('')
    expect(sanitizeRichHtml(null)).toBe('')
    expect(sanitizeRichHtml(undefined)).toBe('')
  })
})

describe('isThreatHtml — 威胁判定', () => {
  it('识别脚本与事件处理器', () => {
    expect(isThreatHtml('<script>x</script>')).toBe(true)
    expect(isThreatHtml('<div onclick="x">')).toBe(true)
    expect(isThreatHtml('<a href="javascript:x">')).toBe(true)
  })

  it('不把合法技术关键词误判为威胁（避免洗坏内容）', () => {
    expect(isThreatHtml('C++ <template>')).toBe(false)
    expect(isThreatHtml('熟悉 STL <map>')).toBe(false)
    expect(isThreatHtml('熟悉 STL <map> 与 <set>')).toBe(false)
  })
})

describe('sanitizeRichTextFields — JSON 导入 / 持久化恢复', () => {
  it('清洗导入数据里富文本字段的脚本', () => {
    const data: any[] = [
      {
        id: 'm1',
        type: 'experience',
        items: [{ id: 'i1', title: 'A 公司', description: '<script>alert(1)</script>负责交易系统' }],
      },
    ]
    sanitizeRichTextFields(data)
    expect(data[0].items[0].description).not.toContain('<script')
    expect(data[0].items[0].description).toContain('负责交易系统')
    // 非富文本字段不受影响
    expect(data[0].items[0].title).toBe('A 公司')
  })

  it('导入时不破坏技能关键词这类合法纯文本', () => {
    const data: any[] = [
      { id: 'm1', type: 'skill', items: [{ id: 'i1', name: '语言', content: 'C++ <template>、STL' }] },
    ]
    sanitizeRichTextFields(data)
    expect(data[0].items[0].content).toBe('C++ <template>、STL')
  })

  it('递归清洗嵌套节点中的 html 字段', () => {
    const tree: any = {
      elements: [{ type: 'rich-text', html: '<img src=x onerror=alert(1)>' }],
    }
    sanitizeRichTextFields(tree)
    expect(tree.elements[0].html).not.toContain('onerror')
    expect(tree.elements[0].html).not.toContain('<img')
  })

  it('对无威胁内容保持零改动', () => {
    const data: any[] = [
      { id: 'm1', type: 'strength', items: [{ id: 'i1', title: '工程能力', content: '<strong>落地</strong>多个项目' }] },
    ]
    sanitizeRichTextFields(data)
    expect(data[0].items[0].content).toBe('<strong>落地</strong>多个项目')
  })
})
