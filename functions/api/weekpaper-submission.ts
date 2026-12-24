// POST /api/weekpaper-submission: a WeekPaper presentation, emailed to the editorial inbox
// with the slides and photo attached. The checks and the sending live in functions/_lib/submission.ts.
import { weekpaperSubmissionSchema, WEEKPAPER_FILES } from '../../src/types/weekpaperSubmission.ts'
import { submissionEndpoint, type SubmissionSpec } from '../_lib/submission.ts'
import { esc, link, mailto } from '../_lib/email.ts'

// French labels of PUBLISH_OPTIONS, for the editorial team
const PUBLISH_LABEL: Record<string, string> = {
  'yt-li': 'YouTube et LinkedIn',
  'yt':    'YouTube seulement',
}

export const weekpaperSubmission: SubmissionSpec<typeof weekpaperSubmissionSchema> = {
  name: 'weekpaper-submission',
  schema: weekpaperSubmissionSchema,
  files: WEEKPAPER_FILES,
  email: d => ({
    subject: `[Gama Institute] WeekPaper | ${d.name} | ${d.paperTitle}`,
    title: 'Nouvelle présentation WeekPaper soumise',
    replyTo: d.email,
    replyName: d.name,
    rows: [
      ['Présentateur', `${esc(d.name)}<br>${mailto(d.email)}`],
      ['Établissement', esc(d.institution)],
      ['LinkedIn', link(d.linkedin)],
      ['Biographie', esc(d.bio)],
      ['Article', esc(d.paperTitle)],
      ['Auteurs', esc(d.paperAuthors)],
      ["Lien de l'article", link(d.paperUrl)],
      ['Vidéo', link(d.videoUrl)],
      ['Titre YouTube', esc(d.ytTitle)],
      ['Description YouTube', esc(d.ytDescription)],
      ['Publication', esc(PUBLISH_LABEL[d.publish] ?? d.publish)],
      ['Déclaration IA', esc(d.aiDisclosure)],
    ],
  }),
}

export const onRequestPost = submissionEndpoint(weekpaperSubmission)
