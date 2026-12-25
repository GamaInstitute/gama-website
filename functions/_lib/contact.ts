// The contact form: POST /api/contact. Checks the form (readJsonForm) and emails it to the
// contact inbox, reply-to the sender. Resend and Turnstile come in as ContactDeps
// (contactDeps in production, fakes in tests/contact.test.ts).
import { Resend } from 'resend'
import { contactSchema, type ContactPayload, type ContactSubjectLabels } from '../../src/types/contact.ts'
import { turnstileFor, type TurnstileCheck } from './turnstile.ts'
import { readJsonForm } from './jsonForm.ts'
import { esc, json, row, mailto, emailLayout } from './email.ts'

export type ContactEmail = { subject: string; html: string; replyTo: string }

export type ContactDeps = {
  verifyTurnstile: TurnstileCheck
  /** Resolves with an error instead of throwing, like Resend's SDK */
  send(email: ContactEmail): Promise<{ error: unknown }>
}

export interface ContactEnv {
  TURNSTILE_SECRET_KEY: string
  CONTACT_EMAIL_TO: string
  CONTACT_EMAIL_FROM: string
  RESEND_API_KEY: string
}

/** The notification to the contact inbox. `labels`: the French subject labels (common.json contact_form.subjects). */
export function contactEmail(data: ContactPayload, labels: ContactSubjectLabels): ContactEmail {
  const name = `${data.firstName} ${data.lastName}`
  const label = labels[data.subject]
  const rows = [
    row('De', `${esc(name)}<br>${mailto(data.email)}`),
    row('Sujet', esc(label)),
    row('Message', esc(data.message)),
  ].join('')
  return {
    subject: `[Gama Institute] ${label} — ${name}`,
    html: emailLayout('Nouveau message de contact', rows, name),
    replyTo: data.email,
  }
}

export async function handleContact(request: Request, labels: ContactSubjectLabels, deps: ContactDeps): Promise<Response> {
  const form = await readJsonForm(request, contactSchema, deps.verifyTurnstile)
  if (form.response) return form.response
  const { error } = await deps.send(contactEmail(form.data, labels))
  if (error) {
    console.error('[contact] Resend error', error)
    return json({ error: 'email_failed' }, 500)
  }
  return json({ ok: true })
}

/** The production adapter: Turnstile siteverify, and Resend to CONTACT_EMAIL_TO. */
export function contactDeps(env: ContactEnv): ContactDeps {
  const resend = new Resend(env.RESEND_API_KEY)
  return {
    verifyTurnstile: turnstileFor(env),
    send: email => resend.emails.send({ from: env.CONTACT_EMAIL_FROM, to: [env.CONTACT_EMAIL_TO], ...email }),
  }
}
