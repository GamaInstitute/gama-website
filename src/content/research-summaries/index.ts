// The text of each published Research Summary, Markdown in ./<id>/en.md (summaries are
// written in English), with an optional ./<id>/fr.md, plus the catalogue (./summaries.ts).
// Only the summary page imports this module (the Markdown is bundled eagerly); the listing
// page imports ./summaries.ts.

import type { Lang } from '../../types/lang'
import { summaries } from './summaries'

export { summaries, type SummaryItem, type Paper } from './summaries'

// Eager so the SSG pass renders the text synchronously.
const SOURCES = import.meta.glob('./*/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

// A summary without its ./<id>/en.md fails the build
const missingText = summaries.ids().filter(id => !SOURCES[`./${id}/en.md`])
if (missingText.length) throw new Error(`Research Summaries without their text: ${missingText.map(id => `src/content/research-summaries/${id}/en.md`).join(', ')}`)

/** The summary's Markdown in the requested language, falling back to English. */
export function summaryText(id: string, lang: Lang): { source: string; lang: Lang } | null {
  const own = SOURCES[`./${id}/${lang}.md`]
  if (own) return { source: own, lang }
  const en = SOURCES[`./${id}/en.md`]
  return en ? { source: en, lang: 'en' } : null
}
