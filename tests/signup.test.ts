// The newsletter signup (functions/_lib/signup.ts): the decision from what Resend knows of the
// address, and the handler through its interface with fake Resend steps.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { handleSignup, signupAction, type SignupDeps, type KnownContact } from '../functions/_lib/signup.ts'

test('what a signup does, from what Resend knows of the address', () => {
  assert.equal(signupAction(null), 'create')
  assert.equal(signupAction({ unsubscribed: true }), 'resubscribe')
  assert.equal(signupAction({ unsubscribed: false }), 'join-segment')
})

function fakes(o: { known?: KnownContact; turnstile?: boolean; writeError?: unknown } = {}) {
  const calls: string[] = [], later: Promise<unknown>[] = []
  const deps: SignupDeps = {
    verifyTurnstile: async () => { calls.push('turnstile'); return o.turnstile ?? true },
    findContact: async e => { calls.push(`find ${e}`); return o.known ?? null },
    createContact: async e => { calls.push(`create ${e}`); return { error: o.writeError ?? null } },
    resubscribe: async e => { calls.push(`resubscribe ${e}`); return { error: o.writeError ?? null } },
    addToSegment: async e => { calls.push(`segment ${e}`) },
    sendWelcome: async e => { calls.push(`welcome ${e}`) },
    afterResponse: w => { calls.push('(after response)'); later.push(w) },
  }
  return { deps, calls, later }
}
const post = (body: unknown) => new Request('https://gamainstitute.ca/api/newsletter', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) })
const OK = { email: 'ada@x.org', turnstileToken: 'tok' }
async function run(body: unknown, o?: Parameters<typeof fakes>[0]) {
  const f = fakes(o)
  const orig = console.error; console.error = () => {}
  try {
    const res = await handleSignup(post(body), f.deps)
    await Promise.all(f.later)
    return { status: res.status, body: await res.json() as any, calls: f.calls }
  } finally { console.error = orig }
}

test('every successful case answers the same, so the form never reveals who is on the list', async () => {
  const unknown = await run(OK)
  assert.deepEqual(unknown.calls, ['turnstile', 'find ada@x.org', 'create ada@x.org', 'welcome ada@x.org', '(after response)'])
  const back = await run(OK, { known: { unsubscribed: true } })
  assert.deepEqual(back.calls, ['turnstile', 'find ada@x.org', 'resubscribe ada@x.org', 'segment ada@x.org', 'welcome ada@x.org', '(after response)'])
  const already = await run(OK, { known: { unsubscribed: false } })
  assert.deepEqual(already.calls, ['turnstile', 'find ada@x.org', 'segment ada@x.org'], 'no second welcome email')
  for (const r of [unknown, back, already]) assert.deepEqual([r.status, r.body], [200, { ok: true }])
})

test('a contact that cannot be created or resubscribed answers 500, with no welcome email', async () => {
  for (const known of [null, { unsubscribed: true }]) {
    const r = await run(OK, { known, writeError: { message: 'bad' } })
    assert.deepEqual([r.status, r.body], [500, { error: 'subscribe_failed' }])
    assert.ok(!r.calls.some(c => c.startsWith('welcome') || c.startsWith('segment')))
  }
})

test('a bad form never reaches Resend', async () => {
  for (const [body, o, status, error] of [
    ['not json', {}, 400, 'invalid_json'],
    [{ email: 'nope', turnstileToken: 'tok' }, {}, 422, 'validation_failed'],
    [{ email: 'ada@x.org' }, {}, 422, 'validation_failed'],
    [OK, { turnstile: false }, 403, 'turnstile_failed'],
  ] as const) {
    const r = await run(body, o)
    assert.deepEqual([r.status, r.body.error], [status, error])
    assert.ok(!r.calls.some(c => c.startsWith('find')))
  }
})
