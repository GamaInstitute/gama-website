// POST /api/research-summary: a Research Summary submission, emailed to the editorial inbox
// with the files attached. The checks and the sending live in functions/_lib/submission.ts.
import { researchSummarySchema, RESEARCH_SUMMARY_FILES } from '../../src/types/researchSummary.ts'
import { submissionEndpoint, type SubmissionSpec } from '../_lib/submission.ts'
import { esc, link, mailto } from '../_lib/email.ts'

export const researchSummarySubmission: SubmissionSpec<typeof researchSummarySchema> = {
  name: 'research-summary',
  schema: researchSummarySchema,
  files: RESEARCH_SUMMARY_FILES,
  email: d => ({
    subject: `[Gama Institute] Research Summary | ${d.name} | ${d.paperTitle}`,
    title: 'Nouveau Research Summary soumis',
    replyTo: d.email,
    replyName: d.name,
    rows: [
      ['Contributeur', `${esc(d.name)}<br>${mailto(d.email)}`],
      ['Établissement', esc(d.institution)],
      ['LinkedIn', link(d.linkedin)],
      ['Biographie', esc(d.bio)],
      ['Papier original', esc(d.paperTitle)],
      ['Lien du papier', link(d.paperUrl)],
      ['Déclaration IA', esc(d.aiDisclosure)],
    ],
  }),
}

export const onRequestPost = submissionEndpoint(researchSummarySubmission)
