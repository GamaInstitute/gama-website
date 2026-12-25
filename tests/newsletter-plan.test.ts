// planSend (scripts/newsletter-plan.ts): every decision of scripts/newsletter.mjs, with a fixed
// clock and the frozen content of tests/fixtures (featured episode: n 10, aired 2026-12-10).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { planSend, previousMonth, MAX_EPISODE_AGE_DAYS, USAGE, type SendRequest } from '../scripts/newsletter-plan.ts'
import { loadContent } from '../functions/_lib/newsletter.ts'

const content = loadContent(JSON.parse(fs.readFileSync(new URL('./fixtures/newsletter-content.json', import.meta.url), 'utf8')))
const SECRETS = { RESEND_API_KEY: 're_x', NEWSLETTER_FROM: 'Gama <n@x>' }
const AIRED = '2026-12-10T00:00:00Z'
const daysAfterAiring = (d: number) => new Date(Date.parse(AIRED) + d * 86_400_000)

function plan(argv: string, o: Partial<SendRequest> = {}) {
  return planSend({
    argv: argv.split(' ').filter(Boolean),
    env: SECRETS,
    now: daysAfterAiring(1),
    content,
    recapImageExists: month => month === '2026-11',
    ...o,
  })
}
const refused = (p: ReturnType<typeof plan>, message: string | RegExp) => {
  assert.equal(p.action, 'refuse')
  assert.match((p as { message: string }).message, typeof message === 'string' ? new RegExp(message.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) : message)
}

test('the Thursday alert goes out for a new episode, as a Broadcast to production links, 1 hour ahead', () => {
  const p = plan('alert')
  assert.equal(p.action, 'send')
  if (p.action !== 'send') return
  assert.equal(p.mode, 'broadcast')
  assert.equal(p.siteUrl, 'https://gamainstitute.ca')
  assert.equal(p.scheduledAt, 'in 1 hour')
  assert.equal(p.from, 'Gama <n@x>')
  assert.equal(p.imagesMustBeOnline, true)
})

test(`an episode older than ${MAX_EPISODE_AGE_DAYS} days, or more than a day ahead, sends no alert unless forced`, () => {
  assert.equal(plan('alert', { now: daysAfterAiring(MAX_EPISODE_AGE_DAYS) }).action, 'send')
  assert.equal(plan('alert', { now: daysAfterAiring(MAX_EPISODE_AGE_DAYS + 0.1) }).action, 'skip')
  assert.equal(plan('alert', { now: daysAfterAiring(-1) }).action, 'send')
  assert.equal(plan('alert', { now: daysAfterAiring(-1.1) }).action, 'skip')
  assert.equal(plan('alert --force', { now: daysAfterAiring(30) }).action, 'send')
  // Test and dry runs don't care about the date
  assert.equal(plan('alert --test=a@x.org', { now: daysAfterAiring(30) }).action, 'send')
  assert.equal(plan('alert --dry-run', { now: daysAfterAiring(30) }).action, 'send')
})

test('an empty --test= is refused, never turned into a send to everyone', () => {
  refused(plan('alert --test='), '--test needs an address')
  refused(plan('alert --test=  '), '--test needs an address')
})

test('subscribers only ever get production links', () => {
  refused(plan('alert --env=staging'), 'must use production links')
  refused(plan('alert', { env: { ...SECRETS, SITE_URL: 'https://preview.pages.dev' } }), 'must use production links')
  const t = plan('alert --env=staging --test=a@x.org')
  assert.equal(t.action === 'send' && t.siteUrl, 'https://gamainstitute.github.io/gama-website')
  const d = plan('alert --dry-run', { env: { SITE_URL: 'http://localhost:8788/' } })
  assert.equal(d.action === 'send' && d.siteUrl, 'http://localhost:8788')
  refused(plan('alert --env=foo'), '--env must be one of: production, staging')
})

test('unknown command → usage', () => {
  refused(plan('bogus'), USAGE)
  refused(plan(''), USAGE)
})

test('recap: last month by default, its images and episodes must exist', () => {
  const p = plan('recap', { now: new Date('2026-12-02T12:00:00Z') })
  assert.deepEqual(p.action === 'send' && p.recap, { month: '2026-11' })
  refused(plan('recap', { now: new Date('2026-11-02T12:00:00Z') }), 'Missing public/email/recap/2026-10-fr.jpg')
  refused(plan('recap --recap=2026-1'), '--recap must look like 2026-10')
  refused(plan('alert --recap=2026-11'), '--recap only applies to recap and welcome-existing')
  refused(plan('recap --recap=2026-08', { recapImageExists: () => true }), 'No WeekPaper episode dated 2026-08')
  assert.equal(previousMonth(new Date('2027-01-15T00:00:00Z')), '2026-12')
})

test('welcome-existing: no recap unless asked, scheduled 10 minutes ahead', () => {
  const p = plan('welcome-existing')
  assert.ok(p.action === 'send' && !p.recap && p.scheduledAt === 'in 10 minutes')
  const r = plan('welcome-existing --recap=2026-11')
  assert.deepEqual(r.action === 'send' && r.recap, { month: '2026-11' })
  const s = plan('welcome-existing', { env: { ...SECRETS, SEND_AT: '2026-12-25T09:00:00Z' } })
  assert.equal(s.action === 'send' && s.scheduledAt, '2026-12-25T09:00:00Z')
})

test('secrets: a dry run needs none; otherwise refused, or skipped quietly for the deploy job', () => {
  assert.equal(plan('alert --dry-run', { env: {} }).action, 'send')
  refused(plan('alert', { env: {} }), 'Missing environment variables: RESEND_API_KEY, NEWSLETTER_FROM')
  const s = plan('alert --skip-if-unconfigured', { env: {} })
  assert.equal(s.action, 'skip')
  assert.match((s as { message: string }).message, /not configured/)
})

test('a test send goes to one address, and missing images only warn', () => {
  const p = plan('recap --test=a@x.org', { now: new Date('2026-12-02T00:00:00Z'), env: { ...SECRETS, NEWSLETTER_REPLY_TO: 'r@x' } })
  assert.ok(p.action === 'send')
  if (p.action !== 'send') return
  assert.equal(p.mode, 'test')
  assert.equal(p.testTo, 'a@x.org')
  assert.equal(p.replyTo, 'r@x')
  assert.equal(p.imagesMustBeOnline, false)
})
