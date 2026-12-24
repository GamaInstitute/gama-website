// The WeekPaper episode grid as data: what the reader did (gridReducer) and what the grid
// shows for it (episodeGrid). Pure, so tests/episode-grid.test.ts drives it like a reader;
// WeekPaperPage only wires it to the browser (the hash, the screen width, scrolling), after
// hydration (D-22).
//
// A link to one episode (/week-paper#ep-7, from the newsletter) shows every topic, opens the
// page of the grid that holds it and outlines its card. An episode no longer listed (older
// than the MAX_EPISODES newest) shows in an archive box above the grid instead.
import type { Episode } from '../../content/weekpaper/episodes.ts'

// Episodes listed in the grid, newest first. Older ones stay in episodes.json so their
// links (/week-paper#ep-3, from past newsletter emails) still open them, in the archive box.
export const MAX_EPISODES = 10
// Two rows per page: 3 columns → 6 episodes, 2 → 4, 1 → 2
export const ROWS_PER_PAGE = 2

export type GridState = {
  /** 'all' or a topic key */
  filter: string
  /** As chosen; episodeGrid clamps it to the pages there are */
  page: number
  /** Number of the episode a link pointed to, outlined until the reader picks a filter */
  target: number | null
  /** The target's card still has to be scrolled into view */
  scrollPending: boolean
}

export const initialGridState: GridState = { filter: 'all', page: 1, target: null, scrollPending: false }

export type GridAction =
  /** A link to episode n was followed (the page opened with #ep-n, or the hash changed) */
  | { type: 'follow'; n: number }
  /** The grid's width is known or changed: open the page that holds the target */
  | { type: 'place'; episodes: readonly Episode[]; columns: number }
  | { type: 'filter'; key: string }
  | { type: 'page'; page: number }
  | { type: 'leave-archive' }
  | { type: 'scrolled' }

export function gridReducer(s: GridState, a: GridAction): GridState {
  switch (a.type) {
    case 'follow': return { ...s, filter: 'all', target: a.n, scrollPending: true }
    case 'place': {
      const page = s.target === null ? null : pageOfEpisode(a.episodes, s.target, a.columns)
      return page === null || page === s.page ? s : { ...s, page }
    }
    case 'filter': return { ...s, filter: a.key, page: 1, target: null }
    case 'page': return { ...s, page: a.page }
    case 'leave-archive': return { ...s, target: null }
    case 'scrolled': return s.scrollPending ? { ...s, scrollPending: false } : s
  }
}

/** The page of the unfiltered grid that lists episode n; null when it isn't listed (archived or unknown). */
export function pageOfEpisode(episodes: readonly Episode[], n: number, columns: number): number | null {
  const i = episodes.slice(0, MAX_EPISODES).findIndex(ep => ep.n === n)
  return i < 0 ? null : Math.floor(i / (columns * ROWS_PER_PAGE)) + 1
}

export type EpisodeGrid = {
  /** Filter chips, in the given order: 'all' and every topic with a listed episode */
  chips: string[]
  /** Listed episodes that match the filter, on every page */
  matching: Episode[]
  page: number
  pageCount: number
  /** The episodes on the current page */
  pageEpisodes: Episode[]
  /** The target when it is no longer listed: shown in the archive box */
  archived: Episode | null
  /** Number of the outlined card */
  highlight: number | null
}

/** What the grid shows. `filterKeys`: the filter labels' keys, in chip order ('all' included). */
export function episodeGrid(episodes: readonly Episode[], filterKeys: readonly string[], s: GridState, columns: number): EpisodeGrid {
  const listed = episodes.slice(0, MAX_EPISODES)
  const matching = listed.filter(ep => s.filter === 'all' || ep.topic === s.filter)
  const pageSize = columns * ROWS_PER_PAGE
  const pageCount = Math.max(1, Math.ceil(matching.length / pageSize))
  const page = Math.min(Math.max(1, s.page), pageCount)
  const archived = s.target !== null && !listed.some(ep => ep.n === s.target)
    ? episodes.find(ep => ep.n === s.target) ?? null
    : null
  return {
    chips: filterKeys.filter(key => key === 'all' || listed.some(ep => ep.topic === key)),
    matching,
    page,
    pageCount,
    pageEpisodes: matching.slice((page - 1) * pageSize, page * pageSize),
    archived,
    highlight: s.target,
  }
}
