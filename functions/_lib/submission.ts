// Submission intake: everything POST /api/research-summary and POST /api/weekpaper-submission
// do, in one place. A Function only declares its SubmissionSpec (schema, files, email text);
// this module checks the request and emails it with the files attached (D-15).
//
// Order of checks, each with its error code:
//   body too large (413 too_large) → not multipart (400 invalid_form) → text fields against the
//   schema (422 validation_failed + details) → each file slot in order (422 <key>_missing /
//   <key>_invalid) → Turnstile (403 turnstile_failed) → email (500 email_failed) → 200 { ok: true }
//
// Imports carry their .ts extension so tests can load this file with plain Node (tests/).
import { Resend } from 'resend'
import type { PagesFunction } from '@cloudflare/workers-types'
import type { z } from 'zod'
import { fileProblem, maxBodyBytes, type FileSlot } from '../../src/types/submissionFiles.ts'
import { turnstileFor } from './turnstile.ts'
import { esc, json, textField, filePart, toAttachment, row, emailLayout } from './email.ts'

export type SubmissionSpec<S extends z.AnyZodObject> = {
  /** Tag in the logs, e.g. 'research-summary' */
  name: string
  /** Text fields: every key of the schema is read from the multipart body */
  schema: S
  files: readonly FileSlot[]
  /** The notification to the editorial inbox. The "Pièces jointes" row (when the spec has file slots) and the "Consentement" row are added after `rows`. */
  email(data: z.infer<S>): { subject: string; title: string; replyTo: string; replyName: string; rows: [label: string, valueHtml: string][] }
}

export type OutgoingEmail = {
  subject: string
  html: string
  replyTo: string
  attachments: { filename: string; content: string }[]
}

/** What the intake needs from outside: Resend + Turnstile in production (submissionDeps), fakes in tests. */
export type SubmissionDeps = {
  verifyTurnstile(token: string, ip: string): Promise<boolean>
  /** Resolves with an error instead of throwing, like Resend's SDK */
  send(email: OutgoingEmail): Promise<{ error: unknown }>
  now(): Date
}

export interface SubmissionEnv {
  TURNSTILE_SECRET_KEY: string
  CONTACT_EMAIL_TO: string
  // Editorial inbox for submissions (editoriale@gamainstitute.ca); falls back to CONTACT_EMAIL_TO if unset
  EDITORIAL_EMAIL_TO?: string
  CONTACT_EMAIL_FROM: string
  RESEND_API_KEY: string
}

export async function handleSubmission<S extends z.AnyZodObject>(request: Request, spec: SubmissionSpec<S>, deps: SubmissionDeps): Promise<Response> {
  const length = Number(request.headers.get('Content-Length') ?? 0)
  if (length > maxBodyBytes(spec.files)) return json({ error: 'too_large' }, 413)

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return json({ error: 'invalid_form' }, 400)
  }

  const fields = Object.fromEntries(Object.keys(spec.schema.shape).map(key => [key, textField(form, key)]))
  const parsed = spec.schema.safeParse(fields)
  if (!parsed.success) return json({ error: 'validation_failed', details: parsed.error.flatten() }, 422)

  const files: File[] = []
  for (const slot of spec.files) {
    const file = filePart(form, slot.key)
    const problem = fileProblem(slot, file)
    if (problem) return json({ error: `${slot.key}_${problem === 'missing' ? 'missing' : 'invalid'}` }, 422)
    if (file) files.push(file)
  }

  const token = textField(form, 'turnstileToken')
  if (!token || !(await deps.verifyTurnstile(token, request.headers.get('CF-Connecting-IP') ?? ''))) {
    return json({ error: 'turnstile_failed' }, 403)
  }

  const attachments = await Promise.all(files.map(toAttachment))
  const e = spec.email(parsed.data)
  const rows = [
    ...e.rows,
    ...(spec.files.length ? [['Pièces jointes', attachments.map(a => esc(a.filename)).join('<br>')]] : []),
    ['Consentement', `Conditions et publication acceptées le ${deps.now().toISOString()}`],
  ].map(([label, value]) => row(label, value)).join('')

  const { error } = await deps.send({
    subject: e.subject.slice(0, 200),
    html: emailLayout(e.title, rows, e.replyName),
    replyTo: e.replyTo,
    attachments,
  })
  if (error) {
    console.error(`[${spec.name}] Resend error`, error)
    return json({ error: 'email_failed' }, 500)
  }
  return json({ ok: true })
}

/** The production adapter: Turnstile siteverify, and Resend to the editorial inbox. */
export function submissionDeps(env: SubmissionEnv): SubmissionDeps {
  const resend = new Resend(env.RESEND_API_KEY)
  return {
    verifyTurnstile: turnstileFor(env),
    send: email => resend.emails.send({
      from: env.CONTACT_EMAIL_FROM,
      to: [env.EDITORIAL_EMAIL_TO || env.CONTACT_EMAIL_TO],
      ...email,
    }),
    now: () => new Date(),
  }
}

/** A Function's onRequestPost for a spec. */
export function submissionEndpoint<S extends z.AnyZodObject>(spec: SubmissionSpec<S>): PagesFunction<SubmissionEnv> {
  return ({ request, env }) => handleSubmission(request, spec, submissionDeps(env))
}
