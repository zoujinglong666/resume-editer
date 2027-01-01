/**
 * Multi-format Export Utility
 * 支持 Markdown / HTML / DOCX 格式导出
 */
import type { ResumeModule, AvatarConfig, ResumeConfig } from '../types'
import { buildMarkdown, buildStandaloneHtml } from './exportResume'

// ===== Markdown Export =====

export function exportToMarkdown(modules: ResumeModule[], _avatar?: AvatarConfig): string {
  return buildMarkdown(modules)
}

// ===== HTML Export =====

export function exportToHtml(modules: ResumeModule[], config?: ResumeConfig, avatar?: AvatarConfig): string {
  const cfg = {
    fontFamily: config?.fontFamily || 'system-ui, -apple-system, sans-serif',
    fontSize: config?.fontSize || 14,
    lineHeight: config?.lineHeight || 1.6,
    pageMargin: config?.pageMargin ?? 12,
    marginTop: config?.marginTop,
    marginRight: config?.marginRight,
    marginBottom: config?.marginBottom,
    marginLeft: config?.marginLeft,
    primaryColor: config?.primaryColor || '#2D5F7C',
    titleStyle: config?.titleStyle || 'underline',
  }
  return buildStandaloneHtml(modules, avatar || { url: '', shape: 'circle' }, cfg)
}

// ===== DOCX Export =====

interface InlineStyle {
  bold?: boolean
  italics?: boolean
  color?: string
  size?: number
}

interface InlineRun extends InlineStyle {
  text: string
}

interface RichBlock {
  kind: 'paragraph' | 'bullet' | 'ordered'
  runs: InlineRun[]
  text: string
  index?: number
  className?: string
}

function normalizeInlineRuns(runs: InlineRun[]): InlineRun[] {
  const merged: InlineRun[] = []
  for (const run of runs) {
    if (!run.text) continue
    const normalized = run.text.replace(/\s+/g, ' ')
    if (!normalized) continue
    const last = merged[merged.length - 1]
    if (last && last.bold === run.bold && last.italics === run.italics && last.color === run.color && last.size === run.size) {
      last.text += normalized
    } else {
      merged.push({ ...run, text: normalized })
    }
  }
  while (merged.length && !merged[0].text.trim()) merged.shift()
  while (merged.length && !merged[merged.length - 1].text.trim()) merged.pop()
  if (merged.length) merged[0].text = merged[0].text.replace(/^\s+/, '')
  if (merged.length) merged[merged.length - 1].text = merged[merged.length - 1].text.replace(/\s+$/, '')
  return merged.filter(run => run.text)
}

function inlineRuns(node: Node, style: InlineStyle): InlineRun[] {
  if (node.nodeType === 3) {
    const text = node.textContent || ''
    return text ? [{ text, ...style }] : []
  }
  if (node.nodeType !== 1) return []
  const el = node as Element
  const tag = el.tagName.toLowerCase()
  if (tag === 'br') return [{ text: ' ', ...style }]
  const next: InlineStyle = { ...style }
  if (tag === 'strong' || tag === 'b') next.bold = true
  if (tag === 'em' || tag === 'i') next.italics = true
  const runs: InlineRun[] = []
  Array.from(el.childNodes).forEach(child => {
    runs.push(...inlineRuns(child, next))
  })
  return runs
}

function parseRichBlocks(html: string): RichBlock[] {
  if (!html) return []
  const plain = html.replace(/<[^>]+>/g, '').trim()
  if (!/<[a-z][\s\S]*>/i.test(html)) {
    return plain ? [{ kind: 'paragraph', runs: [{ text: plain }], text: plain }] : []
  }
  const doc = new DOMParser().parseFromString(`<div id="__resume_export_root">${html}</div>`, 'text/html')
  const root = doc.getElementById('__resume_export_root')
  if (!root) return plain ? [{ kind: 'paragraph', runs: [{ text: plain }], text: plain }] : []

  const blocks: RichBlock[] = []

  const visitContainer = (parent: Element) => {
    let inlineNodes: Node[] = []
    const flushInline = () => {
      if (!inlineNodes.length) return
      const runs: InlineRun[] = []
      inlineNodes.forEach(n => runs.push(...inlineRuns(n, {})))
      const normalized = normalizeInlineRuns(runs)
      inlineNodes = []
      if (normalized.length) {
        blocks.push({
          kind: 'paragraph',
          runs: normalized,
          text: normalized.map(r => r.text).join(''),
        })
      }
    }

    Array.from(parent.childNodes).forEach(child => {
      if (child.nodeType === 1) {
        const el = child as Element
        const tag = el.tagName.toLowerCase()
        if (tag === 'ul' || tag === 'ol') {
          flushInline()
          const isOrdered = tag === 'ol'
          const lis = Array.from(el.children).filter(c => c.tagName.toLowerCase() === 'li')
          lis.forEach((li, idx) => {
            const runs = normalizeInlineRuns(inlineRuns(li, { size: 22 }))
            if (!runs.length) return
            blocks.push({
              kind: isOrdered ? 'ordered' : 'bullet',
              runs,
              text: runs.map(r => r.text).join(''),
              index: isOrdered ? idx + 1 : undefined,
            })
          })
        } else if (['p', 'div', 'section', 'h1', 'h2', 'h3', 'h4', 'blockquote'].includes(tag)) {
          flushInline()
          const className = typeof el.className === 'string' ? el.className : ''
          const hasBlockChild = Array.from(el.children).some(c =>
            ['p', 'div', 'ul', 'ol', 'section', 'h1', 'h2', 'h3', 'h4', 'blockquote'].includes(c.tagName.toLowerCase()),
          )
          if (hasBlockChild) {
            visitContainer(el)
          } else {
            const runs = normalizeInlineRuns(inlineRuns(el, {}))
            if (runs.length) {
              blocks.push({
                kind: 'paragraph',
                runs,
                text: runs.map(r => r.text).join(''),
                className,
              })
            }
          }
        } else {
          inlineNodes.push(child)
        }
      } else {
        inlineNodes.push(child)
      }
    })
    flushInline()
  }

  visitContainer(root)
  return blocks
}

function pushRichBlocks(
  children: InstanceType<typeof import('docx').Paragraph>[],
  html: string,
  opts: { size?: number; color?: string; accentColor?: string } = {},
) {
  const { Paragraph, TextRun } = docxRuntime
  const baseSize = opts.size ?? 22
  const baseColor = opts.color ?? '333333'
  const accentColor = opts.accentColor ?? baseColor
  const blocks = parseRichBlocks(html)

  blocks.forEach(block => {
    const isTech = Boolean(block.className && block.className.includes('tech-keywords'))
    const runSize = isTech ? Math.max(18, baseSize - 2) : baseSize
    const runColor = isTech ? '475569' : baseColor
    const runs = block.runs.map(run => new TextRun({
      text: run.text,
      bold: run.bold,
      italics: run.italics,
      color: run.color || runColor,
      size: run.size ?? runSize,
    }))

    if (block.kind === 'bullet') {
      children.push(new Paragraph({
        spacing: { after: 30 },
        indent: { left: 360 },
        bullet: { level: 0 },
        children: runs,
      }))
    } else if (block.kind === 'ordered') {
      children.push(new Paragraph({
        spacing: { after: 30 },
        indent: { left: 360 },
        children: [
          new TextRun({ text: `${block.index ?? 1}. `, bold: true, color: accentColor, size: runSize }),
          ...runs,
        ],
      }))
    } else {
      children.push(new Paragraph({
        spacing: { after: isTech ? 60 : 40 },
        children: runs,
      }))
    }
  })
}

// docx module is loaded dynamically in exportToDocx and cached here for helpers.
let docxRuntime: typeof import('docx')

export async function exportToDocx(modules: ResumeModule[], config?: ResumeConfig): Promise<Blob> {
  const docx = await import('docx')
  docxRuntime = docx
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, BorderStyle } = docx

  const primaryColor = (config?.primaryColor || '#2D5F7C').replace('#', '')
  // mm → twips（1mm ≈ 56.6929 twips）
  const mmToTwips = (mm?: number) => Math.round((mm ?? 12) * 56.6929)
  const pageMargin = {
    top: mmToTwips(config?.marginTop),
    right: mmToTwips(config?.marginRight),
    bottom: mmToTwips(config?.marginBottom),
    left: mmToTwips(config?.marginLeft),
  }

  const children: InstanceType<typeof Paragraph>[] = []

  modules.filter(m => m.visible).sort((a, b) => a.order - b.order).forEach(mod => {
    // Section heading
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 240, after: 80 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 1, color: primaryColor },
        },
        children: [
          new TextRun({
            text: mod.title,
            bold: true,
            size: 28,
            color: primaryColor,
          }),
        ],
      }),
    )

    mod.items.forEach(item => {
      switch (mod.type) {
        case 'personal': {
          if (item.name) {
            children.push(
              new Paragraph({
                spacing: { after: 60 },
                children: [new TextRun({ text: item.name, bold: true, size: 56 })],
              }),
            )
          }
          if (item.position) {
            children.push(
              new Paragraph({
                spacing: { after: 80 },
                children: [new TextRun({ text: item.position, size: 28, color: primaryColor })],
              }),
            )
          }
          const contacts = [item.phone, item.email, item.location, item.link].filter(Boolean)
          if (contacts.length) {
            children.push(
              new Paragraph({
                spacing: { after: 120 },
                children: [new TextRun({ text: contacts.join(' | '), size: 22, color: '666666' })],
              }),
            )
          }
          if (item.summary) {
            pushRichBlocks(children, String(item.summary), { size: 22, color: '333333' })
          }
          break
        }
        case 'education':
        case 'experience': {
          const title = mod.type === 'education'
            ? [item.school, item.degree, item.major].filter(Boolean).join(' · ')
            : [item.company, item.position].filter(Boolean).join(' · ')

          children.push(
            new Paragraph({
              spacing: { before: 120, after: 40 },
              children: [
                new TextRun({ text: title, bold: true, size: 26 }),
                ...(item.dateRange ? [new TextRun({ text: `    ${item.dateRange}`, size: 20, color: '888888' })] : []),
              ],
            }),
          )

          if (item.description) {
            pushRichBlocks(children, String(item.description), { size: 22, color: '333333', accentColor: primaryColor })
          }
          break
        }
        case 'project': {
          children.push(
            new Paragraph({
              spacing: { before: 120, after: 40 },
              children: [
                new TextRun({ text: item.name || '', bold: true, size: 26 }),
                ...(item.dateRange ? [new TextRun({ text: `    ${item.dateRange}`, size: 20, color: '888888' })] : []),
              ],
            }),
          )
          if (item.role) {
            children.push(
              new Paragraph({
                spacing: { after: 40 },
                children: [new TextRun({ text: item.role, size: 22, color: primaryColor })],
              }),
            )
          }
          if (item.description) {
            pushRichBlocks(children, String(item.description), { size: 22, color: '333333', accentColor: primaryColor })
          }
          if (item.link) {
            children.push(
              new Paragraph({
                spacing: { after: 40 },
                children: [new TextRun({ text: `链接：${item.link}`, size: 20, color: primaryColor })],
              }),
            )
          }
          break
        }
        case 'skill': {
          if (item.name && item.content) {
            if (/<[a-z][\s\S]*>/i.test(item.content)) {
              children.push(
                new Paragraph({
                  spacing: { before: 100, after: 30 },
                  children: [new TextRun({ text: item.name, bold: true, size: 24, color: primaryColor })],
                }),
              )
              pushRichBlocks(children, String(item.content), { size: 22, color: '333333', accentColor: primaryColor })
            } else {
              children.push(
                new Paragraph({
                  spacing: { after: 60 },
                  children: [
                    new TextRun({ text: `${item.name}：`, bold: true, size: 24 }),
                    new TextRun({ text: String(item.content), size: 24 }),
                  ],
                }),
              )
            }
          } else if (item.name) {
            children.push(
              new Paragraph({
                spacing: { after: 40 },
                children: [
                  new TextRun({ text: item.name, bold: true, size: 24 }),
                  ...(item.level ? [new TextRun({ text: ` — ${item.level}`, size: 22, color: '666666' })] : []),
                ],
              }),
            )
          }
          break
        }
        case 'strength': {
          if (item.title && item.content) {
            children.push(
              new Paragraph({
                spacing: { after: 60 },
                children: [
                  new TextRun({ text: `${item.title}：`, bold: true, size: 24 }),
                  new TextRun({ text: String(item.content), size: 24 }),
                ],
              }),
            )
          }
          break
        }
        case 'custom': {
          if (item.title) {
            children.push(
              new Paragraph({
                spacing: { before: 80, after: 40 },
                children: [new TextRun({ text: item.title, bold: true, size: 26 })],
              }),
            )
          }
          if (item.content) {
            pushRichBlocks(children, String(item.content), { size: 22, color: '333333', accentColor: primaryColor })
          }
          break
        }
      }
    })
  })

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: pageMargin.top,
              right: pageMargin.right,
              bottom: pageMargin.bottom,
              left: pageMargin.left,
            },
          },
        },
        children,
      },
    ],
  })

  return Packer.toBlob(doc)
}
