// The opportunities listed on /opportunities: the catalogue module of opportunities.json (beside
// this file). One record per opportunity for both languages: the language-neutral facts once
// (category, organisation, link, deadline, publication date) and a `fr`/`en` block for the texts.
// The editors publish an opportunity by adding a record; it leaves the list by itself once its
// deadline has passed. Import-free apart from shared types, erasable TypeScript only.
import type { Lang } from '../../types/lang.ts'
import { isIsoDate, hasText, assertNoProblems } from '../checks.ts'

/** The opportunity categories, in the order of the page's filter chips */
export const OPPORTUNITY_CATEGORIES = ['phd', 'postdoc', 'intern', 'ind', 'fac', 'other'] as const
export type OpportunityCategory = typeof OPPORTUNITY_CATEGORIES[number]

type OpportunityText = { title: string; field: string; description: string; location: string }

/** One entry of opportunities.json */
export type OpportunityRecord = {
  /** A slug, unique in the file */
  id: string
  category: OpportunityCategory
  /** Same in both languages */
  organization: string
  /** The original offer, https */
  url: string
  /** The last day to apply (YYYY-MM-DD), or "rolling" when there is none */
  deadline: string
  /** The day it was added to the site (YYYY-MM-DD) */
  published: string
  fr: OpportunityText
  en: OpportunityText
}

/** An opportunity as the page shows it, in one language */
export type Opportunity = Omit<OpportunityRecord, 'fr' | 'en' | 'deadline'> & OpportunityText & {
  deadline: { kind: 'date'; date: string } | { kind: 'rolling' }
}

export type OpportunityView = {
  /** Open on the reference date, soonest deadline first, rolling ones last */
  opportunities: Opportunity[]
  /** The categories with at least one open opportunity, in chip order (whatever the filter) */
  categories: OpportunityCategory[]
}

export type OpportunityCatalogue = {
  /** `today` is the reference date, YYYY-MM-DD: an opportunity is open up to its deadline day included */
  view(lang: Lang, filter: OpportunityCategory | 'all', today: string): OpportunityView
}

export function loadOpportunities(data: unknown): OpportunityCatalogue {
  assertNoProblems('opportunities.json', opportunityProblems(data))
  const records = data as OpportunityRecord[]
  return {
    view(lang, filter, today) {
      const open = records
        .filter(r => r.deadline === 'rolling' || r.deadline >= today)
        .sort((a, b) => sortKey(a) < sortKey(b) ? -1 : sortKey(a) > sortKey(b) ? 1 : 0)
        .map(({ fr, en, deadline, ...facts }): Opportunity => ({
          ...facts,
          ...(lang === 'en' ? en : fr),
          deadline: deadline === 'rolling' ? { kind: 'rolling' } : { kind: 'date', date: deadline },
        }))
      return {
        opportunities: filter === 'all' ? open : open.filter(o => o.category === filter),
        categories: OPPORTUNITY_CATEGORIES.filter(c => open.some(o => o.category === c)),
      }
    },
  }
}

// "rolling" sorts after every date (plain string order: "~" comes after the digits)
const sortKey = (r: OpportunityRecord) => r.deadline === 'rolling' ? '~' : r.deadline

/** Every problem in the file, one line each; empty when it's valid. */
export function opportunityProblems(data: unknown): string[] {
  if (!Array.isArray(data)) return ['must be an array of opportunities']
  const problems: string[] = []
  const ids = new Set<string>()
  data.forEach((r: Partial<OpportunityRecord>, i) => {
    const at = `#${i}${typeof r?.id === 'string' && r.id ? ` (${r.id})` : ''}`
    if (!hasText(r?.id)) problems.push(`${at}: id is required`)
    else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(r.id)) problems.push(`${at}: id must be a slug (lowercase letters, digits and dashes)`)
    else if (ids.has(r.id)) problems.push(`${at}: "${r.id}" is listed twice`)
    else ids.add(r.id)
    if (!(OPPORTUNITY_CATEGORIES as readonly unknown[]).includes(r?.category)) problems.push(`${at}: unknown category "${r?.category}" (categories: ${OPPORTUNITY_CATEGORIES.join(', ')})`)
    if (!hasText(r?.organization)) problems.push(`${at}: organization is required`)
    if (!(typeof r?.url === 'string' && /^https:\/\/\S+$/.test(r.url))) problems.push(`${at}: url must be an https URL`)
    const dated = isIsoDate(r?.deadline)
    if (!dated && r?.deadline !== 'rolling') problems.push(`${at}: deadline must be a date (YYYY-MM-DD) or "rolling"`)
    if (!isIsoDate(r?.published)) problems.push(`${at}: published must be a date (YYYY-MM-DD)`)
    else if (dated && r.published! > r.deadline!) problems.push(`${at}: published (${r.published}) is after the deadline (${r.deadline})`)
    for (const lang of ['fr', 'en'] as const) {
      const t = r?.[lang]
      if (!t || typeof t !== 'object') { problems.push(`${at}: the ${lang} block (title, field, description, location) is missing`); continue }
      for (const key of ['title', 'field', 'description', 'location'] as const) {
        if (!hasText(t[key])) problems.push(`${at}: ${lang}.${key} is required`)
      }
    }
  })
  return problems
}
