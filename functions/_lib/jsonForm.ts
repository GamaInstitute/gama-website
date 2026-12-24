// Intake of a JSON form with a Turnstile token: POST /api/contact and POST /api/newsletter.
// (The multipart submission forms have their own, functions/_lib/submission.ts.)
//
// Order of checks, each with its error code:
//   not JSON (400 invalid_json) → fields against the schema (422 validation_failed + details)
//   → Turnstile (403 turnstile_failed) → the form's own handling
import type { z } from 'zod'
import { json } from './email.ts'
import type { TurnstileCheck } from './turnstile.ts'

export type JsonForm<T> = { data: T; response?: undefined } | { data?: undefined; response: Response }

/** The checked fields, or the error response to send back as is. */
export async function readJsonForm<S extends z.ZodType<{ turnstileToken: string }>>(request: Request, schema: S, verifyTurnstile: TurnstileCheck): Promise<JsonForm<z.infer<S>>> {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return { response: json({ error: 'invalid_json' }, 400) }
  }
  const parsed = schema.safeParse(body)
  if (!parsed.success) return { response: json({ error: 'validation_failed', details: parsed.error.flatten() }, 422) }
  const data = parsed.data as z.infer<S>
  if (!(await verifyTurnstile(data.turnstileToken, request.headers.get('CF-Connecting-IP') ?? ''))) {
    return { response: json({ error: 'turnstile_failed' }, 403) }
  }
  return { data }
}
