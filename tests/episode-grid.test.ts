// The WeekPaper episode grid (src/components/weekpaper/episodeGrid.ts), driven like a reader:
// links to an episode, filter chips, pages, the archive box, at each grid width.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { loadEpisodes, type EpisodeRecord } from '../src/content/weekpaper/episodes.ts'
import type { Topic } from '../src/types/topic.ts'
import { gridReducer, episodeGrid, pageOfEpisode, initialGridState, MAX_EPISODES, type GridAction, type GridState } from '../src/components/weekpaper/episodeGrid.ts'

// 13 episodes, newest (13) first: 1 to 3 are older than the 10 listed
const TOPICS: Topic[] = ['sec', 'rai', 'rai', 'ai', 'cloud', 'sec', 'rai', 'ai', 'ai', 'se', 'ai', 'cloud', 'sec']
const records: EpisodeRecord[] = TOPICS.map((topic, i) => {
  const n = 13 - i, day = String(28 - i).padStart(2, '0')
  return { n, date_iso: `2026-11-${day}`, duration: '20:00', video_url: 'https://youtu.be/4rmb9ZSft_c', topic, fr: { title: `T${n}`, ...(i === 0 ? { body: 'b' } : {}) }, en: { title: `T${n}`, ...(i === 0 ? { body: 'b' } : {}) } }
})
const episodes = loadEpisodes(records).all('fr')
const FILTER_KEYS = ['all', 'ai', 'rai', 'sec', 'se', 'cloud']

const run = (actions: GridAction[], from: GridState = initialGridState) => actions.reduce(gridReducer, from)
const view = (s: GridState, columns: number) => {
  const g = episodeGrid(episodes, FILTER_KEYS, s, columns)
  return { cards: g.pageEpisodes.map(ep => ep.n), page: g.page, pageCount: g.pageCount, archived: g.archived?.n ?? null, highlight: g.highlight }
}
const place = (columns: number): GridAction => ({ type: 'place', episodes, columns })

test('the grid lists the 10 newest episodes, two rows per page', () => {
  assert.equal(MAX_EPISODES, 10)
  assert.deepEqual(view(initialGridState, 3), { cards: [13, 12, 11, 10, 9, 8], page: 1, pageCount: 2, archived: null, highlight: null })
  assert.deepEqual(view(initialGridState, 2).cards, [13, 12, 11, 10])
  assert.equal(view(initialGridState, 2).pageCount, 3)
  assert.equal(view(initialGridState, 1).pageCount, 5)
})

test('only topics with a listed episode get a chip, in the labels\' order', () => {
  const onlyOld = loadEpisodes(records.map((r, i) => i >= 10 ? { ...r, topic: 'cloud' } : { ...r, topic: 'ai' })).all('fr')
  assert.deepEqual(episodeGrid(onlyOld, FILTER_KEYS, initialGridState, 3).chips, ['all', 'ai'])
  assert.deepEqual(episodeGrid(episodes, FILTER_KEYS, initialGridState, 3).chips, FILTER_KEYS)
})

test('a chip filters the listed episodes and goes back to page 1', () => {
  const s = run([{ type: 'page', page: 2 }, { type: 'filter', key: 'rai' }])
  assert.deepEqual(view(s, 3), { cards: [12, 11, 7], page: 1, pageCount: 1, archived: null, highlight: null })
})

test('a link to a listed episode shows every topic, opens its page and outlines it, at each width', () => {
  for (const [columns, page] of [[3, 2], [2, 2], [1, 4]] as const) {
    const s = run([{ type: 'filter', key: 'sec' }, { type: 'follow', n: 7 }, place(columns)])
    assert.equal(s.filter, 'all')
    assert.equal(s.scrollPending, true)
    const v = view(s, columns)
    assert.equal(v.page, page, `${columns} columns`)
    assert.ok(v.cards.includes(7))
    assert.equal(v.highlight, 7)
  }
})

test('the width changing keeps the linked episode in view; changing page by hand is not undone', () => {
  let s = run([{ type: 'follow', n: 4 }, place(3)])
  assert.equal(view(s, 3).page, 2)
  s = gridReducer(s, place(1))
  assert.equal(view(s, 1).page, 5)
  s = gridReducer(s, { type: 'page', page: 1 })
  assert.equal(view(s, 1).page, 1, 'until the next link or width change')
})

test('a link to an episode no longer listed shows it in the archive box, and leaving it clears the outline', () => {
  let s = run([{ type: 'page', page: 2 }, { type: 'follow', n: 2 }, place(3)])
  assert.deepEqual(view(s, 3), { cards: [7, 6, 5, 4], page: 2, pageCount: 2, archived: 2, highlight: 2 })
  s = gridReducer(s, { type: 'leave-archive' })
  assert.deepEqual([view(s, 3).archived, view(s, 3).highlight], [null, null])
})

test('a link to an unknown episode changes nothing but the filter', () => {
  const s = run([{ type: 'page', page: 2 }, { type: 'follow', n: 99 }, place(3)])
  assert.deepEqual(view(s, 3), { cards: [7, 6, 5, 4], page: 2, pageCount: 2, archived: null, highlight: 99 })
  assert.equal(pageOfEpisode(episodes, 99, 3), null)
})

test('a page past the last one shows the last; a chip clears the outline', () => {
  assert.equal(view(run([{ type: 'page', page: 9 }]), 3).page, 2)
  const s = run([{ type: 'follow', n: 9 }, place(3), { type: 'filter', key: 'all' }])
  assert.equal(view(s, 3).highlight, null)
})

test('"scrolled" ends the pending scroll, once', () => {
  const s = run([{ type: 'follow', n: 9 }])
  const done = gridReducer(s, { type: 'scrolled' })
  assert.equal(done.scrollPending, false)
  assert.equal(gridReducer(done, { type: 'scrolled' }), done)
})
