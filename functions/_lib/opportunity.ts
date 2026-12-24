// The "Share an opportunity" submission: its SubmissionSpec, given the French category labels
// (from the opportunities locale namespace, read by functions/api/opportunity.ts). No files.
import { opportunitySchema } from '../../src/types/opportunity.ts'
import type { OpportunityCategory } from '../../src/content/opportunities/opportunities.ts'
import type { SubmissionSpec } from './submission.ts'
import { esc, link, mailto } from './email.ts'

export type CategoryLabels = Record<OpportunityCategory, string>

/** The tag label of each category, from the `categories` block of an opportunities locale file */
export function categoryLabels(categories: Record<string, { tag: string }>): CategoryLabels {
  return Object.fromEntries(Object.entries(categories).map(([key, label]) => [key, label.tag])) as CategoryLabels
}

export function opportunitySubmission(categories: CategoryLabels): SubmissionSpec<typeof opportunitySchema> {
  // An optional field left empty
  const orNotGiven = (v: string, html = esc(v)) => v ? html : 'Non précisé'
  return {
    name: 'opportunity',
    schema: opportunitySchema,
    files: [],
    email: d => ({
      subject: `[Gama Institute] Opportunité | ${d.organization} | ${d.title}`,
      title: 'Nouvelle opportunité partagée',
      replyTo: d.email,
      replyName: d.email,
      rows: [
        ['Partagée par', mailto(d.email)],
        ['Titre', esc(d.title)],
        ['Organisation', esc(d.organization)],
        ['Catégorie', orNotGiven(d.category && categories[d.category])],
        ['Domaine', orNotGiven(d.field)],
        ['Lieu', orNotGiven(d.location)],
        ['Date limite', d.deadline ? esc(d.deadline) : 'Non précisée'],
        ['Lien', link(d.url)],
        ['Description', orNotGiven(d.description)],
      ],
    }),
  }
}
