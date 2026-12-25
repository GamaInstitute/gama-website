// Sends newsletter emails as Resend Broadcasts to the newsletter audience.
//
//   node scripts/newsletter.mjs alert             Thursday WeekPaper alert for the featured episode
//   node scripts/newsletter.mjs recap             monthly recap "Le mois en recherche" for last month
//                                                 (or --recap=YYYY-MM), needs public/email/recap/YYYY-MM-{fr,en}.jpg
//   node scripts/newsletter.mjs welcome-existing  one-time email to people who signed up before any newsletter
//
// Options:
//   --dry-run              render only: writes <name>.html/.txt to ./newsletter-out, sends nothing
//   --test=<email>         send one copy to that address now (subject prefixed [TEST]), no Broadcast
//   --force                alert: send even if the featured episode is more than 3 days old
//   --skip-if-unconfigured exit quietly when the Resend secrets aren't set (used by the deploy job)
//   --env=production|staging  site the links and images point to (default production); staging
//                          only with --test or --dry-run, subscribers always get production links
//   --recap=YYYY-MM        welcome-existing: add that month's recap (public/email/recap/YYYY-MM-{fr,en}.jpg
//                          and the month's episodes) after the latest episode
//
// Env: RESEND_API_KEY, NEWSLETTER_FROM ("Gama Institute <infolettre@…>"),
//      optional NEWSLETTER_REPLY_TO, SITE_URL (overrides --env),
//      SEND_AT (Resend schedule, default "in 10 minutes" for welcome-existing, "in 1 hour" otherwise).
//
// Every decision (which flags combine, which site, whether the alert is due, what's missing)
// is made by planSend() in scripts/newsletter-plan.ts, tested in tests/newsletter-plan.test.ts.
// This file only carries the plan out.
//
// Safe to re-run: each Broadcast is named after its content (weekpaper-ep-07,
// welcome-existing-subscribers) and is never created twice. See DECISIONS.md D-23.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Resend } from 'resend'
import { renderWeekpaperAlert, renderWelcome, renderMonthlyRecap, NEWSLETTER_SEGMENT_ID, UNSUBSCRIBE_PLACEHOLDER, featuredEpisode, pickThumbnail, recapEpisodes, recapImageUrl, loadContent } from '../functions/_lib/newsletter.ts'
import { planSend } from './newsletter-plan.ts'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function fail(msg) { console.error(`✗ ${msg}`); process.exit(1) }
function readJson(rel) { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')) }

// Checked once: a malformed episodes.json or summaries.json stops here, naming the entry
let content
try { content = loadContent({
  ...Object.fromEntries(['fr', 'en'].map(lang => [lang, {
    weekpaper: readJson(`src/i18n/locales/${lang}/weekpaper.json`),
    research:  readJson(`src/i18n/locales/${lang}/research.json`),
  }])),
  episodes: readJson('src/content/weekpaper/episodes.json'),
  summaries: readJson('src/content/research-summaries/summaries.json'),
}) } catch (e) { fail(e.message) }

// ── Decide (scripts/newsletter-plan.ts) ─────────────────────────────
const plan = planSend({
  argv: process.argv.slice(2),
  env: process.env,
  now: new Date(),
  content,
  recapImageExists: (month, lang) => fs.existsSync(path.join(ROOT, `public/email/recap/${month}-${lang}.jpg`)),
})
if (plan.siteUrl) console.log(`• Links and images: ${plan.siteUrl}`)
if (plan.action === 'refuse') fail(plan.message)
if (plan.action === 'skip') { console.log(`• ${plan.message}`); process.exit(0) }
const { command, mode, siteUrl: SITE_URL, recap } = plan

// ── Render ──────────────────────────────────────────────────────────
const thumbnailUrl = command === 'recap' ? null : await pickThumbnail(featuredEpisode(content).video_url)
const unsubscribe = 'broadcast'
const email = command === 'alert' ? renderWeekpaperAlert(content, { siteUrl: SITE_URL, thumbnailUrl, unsubscribe })
  : command === 'recap' ? renderMonthlyRecap(content, { siteUrl: SITE_URL, unsubscribe, recap })
  : renderWelcome(content, { siteUrl: SITE_URL, thumbnailUrl, unsubscribe, existing: true, recap })
console.log(`• ${email.name}: "${email.subject}"`)
if (recap) console.log(`• Recap ${recap.month}: ${recapEpisodes(content, recap, 'fr').map(e => e.no).join(', ')}`)

// The images are loaded from the live site and YouTube when the email is opened. Check they
// exist before sending: e.g. public/email/logo.png only exists once the release that added
// it is deployed. A real send refuses; a test or dry run only warns.
const images = [`${SITE_URL}/email/logo.png`, ...(thumbnailUrl ? [thumbnailUrl] : []), ...(recap ? ['fr', 'en'].map(l => recapImageUrl(SITE_URL, recap, l)) : [])]
const missingImages = []
for (const url of images) {
  try {
    const res = await fetch(url, { method: 'HEAD' })
    if (!res.ok || !(res.headers.get('content-type') ?? '').startsWith('image/')) missingImages.push(`${url} (${res.status})`)
  } catch (e) { missingImages.push(`${url} (${e.message})`) }
}
if (missingImages.length) {
  const msg = `Image(s) not reachable, they would show as broken in the email:\n  ${missingImages.join('\n  ')}`
  if (!plan.imagesMustBeOnline) console.warn(`! ${msg}`)
  else fail(`${msg}\nDeploy the site first (or set SITE_URL), then send again.`)
}

if (mode === 'dry-run') {
  const out = path.join(ROOT, 'newsletter-out')
  fs.mkdirSync(out, { recursive: true })
  fs.writeFileSync(path.join(out, `${email.name}.html`), email.html)
  fs.writeFileSync(path.join(out, `${email.name}.txt`), email.text)
  console.log(`✓ Dry run: wrote newsletter-out/${email.name}.html and .txt. Nothing sent.`)
  process.exit(0)
}

// ── Send ────────────────────────────────────────────────────────────
const resend = new Resend(process.env.RESEND_API_KEY)
const { from, replyTo } = plan

if (mode === 'test') {
  // A plain email has no per-contact unsubscribe link: point it at the site instead
  const unsub = `${SITE_URL}/#newsletter-test-unsubscribe`
  const { data, error } = await resend.emails.send({
    from, to: plan.testTo, replyTo,
    subject: `[TEST] ${email.subject}`,
    html: email.html.replaceAll(UNSUBSCRIBE_PLACEHOLDER, unsub),
    text: email.text.replaceAll(UNSUBSCRIBE_PLACEHOLDER, unsub),
  })
  if (error) fail(`Resend refused the test email: ${error.message ?? JSON.stringify(error)}`)
  console.log(`✓ Test sent to ${plan.testTo} (${data.id}). No Broadcast created.`)
  process.exit(0)
}

// Never create the same Broadcast twice
async function findBroadcast(name) {
  let after
  for (;;) {
    const { data, error } = await resend.broadcasts.list({ limit: 100, ...(after ? { after } : {}) })
    if (error) fail(`Could not list Broadcasts: ${error.message ?? JSON.stringify(error)}`)
    const hit = data.data.find(b => b.name === name)
    if (hit) return hit
    if (!data.has_more || data.data.length === 0) return null
    after = data.data[data.data.length - 1].id
  }
}
const existing = await findBroadcast(email.name)
if (existing) {
  console.log(`• Broadcast "${email.name}" already exists (${existing.status}, ${existing.id}). Nothing sent.`)
  process.exit(0)
}

const { scheduledAt } = plan
const payload = {
  name: email.name, from, replyTo,
  subject: email.subject, html: email.html, text: email.text,
  send: true, scheduledAt,
}
// Resend renamed audiences to segments; accept either kind of ID
let { data, error } = await resend.broadcasts.create({ ...payload, segmentId: NEWSLETTER_SEGMENT_ID })
if (error && /segment/i.test(error.message ?? '')) {
  ;({ data, error } = await resend.broadcasts.create({ ...payload, audienceId: NEWSLETTER_SEGMENT_ID }))
}
if (error) fail(`Resend refused the Broadcast: ${error.message ?? JSON.stringify(error)}`)
console.log(`✓ Broadcast "${email.name}" scheduled ${scheduledAt} (${data.id}).`)
console.log(`  To cancel before it goes out: https://resend.com/broadcasts/${data.id}`)
