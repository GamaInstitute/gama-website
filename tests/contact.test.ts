// The contact form intake (functions/_lib/contact.ts) through its interface, with fake Turnstile
// and mailer, and the subject labels it shares with the form (common.json contact_form.subjects).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { handleContact, type ContactDeps, type ContactEmail } from '../functions/_lib/contact.ts'
import { ContactSubject } from '../src/types/contact.ts'
import { LANGS } from '../src/types/lang.ts'

const common = (lang: string) => JSON.parse(fs.readFileSync(new URL(`../src/i18n/locales/${lang}/common.json`, import.meta.url), 'utf8'))
const labels = common('fr').contact_form.subjects

function fakes(o: { turnstile?: boolean; sendError?: unknown } = {}) {
  const sent: ContactEmail[] = [], checks: { token: string; ip: string }[] = []
  const deps: ContactDeps = {
    verifyTurnstile: async (token, ip) => { checks.push({ token, ip }); return o.turnstile ?? true },
    send: async email => { sent.push(email); return { error: o.sendError ?? null } },
  }
  return { deps, sent, checks }
}
const OK = { firstName: 'Ada <i>', lastName: 'L"', email: 'ada@x.org', subject: 'press', message: 'Hello & <b>bye</b>', turnstileToken: 'tok' }
const post = (body: unknown) => new Request('https://gamainstitute.ca/api/contact', {
  method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'CF-Connecting-IP': '203.0.113.7' },
})
async function run(body: unknown, o?: Parameters<typeof fakes>[0]) {
  const f = fakes(o)
  const res = await handleContact(post(body), labels, f.deps)
  return { status: res.status, body: await res.json() as any, ...f }
}

test('every contact subject has a label in both languages', () => {
  for (const lang of LANGS) {
    const s = common(lang).contact_form.subjects
    assert.deepEqual(Object.keys(s).sort(), [...ContactSubject.options].sort(), lang)
    for (const k of ContactSubject.options) assert.ok(s[k]?.trim(), `${lang}: ${k}`)
  }
})

test('a valid message is emailed reply-to the sender, under its French subject label, escaped', async () => {
  const r = await run(OK)
  assert.deepEqual([r.status, r.body], [200, { ok: true }])
  assert.deepEqual(r.checks, [{ token: 'tok', ip: '203.0.113.7' }])
  const [e] = r.sent
  assert.equal(e.replyTo, 'ada@x.org')
  assert.equal(e.subject, '[Gama Institute] Presse & Médias — Ada <i> L"')
  assert.ok(e.html.includes('Ada &lt;i&gt; L&quot;') && e.html.includes('Hello &amp; &lt;b&gt;bye&lt;/b&gt;'))
  assert.ok(!e.html.includes('<b>bye'))
})

test('each failure answers its error code, and nothing is sent', async () => {
  const cases: [unknown, Parameters<typeof fakes>[0], number, string][] = [
    ['not json', {}, 400, 'invalid_json'],
    [{ ...OK, email: 'nope' }, {}, 422, 'validation_failed'],
    [{ ...OK, subject: 'spam' }, {}, 422, 'validation_failed'],
    [{ ...OK, turnstileToken: '' }, {}, 422, 'validation_failed'],
    [OK, { turnstile: false }, 403, 'turnstile_failed'],
  ]
  for (const [body, o, status, error] of cases) {
    const r = await run(body, o)
    assert.deepEqual([r.status, r.body.error], [status, error], JSON.stringify(body))
    assert.equal(r.sent.length, 0)
  }
  // Turnstile is checked only once the fields are valid
  assert.equal((await run({ ...OK, email: 'nope' })).checks.length, 0)
})

test('a mailer error answers 500 email_failed', async () => {
  const orig = console.error; console.error = () => {}
  try {
    const r = await run(OK, { sendError: { message: 'down' } })
    assert.deepEqual([r.status, r.body], [500, { error: 'email_failed' }])
  } finally { console.error = orig }
})
