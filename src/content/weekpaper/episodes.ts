// The WeekPaper episode catalogue: every reader of episodes goes through this module (the
// WeekPaper page, and the newsletter alert, welcome and recap emails in functions/_lib/newsletter.ts).
//
// Data: episodes.json beside this file, one record per episode, newest first. The facts that
// don't depend on the language (number, date, video, duration, topic) are written once; only
// the title and the description are per language. The newest episode is the featured one.
//
// Loaded by Vite, by the Cloudflare Function bundle and directly by Node (scripts/newsletter.mjs),
// so: only relative imports of files under the same rules, with their .ts extension, and only
// erasable TypeScript (no enums, namespaces, parameter properties).
import type { Topic } from '../../types/topic.ts'
import type { Lang } from '../../types/lang.ts'
import { isIsoDate, isTopic, hasText, TOPIC_LIST, newestFirstProblem, assertNoProblems } from '../checks.ts'

export type { Lang }

/** One entry of episodes.json. `body` (the description) is required for the newest episode only. */
export type EpisodeRecord = {
  n: number
  date_iso: string
  duration: string
  video_url: string
  topic: Topic
  fr: { title: string; body?: string }
  en: { title: string; body?: string }
}

/** One episode in one language, as the page and the emails show it. */
export type Episode = {
  n: number
  /** "EP. 10", on cards and in lists */
  no: string
  /** "Épisode 10" / "Episode 10", on the featured episode */
  label: string
  /** "ep-10": the id of its card on /week-paper, so /week-paper#ep-10 opens it */
  anchor: string
  date_iso: string
  duration: string
  video_url: string
  topic: Topic
  title: string
  body?: string
}
export type FeaturedEpisode = Episode & { body: string }

export type EpisodeCatalogue = {
  /** Every episode, newest first. */
  all(lang: Lang): Episode[]
  /** The newest episode: the page's hero and the subject of the Thursday alert. */
  featured(lang: Lang): FeaturedEpisode
  /** Episodes published in a month ("2026-11"), oldest first (the recap infographic's order). */
  inMonth(month: string, lang: Lang): Episode[]
}

export const episodeAnchor = (n: number): string => `ep-${n}`

/** Address of one episode on the site: its card on the WeekPaper page. */
export const episodeUrl = (siteUrl: string, n: number): string => `${siteUrl}/week-paper#${episodeAnchor(n)}`

/**
 * The episode number of a link's hash ("#ep-7" or "ep-7"), the reverse of episodeAnchor;
 * null when it isn't an episode link, a malformed %-escape included.
 */
export function parseEpisodeAnchor(hash: string): number | null {
  let id: string
  try {
    id = decodeURIComponent(hash.replace(/^#/, ''))
  } catch {
    return null
  }
  const m = /^ep-(\d+)$/.exec(id)
  return m ? Number(m[1]) : null
}

const LONG_LABEL: Record<Lang, string> = { fr: 'Épisode', en: 'Episode' }

/**
 * Checks the catalogue data and returns it typed, or throws listing every problem.
 * Called when the page module loads, so a bad entry fails the build instead of the page.
 */
export function loadEpisodes(data: unknown): EpisodeCatalogue {
  assertNoProblems('episodes.json', episodeProblems(data))
  const records = data as EpisodeRecord[]
  const view = (r: EpisodeRecord, lang: Lang): Episode => ({
    n: r.n,
    no: `EP. ${r.n}`,
    label: `${LONG_LABEL[lang]} ${r.n}`,
    anchor: episodeAnchor(r.n),
    date_iso: r.date_iso,
    duration: r.duration,
    video_url: r.video_url,
    topic: r.topic,
    title: r[lang].title,
    ...(r[lang].body ? { body: r[lang].body } : {}),
  })
  return {
    all: lang => records.map(r => view(r, lang)),
    featured: lang => view(records[0], lang) as FeaturedEpisode,
    inMonth: (month, lang) => records.filter(r => r.date_iso.startsWith(`${month}-`)).map(r => view(r, lang)).reverse(),
  }
}

/** Everything wrong with the catalogue data, one line each; empty when it is valid. */
export function episodeProblems(data: unknown): string[] {
  if (!Array.isArray(data) || data.length === 0) return ['must be a non-empty array of episodes']
  const problems: string[] = []
  const seen = new Set<number>()
  data.forEach((r: Partial<EpisodeRecord>, i: number) => {
    const at = `#${i} (n: ${r?.n})`
    if (!Number.isInteger(r?.n) || (r.n as number) < 1) problems.push(`${at}: n must be a positive whole number`)
    else if (seen.has(r.n as number)) problems.push(`${at}: episode number used twice`)
    else seen.add(r.n as number)
    if (!isIsoDate(r.date_iso)) problems.push(`${at}: date_iso must be a date like 2026-12-10`)
    if (typeof r.duration !== 'string' || !/^(\d+:)?\d{1,2}:\d{2}$/.test(r.duration)) problems.push(`${at}: duration must look like 28:20 or 1:02:30`)
    if (typeof r.video_url !== 'string' || !/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))[\w-]{11}/.test(r.video_url)) problems.push(`${at}: video_url must be a YouTube link`)
    if (!isTopic(r.topic)) problems.push(`${at}: topic must be one of ${TOPIC_LIST}`)
    for (const lang of ['fr', 'en'] as const) {
      if (!hasText(r[lang]?.title)) problems.push(`${at}: ${lang}.title is missing`)
      if (i === 0 && !hasText(r[lang]?.body)) problems.push(`${at}: ${lang}.body is missing (the newest episode is featured and emailed)`)
    }
    const prev = data[i - 1] as Partial<EpisodeRecord> | undefined
    if (prev && typeof prev.n === 'number' && typeof r.n === 'number' && r.n >= prev.n) problems.push(`${at}: episodes must be newest first (n ${r.n} comes after ${prev.n})`)
    const order = newestFirstProblem(prev?.date_iso, r.date_iso)
    if (order) problems.push(`${at}: episodes ${order}`)
  })
  return problems
}
