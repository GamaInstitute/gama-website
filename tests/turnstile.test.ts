// verifyTurnstile (functions/_lib/turnstile.ts): only a valid answer from Cloudflare passes.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { verifyTurnstile } from '../functions/_lib/turnstile.ts'

async function withFetch(answer: () => Promise<Response>, run: () => Promise<void>) {
  const f = globalThis.fetch, e = console.error
  globalThis.fetch = (async () => answer()) as typeof fetch
  console.error = () => {}
  try { await run() } finally { globalThis.fetch = f; console.error = e }
}
const reply = (status: number, body: string) => async () => new Response(body, { status })

test('a valid token passes, anything else fails without throwing', async () => {
  const cases: [string, () => Promise<Response>, boolean][] = [
    ['valid', reply(200, '{"success":true}'), true],
    ['rejected', reply(200, '{"success":false,"error-codes":["invalid-input-response"]}'), false],
    ['HTTP error', reply(500, 'oops'), false],
    ['not JSON', reply(200, '<html>'), false],
    ['success not a boolean', reply(200, '{"success":"yes"}'), false],
    ['unreachable', async () => { throw new TypeError('fetch failed') }, false],
  ]
  for (const [name, answer, expected] of cases) {
    await withFetch(answer, async () => assert.equal(await verifyTurnstile('tok', 'secret', '1.2.3.4'), expected, name))
  }
})
