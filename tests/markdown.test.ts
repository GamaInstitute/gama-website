// The Markdown parser (src/components/guides/parseMarkdown.ts) and the real documents it reads:
// the Publication Guidelines and every Research Summary.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { parseMarkdown, slugify } from '../src/components/guides/parseMarkdown.ts'

const dir = (rel: string) => new URL(`../src/content/${rel}/`, import.meta.url)
const documents: [string, string][] = [
  ...['fr', 'en'].map(l => [`publication-guidelines/${l}.md`, fs.readFileSync(new URL(`${l}.md`, dir('publication-guidelines')), 'utf8')] as [string, string]),
  ...fs.readdirSync(dir('research-summaries'), { withFileTypes: true }).filter(d => d.isDirectory()).flatMap(d =>
    fs.readdirSync(new URL(`${d.name}/`, dir('research-summaries'))).filter(f => f.endsWith('.md')).map(f =>
      [`research-summaries/${d.name}/${f}`, fs.readFileSync(new URL(`${d.name}/${f}`, dir('research-summaries')), 'utf8')] as [string, string])),
]

test('every real document has headings, each with its own anchor', () => {
  assert.ok(documents.length >= 3)
  for (const [name, source] of documents) {
    const ids = parseMarkdown(source).headings.map(h => h.id)
    assert.ok(ids.length > 0, name)
    assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], `${name}: duplicate anchors`)
    assert.ok(ids.every(id => /^[\w-]+$/.test(id)), name)
  }
})

test('the table of contents is the headings that render, in order', () => {
  const doc = parseMarkdown([
    '## Méthode {#method}',
    'Text',
    '```',
    '## not a heading',
    '```',
    '  ### Résultats clés  ',
    '#### Not in the contents',
    '> [!tip] A tip',
    '>',
    '> Second paragraph',
  ].join('\n'))
  assert.deepEqual(doc.headings, [{ id: 'method', text: 'Méthode', level: 2 }, { id: 'resultats-cles', text: 'Résultats clés', level: 3 }])
  assert.deepEqual(doc.blocks.map(b => b.type), ['heading', 'paragraph', 'code', 'heading', 'heading', 'callout'])
  assert.deepEqual(doc.blocks[5], { type: 'callout', kind: 'tip', paragraphs: ['A tip', 'Second paragraph'] })
  assert.deepEqual(doc.blocks[2], { type: 'code', code: '## not a heading' })
})

test('tables, lists, figures and paragraphs', () => {
  const doc = parseMarkdown([
    '| | Avant | Après |',
    '|---|---|---|',
    '| **Taille** | 1 | 2 |',
    '',
    '1. one',
    '2. two',
    '',
    '- loose',
    '![Graph](/img/g.png "Caption"){1280x600}',
    'line one',
    'line two',
  ].join('\n'))
  assert.deepEqual(doc.blocks, [
    { type: 'table', head: ['', 'Avant', 'Après'], body: [['**Taille**', '1', '2']] },
    { type: 'list', ordered: true, items: ['one', 'two'] },
    { type: 'list', ordered: false, items: ['loose'] },
    { type: 'figure', alt: 'Graph', src: '/img/g.png', caption: 'Caption', width: '1280', height: '600' },
    { type: 'paragraph', text: 'line one line two' },
  ])
})

test('slugify keeps letters and digits, drops accents', () => {
  assert.equal(slugify('Ce que vous obtenez : 3 éléments'), 'ce-que-vous-obtenez-3-elements')
})
