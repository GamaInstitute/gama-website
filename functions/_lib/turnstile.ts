// Server-side Turnstile check (siteverify), shared by every Function that takes a form.
// Imports carry their .ts extension so tests can load the Functions' modules with plain Node.

interface TurnstileResponse {
  success: boolean
  'error-codes'?: string[]
}

/** Checks one token with a site's secret; the check itself, for SubmissionDeps & co. */
export type TurnstileCheck = (token: string, ip: string) => Promise<boolean>

/**
 * True only when Cloudflare answers that the token is valid. A network error, an HTTP error or
 * an unreadable answer counts as a failed check (403 turnstile_failed), never as a pass and
 * never as an uncaught exception.
 */
export async function verifyTurnstile(token: string, secret: string, ip: string): Promise<boolean> {
  const body = new FormData()
  body.append('secret', secret)
  body.append('response', token)
  body.append('remoteip', ip)
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body })
    if (!res.ok) {
      console.error('[turnstile] siteverify answered', res.status)
      return false
    }
    const data = await res.json() as TurnstileResponse
    if (!data.success && data['error-codes']?.length) console.error('[turnstile] rejected', data['error-codes'].join(', '))
    return data.success === true
  } catch (e) {
    console.error('[turnstile] siteverify unreachable', e)
    return false
  }
}

/** The production check for a Function's environment */
export const turnstileFor = (env: { TURNSTILE_SECRET_KEY: string }): TurnstileCheck =>
  (token, ip) => verifyTurnstile(token, env.TURNSTILE_SECRET_KEY, ip)
