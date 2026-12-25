// Submission intake (functions/_lib/submission.ts), through its interface, with fake
// Turnstile and mailer adapters. Uses the real specs of both Functions.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { handleSubmission, type SubmissionDeps, type OutgoingEmail } from '../functions/_lib/submission.ts'
import { researchSummarySubmission } from '../functions/api/research-summary.ts'
import { weekpaperSubmission } from '../functions/api/weekpaper-submission.ts'
import fs from 'node:fs'
import { opportunitySubmission as makeOpportunitySubmission, categoryLabels } from '../functions/_lib/opportunity.ts'
import { fileProblem, maxBodyBytes } from '../src/types/submissionFiles.ts'
import { RESEARCH_SUMMARY_FILES } from '../src/types/researchSummary.ts'
import { WEEKPAPER_FILES } from '../src/types/weekpaperSubmission.ts'

const NOW = new Date('2026-12-24T10:00:00.000Z')
function fakes(o: { turnstile?: boolean; sendError?: unknown } = {}) {
  const sent: OutgoingEmail[] = [], tokens: string[] = []
  const deps: SubmissionDeps = {
    verifyTurnstile: async token => { tokens.push(token); return o.turnstile ?? true },
    send: async email => { sent.push(email); return { error: o.sendError ?? null } },
    now: () => NOW,
  }
  return { deps, sent, tokens }
}
const file = (name: string, type: string, size = 10) => new File([new Uint8Array(size).fill(65)], name, { type })
const pdf = () => file('s.pdf', 'application/pdf'), jpg = () => file('me.jpg', 'image/jpeg'), pptx = () => file('d.pptx', '')
const RS = { name: 'Ada <b>L</b>', email: 'ada@x.org', institution: 'ÉTS', linkedin: '', bio: 'Bio', paperTitle: 'Paper', paperUrl: 'https://arxiv.org/1', aiDisclosure: 'None', consent: 'true', turnstileToken: 'tok' }
const WP = { name: 'Bob', email: 'bob@x.org', institution: '', linkedin: '', bio: 'Bio', paperTitle: 'P', paperAuthors: 'A', paperUrl: 'https://arxiv.org/2', videoUrl: 'https://drive.google.com/v', ytTitle: 'YT', ytDescription: 'D', publish: 'yt', aiDisclosure: 'None', consent: 'true', turnstileToken: 'tok' }
// The spec as functions/api/opportunity.ts builds it, from the French category labels
const frCategories = JSON.parse(fs.readFileSync(new URL('../src/i18n/locales/fr/opportunities.json', import.meta.url), 'utf8')).categories
const opportunitySubmission = makeOpportunitySubmission(categoryLabels(frCategories))
const OP = { title: 'PhD <i>AI</i>', organization: 'Mila', location: 'Montréal, Canada', category: 'postdoc', field: 'Responsible AI', deadline: '2027-03-01', url: 'https://mila.quebec/offer', description: 'Funded & open', email: 'prof@mila.quebec', consent: 'true', turnstileToken: 'tok' }
function post(fields: Record<string, string>, files: Record<string, File> = {}) {
  const f = new FormData()
  for (const [k, v] of Object.entries(fields)) f.append(k, v)
  for (const [k, v] of Object.entries(files)) f.append(k, v)
  return new Request('https://gamainstitute.ca/api/x', { method: 'POST', body: f })
}
async function run(spec: any, req: Request, o?: Parameters<typeof fakes>[0]) {
  const f = fakes(o)
  const res = await handleSubmission(req, spec, f.deps)
  return { status: res.status, body: await res.json() as any, ...f }
}

test('a valid Research Summary is emailed with its files, consent time and escaped fields', async t => {
  const r = await run(researchSummarySubmission, post(RS, { summary: pdf(), photo: jpg() }))
  assert.equal(r.status, 200)
  assert.deepEqual(r.body, { ok: true })
  assert.deepEqual(r.tokens, ['tok'])
  const [email] = r.sent
  assert.deepEqual(email.attachments.map(a => a.filename), ['s.pdf', 'me.jpg'])
  assert.equal(email.replyTo, 'ada@x.org')
  assert.ok(email.html.includes('Ada &lt;b&gt;L&lt;/b&gt;'))
  assert.ok(email.html.includes('acceptées le 2026-12-24T10:00:00.000Z'))
  t.assert.snapshot(email)
})

test('a valid WeekPaper presentation is emailed with slides and photo', async t => {
  const r = await run(weekpaperSubmission, post(WP, { slides: pptx(), photo: jpg() }))
  assert.equal(r.status, 200)
  assert.deepEqual(r.sent[0].attachments.map(a => a.filename), ['d.pptx', 'me.jpg'])
  assert.ok(r.sent[0].html.includes('YouTube seulement'))
  t.assert.snapshot(r.sent[0])
})

test('each refusal has its status and error code, and sends nothing', async () => {
  const big = new Request('https://x/api', { method: 'POST', body: 'x', headers: { 'Content-Length': String(maxBodyBytes(RESEARCH_SUMMARY_FILES) + 1) } })
  const cases: [string, any, Request, number, string, Parameters<typeof fakes>[0]?][] = [
    ['too large', researchSummarySubmission, big, 413, 'too_large'],
    ['not multipart', researchSummarySubmission, new Request('https://x/api', { method: 'POST', body: 'x', headers: { 'content-type': 'text/plain' } }), 400, 'invalid_form'],
    ['http link', researchSummarySubmission, post({ ...RS, paperUrl: 'http://a.b' }, { summary: pdf() }), 422, 'validation_failed'],
    ['no consent', researchSummarySubmission, post({ ...RS, consent: 'false' }, { summary: pdf() }), 422, 'validation_failed'],
    ['summary missing', researchSummarySubmission, post(RS), 422, 'summary_missing'],
    ['summary wrong type', researchSummarySubmission, post(RS, { summary: file('s.txt', 'text/plain') }), 422, 'summary_invalid'],
    ['photo too big', researchSummarySubmission, post(RS, { summary: pdf(), photo: file('p.png', 'image/png', 5 * 1024 * 1024 + 1) }), 422, 'photo_invalid'],
    ['no token', researchSummarySubmission, post({ ...RS, turnstileToken: '' }, { summary: pdf() }), 403, 'turnstile_failed'],
    ['Turnstile says no', researchSummarySubmission, post(RS, { summary: pdf() }), 403, 'turnstile_failed', { turnstile: false }],
    ['slides missing', weekpaperSubmission, post(WP, { photo: jpg() }), 422, 'slides_missing'],
    ['photo required for WeekPaper', weekpaperSubmission, post(WP, { slides: pptx() }), 422, 'photo_missing'],
    ['unknown publish option', weekpaperSubmission, post({ ...WP, publish: 'tiktok' }, { slides: pptx(), photo: jpg() }), 422, 'validation_failed'],
  ]
  for (const [label, spec, req, status, error, o] of cases) {
    const r = await run(spec, req, o)
    assert.equal(r.status, status, label)
    assert.equal(r.body.error, error, label)
    assert.equal(r.sent.length, 0, label)
  }
})

test('a mail failure is reported as email_failed', async () => {
  const orig = console.error; console.error = () => {}
  try {
    const r = await run(researchSummarySubmission, post(RS, { summary: pdf() }), { sendError: { message: 'boom' } })
    assert.equal(r.status, 500)
    assert.equal(r.body.error, 'email_failed')
  } finally { console.error = orig }
})

test('fileProblem: the rules the forms show and the Function enforces', () => {
  const [summary, photo] = RESEARCH_SUMMARY_FILES
  const [, wpPhoto] = WEEKPAPER_FILES
  assert.equal(fileProblem(summary, null), 'missing')
  assert.equal(fileProblem(photo, null), null, 'photo optional for a Research Summary')
  assert.equal(fileProblem(wpPhoto, null), 'missing', 'photo required for WeekPaper')
  assert.equal(fileProblem(summary, file('s.docx', 'application/octet-stream')), null, 'Office file with a generic type, by extension')
  assert.equal(fileProblem(summary, file('s.exe', 'application/octet-stream')), 'type')
  assert.equal(fileProblem(summary, { name: 's.pdf', type: 'application/pdf', size: summary.maxBytes + 1 }), 'size')
  assert.equal(fileProblem(summary, file('s.pdf', 'application/pdf', 0)), 'missing', 'an empty file input counts as no file')
})

test('a shared opportunity is emailed with every field escaped, the consent time and no attachments row', async t => {
  const r = await run(opportunitySubmission, post(OP))
  assert.equal(r.status, 200)
  assert.deepEqual(r.body, { ok: true })
  const [email] = r.sent
  assert.equal(email.replyTo, 'prof@mila.quebec')
  assert.deepEqual(email.attachments, [])
  assert.ok(email.subject.includes('PhD <i>AI</i>'))
  assert.ok(email.html.includes('PhD &lt;i&gt;AI&lt;/i&gt;'))
  assert.ok(email.html.includes('Funded &amp; open'))
  assert.ok(email.html.includes('Postdoctorat'), 'the category label in French for the editors')
  const links = [...email.html.matchAll(/<a href="([^"]+)"/g)].map(m => m[1])
  assert.deepEqual(links, ['mailto:' + OP.email, OP.url], 'the sharer and the offer, linked exactly')
  assert.ok(email.html.includes('acceptées le 2026-12-24T10:00:00.000Z'))
  assert.ok(!email.html.includes('Pièces jointes'))
  t.assert.snapshot(email)
})

test('only the title, organisation, link, email and consent are required to share an opportunity', async () => {
  const r = await run(opportunitySubmission, post({ ...OP, location: '', category: '', field: '', deadline: '', description: '' }))
  assert.equal(r.status, 200)
  assert.ok(r.sent[0].html.includes('Non précisée'), 'an empty deadline reads as not given')
})

test('each refused opportunity has its error code, and sends nothing', async () => {
  const cases: [string, Record<string, string>, number, string, Parameters<typeof fakes>[0]?][] = [
    ['no title', { ...OP, title: ' ' }, 422, 'validation_failed'],
    ['no organisation', { ...OP, organization: '' }, 422, 'validation_failed'],
    ['no link', { ...OP, url: '' }, 422, 'validation_failed'],
    ['http link', { ...OP, url: 'http://mila.quebec' }, 422, 'validation_failed'],
    ['no email', { ...OP, email: '' }, 422, 'validation_failed'],
    ['unknown category', { ...OP, category: 'job' }, 422, 'validation_failed'],
    ['deadline not a date', { ...OP, deadline: 'soon' }, 422, 'validation_failed'],
    ['deadline not a real day', { ...OP, deadline: '2027-13-45' }, 422, 'validation_failed'],
    ['no consent', { ...OP, consent: 'false' }, 422, 'validation_failed'],
    ['Turnstile says no', OP, 403, 'turnstile_failed', { turnstile: false }],
  ]
  for (const [label, fields, status, error, o] of cases) {
    const r = await run(opportunitySubmission, post(fields), o)
    assert.equal(r.status, status, label)
    assert.equal(r.body.error, error, label)
    assert.equal(r.sent.length, 0, label)
  }
})
