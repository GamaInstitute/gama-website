// The team, by section, for both languages: the catalogue module of team.json (beside this file).
// One record per person in a section: the language-neutral facts once (name, photo, LinkedIn,
// affiliation), and a `fr`/`en` block for the role, the bio, and the affiliation when its name
// is translated ("Université Concordia" / "Concordia University"). The section headings stay
// in the `team` locale namespace. Import-free apart from shared types, erasable TypeScript only.
import type { Lang } from '../../types/lang.ts'
import { hasText, assertNoProblems } from '../checks.ts'

export const TEAM_SECTIONS = ['leadership', 'instructors', 'staff', 'researchers', 'contributors'] as const
export type TeamSection = typeof TEAM_SECTIONS[number]

type MemberText = { role: string; bio?: string; affiliation?: string }

/** One entry of team.json */
export type MemberRecord = {
  name: string
  /** University or organization under the name, when it's the same in both languages */
  affiliation?: string
  /** A site path (/team/x.webp, through publicUrl) or an https URL; none: an initials avatar */
  photo?: string
  /** CSS object-position of the photo, e.g. "50% 20%" */
  photoPosition?: string
  linkedin?: string
  fr: MemberText
  en: MemberText
}

/** A member as the page shows them, in one language */
export type Member = {
  name: string
  role: string
  bio?: string
  affiliation?: string
  photo?: string
  photoPosition?: string
  linkedin?: string
}

export type TeamCatalogue = {
  /** The section's members, in the file's order */
  section(section: TeamSection, lang: Lang): Member[]
  /** How many different people the sections list (someone in two sections counts once) */
  headcount(sections: readonly TeamSection[]): number
}

export function loadTeam(data: unknown): TeamCatalogue {
  assertNoProblems('team.json', teamProblems(data))
  const sections = data as Record<TeamSection, MemberRecord[]>
  return {
    section: (section, lang) => sections[section].map(({ fr, en, ...facts }) => {
      const text = lang === 'en' ? en : fr
      return { ...facts, ...text, affiliation: text.affiliation ?? facts.affiliation }
    }),
    headcount: list => new Set(list.flatMap(section => sections[section].map(m => m.name))).size,
  }
}

const isHttps = (v: unknown) => typeof v === 'string' && /^https:\/\/\S+$/.test(v)

/** Every problem in the file, one line each; empty when it's valid. */
export function teamProblems(data: unknown): string[] {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return ['must be an object with one array per section']
  const problems: string[] = []
  const sections = data as Record<string, unknown>
  for (const key of Object.keys(sections)) {
    if (!(TEAM_SECTIONS as readonly string[]).includes(key)) problems.push(`unknown section "${key}" (sections: ${TEAM_SECTIONS.join(', ')})`)
  }
  for (const section of TEAM_SECTIONS) {
    const members = sections[section]
    if (!Array.isArray(members)) { problems.push(`${section}: must be an array of members`); continue }
    const names = new Set<string>()
    members.forEach((m: Partial<MemberRecord>, i) => {
      const at = `${section} #${i}${typeof m?.name === 'string' ? ` (${m.name})` : ''}`
      if (!hasText(m?.name)) problems.push(`${at}: name is required`)
      else if (names.has(m.name)) problems.push(`${at}: listed twice in this section`)
      else names.add(m.name)
      if (m.photo !== undefined && !(typeof m.photo === 'string' && (m.photo.startsWith('/') || isHttps(m.photo)))) problems.push(`${at}: photo must be a site path (/team/x.webp) or an https URL`)
      if (m.linkedin !== undefined && !isHttps(m.linkedin)) problems.push(`${at}: linkedin must be an https URL`)
      if (m.affiliation !== undefined && !hasText(m.affiliation)) problems.push(`${at}: affiliation, when given, must not be empty`)
      for (const lang of ['fr', 'en'] as const) {
        const t = m[lang]
        if (!t || typeof t !== 'object') { problems.push(`${at}: the ${lang} block (role, bio) is missing`); continue }
        if (!hasText(t.role)) problems.push(`${at}: ${lang}.role is required`)
        if (t.affiliation !== undefined && m.affiliation !== undefined) problems.push(`${at}: affiliation is given for both languages and in ${lang}: keep one`)
      }
      if ((m.fr?.affiliation === undefined) !== (m.en?.affiliation === undefined)) problems.push(`${at}: a translated affiliation needs both fr.affiliation and en.affiliation`)
    })
  }
  return problems
}
