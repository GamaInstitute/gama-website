// The Markdown of the Publication Guidelines and the Research Summaries, as blocks: parsed
// once, then rendered by Markdown.tsx and listed in the page's table of contents (`headings`),
// so the two always agree. Pure and import-free: tests/markdown.test.ts runs it under Node.
// The syntax it supports is documented in Markdown.tsx.

export type Heading = { id: string; text: string; level: 2 | 3 }

export type CalloutKind = 'note' | 'rule' | 'tip' | 'example'

export type Block =
  | { type: 'code'; code: string }
  | { type: 'heading'; level: 2 | 3; id: string; text: string }
  | { type: 'heading'; level: 4; text: string }
  | { type: 'figure'; alt: string; src: string; caption?: string; width?: string; height?: string }
  | { type: 'table'; head: string[]; body: string[][] }
  | { type: 'callout'; kind: CalloutKind; paragraphs: string[] }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'paragraph'; text: string }

export type MarkdownDoc = { blocks: Block[]; headings: Heading[] }

export function slugify(text: string) {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

/** "Text {#anchor}" → the anchor given, else one made from the text */
function heading(raw: string, level: 2 | 3): Heading {
  const m = raw.match(/^(.*?)\s*\{#([\w-]+)\}\s*$/)
  return m ? { text: m[1], id: m[2], level } : { text: raw, id: slugify(raw), level }
}

const cells = (row: string) => row.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())
const IMAGE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)(?:\{(\d+)x(\d+)\})?$/
const LIST_ITEM = /^(- |\d+\. )/
// A line that starts another block ends a paragraph
const BLOCK_START = /^(#{2,4} |```|\||> |- |\d+\. |!\[)/

export function parseMarkdown(source: string): MarkdownDoc {
  const lines = source.split('\n')
  const blocks: Block[] = []
  let i = 0

  while (i < lines.length) {
    const trimmed = lines[i].trim()

    if (!trimmed) { i++; continue }

    if (trimmed.startsWith('```')) {
      const code: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) code.push(lines[i++])
      i++
      blocks.push({ type: 'code', code: code.join('\n') })
      continue
    }

    if (trimmed.startsWith('## ') || trimmed.startsWith('### ')) {
      const level = trimmed.startsWith('## ') ? 2 : 3
      blocks.push({ type: 'heading', ...heading(trimmed.slice(level + 1), level) })
      i++
      continue
    }

    if (trimmed.startsWith('#### ')) {
      blocks.push({ type: 'heading', level: 4, text: trimmed.slice(5) })
      i++
      continue
    }

    const img = trimmed.match(IMAGE)
    if (img) {
      const [, alt, src, caption, width, height] = img
      blocks.push({ type: 'figure', alt, src, caption, width, height })
      i++
      continue
    }

    if (trimmed.startsWith('|')) {
      const rows: string[][] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        // Skip the |---|---| separator row
        if (!/^\|[\s:|-]*-[\s:|-]*\|$/.test(lines[i].trim())) rows.push(cells(lines[i]))
        i++
      }
      const [head, ...body] = rows
      blocks.push({ type: 'table', head, body })
      continue
    }

    if (trimmed.startsWith('> ')) {
      const quote: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) quote.push(lines[i++].trim().replace(/^>\s?/, ''))
      const kind = (quote[0].match(/^\[!(rule|tip|example)\]\s*/)?.[1] ?? 'note') as CalloutKind
      if (kind !== 'note') quote[0] = quote[0].replace(/^\[!\w+\]\s*/, '')
      blocks.push({ type: 'callout', kind, paragraphs: quote.join('\n').split(/\n\s*\n/).map(p => p.replace(/\n/g, ' ')) })
      continue
    }

    if (LIST_ITEM.test(trimmed)) {
      const ordered = /^\d+\. /.test(trimmed)
      const items: string[] = []
      while (i < lines.length && LIST_ITEM.test(lines[i].trim())) items.push(lines[i++].trim().replace(LIST_ITEM, ''))
      blocks.push({ type: 'list', ordered, items })
      continue
    }

    const para: string[] = []
    while (i < lines.length && lines[i].trim() && !BLOCK_START.test(lines[i].trim())) para.push(lines[i++].trim())
    blocks.push({ type: 'paragraph', text: para.join(' ') })
  }

  const headings = blocks.flatMap((b): Heading[] => b.type === 'heading' && b.level !== 4 ? [{ id: b.id, text: b.text, level: b.level }] : [])
  return { blocks, headings }
}
