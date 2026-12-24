// The Research Summary catalogue: every reader of the list of published summaries goes through
// this module (the list page, each summary's page and its prerendered route, and the newsletter
// emails in functions/_lib/newsletter.ts). The text of each summary is Markdown beside it, in
// ./<id>/en.md and optionally ./<id>/fr.md (see index.ts).
//
// Data: summaries.json beside this file, one record per summary, newest first. The facts that
// don't depend on the language (id, number, topic, date, contributor) are written once; the
// title, description, bio and papers (whose venue and affiliations are translated) per language.
//
// Loaded by Vite, by the Cloudflare Function bundle and directly by Node, so: only relative
// imports of files under the same rules, with their .ts extension, and only erasable TypeScript.
import type { Topic } from '../../types/topic.ts'
import type { Lang } from '../../types/lang.ts'
import { isIsoDate, isTopic, hasText, TOPIC_LIST, newestFirstProblem, assertNoProblems } from '../checks.ts'

export type { Lang }

export type Paper = {
  title: string
  authors: string
  // Where and when it was published, e.g. "Proceedings of NAACL 2025, pages 11995–12041"
  venue?: string
  url: string
}

type SummaryText = { title: string; description: string; bio?: string; papers: Paper[] }

/** One entry of summaries.json */
export type SummaryRecord = {
  /** Folder of its Markdown and its address: /research-summaries/<id> */
  id: string
  /** Its number, shown as "RS. 1". Never reused or renumbered */
  n: number
  axis: Topic
  date_iso: string
  // Contributor, from the submission form: name, initials and avatar colour (c1…c5) when there
  // is no photo, optional institution, LinkedIn and photo (a path under public/)
  author: string
  initials: string
  color: string
  institution?: string
  linkedin?: string
  photo?: string
  fr: SummaryText
  en: SummaryText
}

/** One summary in one language, as the pages and the emails show it. */
export type SummaryItem = Omit<SummaryRecord, 'n' | 'fr' | 'en'> & SummaryText & {
  /** "RS. 1" */
  no: string
  /** Meta description of the summary page, and its teaser in lists */
  description: string
}

export type SummaryCatalogue = {
  /** Every published summary, newest first */
  all(lang: Lang): SummaryItem[]
  get(id: string, lang: Lang): SummaryItem | undefined
  /** Every id: one prerendered page each */
  ids(): string[]
}

/** Checks the catalogue data and returns it typed, or throws listing every problem (so the build fails). */
export function loadSummaries(data: unknown): SummaryCatalogue {
  assertNoProblems('summaries.json', summaryProblems(data))
  const records = data as SummaryRecord[]
  const view = ({ n, fr, en, ...facts }: SummaryRecord, lang: Lang): SummaryItem => ({ ...facts, ...(lang === 'en' ? en : fr), no: `RS. ${n}` })
  return {
    all: lang => records.map(r => view(r, lang)),
    get: (id, lang) => {
      const r = records.find(x => x.id === id)
      return r && view(r, lang)
    },
    ids: () => records.map(r => r.id),
  }
}

/** Everything wrong with the catalogue data, one line each; empty when it is valid. An empty list is valid. */
export function summaryProblems(data: unknown): string[] {
  if (!Array.isArray(data)) return ['must be an array of summaries']
  const problems: string[] = []
  const ids = new Set<string>(), numbers = new Set<number>()
  data.forEach((r: Partial<SummaryRecord>, i: number) => {
    const at = `#${i} (${r?.id})`
    if (typeof r.id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.id)) problems.push(`${at}: id must be lowercase words joined by hyphens`)
    else if (ids.has(r.id)) problems.push(`${at}: id used twice`)
    else ids.add(r.id)
    if (!Number.isInteger(r.n) || (r.n as number) < 1) problems.push(`${at}: n must be a positive whole number`)
    else if (numbers.has(r.n as number)) problems.push(`${at}: n used twice`)
    else numbers.add(r.n as number)
    if (!isTopic(r.axis)) problems.push(`${at}: axis must be one of ${TOPIC_LIST}`)
    if (!isIsoDate(r.date_iso)) problems.push(`${at}: date_iso must be a date like 2026-11-06`)
    for (const k of ['author', 'initials', 'color'] as const) if (typeof r[k] !== 'string' || !r[k]) problems.push(`${at}: ${k} is missing`)
    if (r.photo !== undefined && !r.photo.startsWith('/')) problems.push(`${at}: photo must be a path under public/, starting with /`)
    for (const lang of ['fr', 'en'] as const) {
      const t = r[lang]
      if (!hasText(t?.title)) problems.push(`${at}: ${lang}.title is missing`)
      if (!hasText(t?.description)) problems.push(`${at}: ${lang}.description is missing`)
      if (!t || !Array.isArray(t.papers) || t.papers.length === 0) problems.push(`${at}: ${lang}.papers must list the summarized paper(s)`)
      else t.papers.forEach((p, j) => {
        if (!p?.title || !p?.authors) problems.push(`${at}: ${lang}.papers[${j}] needs a title and authors`)
        if (typeof p?.url !== 'string' || !/^https:\/\//.test(p.url)) problems.push(`${at}: ${lang}.papers[${j}].url must be an https link`)
      })
    }
    if (r.fr?.papers?.length !== r.en?.papers?.length) problems.push(`${at}: fr and en must list the same papers`)
    const prev = data[i - 1] as Partial<SummaryRecord> | undefined
    const order = newestFirstProblem(prev?.date_iso, r.date_iso)
    if (order) problems.push(`${at}: summaries ${order}`)
  })
  return problems
}
