// The Research Summary catalogue (src/content/research-summaries/catalogue.ts) and the real summaries.json.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { loadSummaries, summaryProblems, type SummaryRecord } from '../src/content/research-summaries/catalogue.ts'

const real = JSON.parse(fs.readFileSync(new URL('../src/content/research-summaries/summaries.json', import.meta.url), 'utf8'))

const paper = { title: 'A paper', authors: 'A. Author', url: 'https://arxiv.org/abs/1' }
const rec = (id: string, n: number, date_iso: string, extra: Partial<SummaryRecord> = {}): SummaryRecord => ({
  id, n, axis: 'se', date_iso, author: 'Ada L', initials: 'AL', color: 'c1',
  fr: { title: `Titre ${n}`, description: 'Desc fr', papers: [{ ...paper, venue: 'Prépublication' }] },
  en: { title: `Title ${n}`, description: 'Desc en', papers: [{ ...paper, venue: 'Preprint' }] },
  ...extra,
})

test('the real summaries.json is valid, and every summary has its text', () => {
  assert.deepEqual(summaryProblems(real), [])
  for (const id of loadSummaries(real).ids()) {
    assert.ok(fs.existsSync(new URL(`../src/content/research-summaries/${id}/en.md`, import.meta.url)), `${id}/en.md`)
  }
})

test('a summary in each language: shared facts once, translated text and papers, its number', () => {
  const c = loadSummaries([rec('b-two', 2, '2026-11-20'), rec('a-one', 1, '2026-11-06')])
  assert.deepEqual(c.ids(), ['b-two', 'a-one'])
  const fr = c.get('a-one', 'fr')!, en = c.get('a-one', 'en')!
  assert.equal(fr.no, 'RS. 1')
  assert.equal(fr.title, 'Titre 1')
  assert.equal(en.title, 'Title 1')
  assert.equal(en.papers[0].venue, 'Preprint')
  assert.equal(fr.author, en.author)
  assert.equal(c.get('nope', 'fr'), undefined)
  assert.deepEqual(c.all('en').map(s => s.id), ['b-two', 'a-one'])
})

test('every kind of mistake is reported, and loadSummaries refuses the data', () => {
  const cases: [string, unknown][] = [
    ['must be an array', {}],
    ['lowercase words joined by hyphens', [rec('Bad Id', 1, '2026-11-06')]],
    ['id used twice', [rec('a', 2, '2026-11-06'), rec('a', 1, '2026-11-05')]],
    ['n used twice', [rec('a', 1, '2026-11-06'), rec('b', 1, '2026-11-05')]],
    ['axis must be one of', [rec('a', 1, '2026-11-06', { axis: 'math' as never })]],
    ['newest first', [rec('a', 1, '2026-11-05'), rec('b', 2, '2026-11-06')]],
    ['en.title is missing', [rec('a', 1, '2026-11-06', { en: { title: '', description: 'd', papers: [paper] } })]],
    ['https link', [rec('a', 1, '2026-11-06', { fr: { title: 't', description: 'd', papers: [{ ...paper, url: 'http://x' }] } })]],
    ['same papers', [rec('a', 1, '2026-11-06', { fr: { title: 't', description: 'd', papers: [paper, paper] } })]],
    ['photo must be a path', [rec('a', 1, '2026-11-06', { photo: 'team/x.jpg' })]],
  ]
  for (const [message, data] of cases) {
    assert.ok(summaryProblems(data).some(p => p.includes(message)), `expected "${message}" in ${JSON.stringify(summaryProblems(data))}`)
    assert.throws(() => loadSummaries(data), /summaries\.json/)
  }
  assert.deepEqual(summaryProblems([]), [], 'no summary yet is fine')
})
