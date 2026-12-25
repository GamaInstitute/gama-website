// The WeekPaper episode catalogue (src/content/weekpaper/episodes.ts) and the real episodes.json.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { loadEpisodes, episodeProblems, episodeAnchor, episodeUrl, parseEpisodeAnchor, type EpisodeRecord } from '../src/content/weekpaper/episodes.ts'

const real = JSON.parse(fs.readFileSync(new URL('../src/content/weekpaper/episodes.json', import.meta.url), 'utf8'))

const ep = (n: number, date_iso: string, extra: Partial<EpisodeRecord> = {}): EpisodeRecord => ({
  n, date_iso, duration: '28:20', video_url: 'https://youtu.be/4rmb9ZSft_c', topic: 'sec',
  fr: { title: `Titre ${n}` }, en: { title: `Title ${n}` }, ...extra,
})
const withBody = (r: EpisodeRecord): EpisodeRecord => ({ ...r, fr: { ...r.fr, body: 'Résumé' }, en: { ...r.en, body: 'Summary' } })

test('the real episodes.json is valid', () => {
  assert.deepEqual(episodeProblems(real), [])
})

test('the featured episode is the newest, in each language', () => {
  const c = loadEpisodes([withBody(ep(3, '2026-11-12')), ep(2, '2026-11-05'), ep(1, '2026-10-29')])
  const fr = c.featured('fr'), en = c.featured('en')
  assert.equal(fr.n, 3)
  assert.equal(fr.label, 'Épisode 3')
  assert.equal(en.label, 'Episode 3')
  assert.equal(fr.no, 'EP. 3')
  assert.equal(fr.body, 'Résumé')
  assert.equal(en.title, 'Title 3')
})

test('anchor and address of an episode match what the page renders', () => {
  const c = loadEpisodes([withBody(ep(7, '2026-11-12'))])
  assert.equal(episodeAnchor(7), 'ep-7')
  assert.equal(c.all('fr')[0].anchor, 'ep-7')
  assert.equal(episodeUrl('https://gamainstitute.ca', 7), 'https://gamainstitute.ca/week-paper#ep-7')
})

test('inMonth lists that month, oldest first', () => {
  const c = loadEpisodes([withBody(ep(4, '2026-12-03')), ep(3, '2026-11-26'), ep(2, '2026-11-19'), ep(1, '2026-10-29')])
  assert.deepEqual(c.inMonth('2026-11', 'fr').map(e => e.n), [2, 3])
  assert.deepEqual(c.inMonth('2026-09', 'fr'), [])
})

test('every kind of mistake is reported, and loadEpisodes refuses the data', () => {
  const cases: [string, unknown][] = [
    ['non-empty array', []],
    ['body is missing', [ep(2, '2026-11-12'), ep(1, '2026-11-05')]],
    ['newest first', [withBody(ep(1, '2026-11-05')), ep(2, '2026-11-12')]],
    ['used twice', [withBody(ep(2, '2026-11-12')), ep(2, '2026-11-05')]],
    ['topic must be one of', [withBody(ep(1, '2026-11-12', { topic: 'cyber' as never }))]],
    ['YouTube link', [withBody(ep(1, '2026-11-12', { video_url: 'https://vimeo.com/1' }))]],
    ['duration', [withBody(ep(1, '2026-11-12', { duration: '28 min' }))]],
    ['date like', [withBody(ep(1, '12/11/2026'))]],
    ['en.title is missing', [withBody({ ...ep(1, '2026-11-12'), en: { title: ' ', body: 'x' } })]],
  ]
  for (const [message, data] of cases) {
    assert.ok(episodeProblems(data).some(p => p.includes(message)), `expected "${message}" in ${JSON.stringify(episodeProblems(data))}`)
    assert.throws(() => loadEpisodes(data), /episodes\.json/)
  }
})

test('parseEpisodeAnchor reads back what episodeAnchor writes, and nothing else', () => {
  for (const n of [1, 7, 120]) {
    assert.equal(parseEpisodeAnchor(episodeAnchor(n)), n)
    assert.equal(parseEpisodeAnchor(`#${episodeAnchor(n)}`), n)
  }
  assert.equal(parseEpisodeAnchor('#ep%2D7'), 7, 'escaped')
  for (const hash of ['', '#', '#episodes', '#ep-', '#ep-7x', '#ep-%E0', '#ep-%', 'ep-7 ']) assert.equal(parseEpisodeAnchor(hash), null, hash)
})
