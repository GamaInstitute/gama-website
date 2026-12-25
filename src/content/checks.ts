// Checks shared by the content catalogues (weekpaper/episodes.ts, research-summaries/catalogue.ts).
// Import-free apart from topic.ts, and erasable TypeScript only: loaded under plain Node too.
import { TOPICS, type Topic } from '../types/topic.ts'

export const isIsoDate = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))

export const isTopic = (v: unknown): v is Topic => TOPICS.includes(v as Topic)
export const TOPIC_LIST = TOPICS.join(', ')

export const hasText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

/** "must be newest first" when `date` is after the entry before it */
export const newestFirstProblem = (prevDate: unknown, date: unknown): string | null =>
  typeof prevDate === 'string' && typeof date === 'string' && date > prevDate ? `must be newest first (${date} comes after ${prevDate})` : null

/** Throws with every problem, one per line, naming the file: a bad entry fails the build and npm test. */
export function assertNoProblems(file: string, problems: string[]): void {
  if (problems.length) throw new Error(`${file}:\n  ${problems.join('\n  ')}`)
}
