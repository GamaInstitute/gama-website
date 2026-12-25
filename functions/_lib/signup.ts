// The newsletter signup: POST /api/newsletter. Checks the form (readJsonForm), then registers
// the address as a Resend Contact in the newsletter segment and sends the welcome email.
// Resend comes in as SignupDeps (signupDeps in functions/api/newsletter.ts, fakes in
// tests/signup.test.ts). D-3.
import { z } from 'zod'
import { json } from './email.ts'
import { readJsonForm } from './jsonForm.ts'
import type { TurnstileCheck } from './turnstile.ts'

export const signupSchema = z.object({
  email: z.string().email().max(254),
  turnstileToken: z.string().min(1),
})

/** What Resend knows of the address: null when unknown, or when the lookup failed. */
export type KnownContact = { unsubscribed: boolean } | null

/**
 * What a signup does, from what Resend knows of the address:
 * - `join-segment`: already subscribed. Only joins the newsletter segment (subscribed before it
 *   existed); no second welcome email.
 * - `resubscribe`: had unsubscribed. This form is a new, explicit request: subscribe them again,
 *   join the segment, welcome email.
 * - `create`: unknown (or the lookup failed): a new contact in the segment, welcome email.
 */
export type SignupAction = 'join-segment' | 'resubscribe' | 'create'
export const signupAction = (known: KnownContact): SignupAction =>
  !known ? 'create' : known.unsubscribed ? 'resubscribe' : 'join-segment'

export type SignupDeps = {
  verifyTurnstile: TurnstileCheck
  findContact(email: string): Promise<KnownContact>
  /** A new contact, already in the newsletter segment */
  createContact(email: string): Promise<{ error: unknown }>
  resubscribe(email: string): Promise<{ error: unknown }>
  /** Logs a failure (already a member, say), never fails the signup */
  addToSegment(email: string): Promise<void>
  /** Logs a failure, never fails the signup */
  sendWelcome(email: string): Promise<void>
  /** Work to finish after the response (the Function's waitUntil) */
  afterResponse(work: Promise<unknown>): void
}

/**
 * Every successful case answers the same `{ ok: true }`, so the form never reveals whether an
 * address is already on the list. A contact that can't be created or resubscribed: 500 subscribe_failed.
 */
export async function handleSignup(request: Request, deps: SignupDeps): Promise<Response> {
  const form = await readJsonForm(request, signupSchema, deps.verifyTurnstile)
  if (form.response) return form.response
  const { email } = form.data

  const action = signupAction(await deps.findContact(email))
  if (action === 'join-segment') {
    await deps.addToSegment(email)
    return json({ ok: true })
  }

  const { error } = action === 'resubscribe' ? await deps.resubscribe(email) : await deps.createContact(email)
  if (error) {
    console.error('[newsletter] Resend error', error)
    return json({ error: 'subscribe_failed' }, 500)
  }
  if (action === 'resubscribe') await deps.addToSegment(email)

  // After the response: a slow or failed welcome email never fails the signup
  deps.afterResponse(deps.sendWelcome(email))
  return json({ ok: true })
}
