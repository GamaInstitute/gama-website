// Newsletter emails rendered from frozen content (tests/fixtures/newsletter-content.json), compared
// with the snapshots in newsletter.test.ts.snapshot. After an intended change to an email, review
// the diff and run: npm run test:update
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { renderWeekpaperAlert, renderWelcome, renderMonthlyRecap, recapEpisodes, featuredEpisode, loadContent } from '../functions/_lib/newsletter.ts'
import { episodeAnchor } from '../src/content/weekpaper/episodes.ts'

const raw = JSON.parse(fs.readFileSync(new URL('./fixtures/newsletter-content.json', import.meta.url), 'utf8'))
const content = loadContent(raw)
const siteUrl = 'https://gamainstitute.ca', thumbnailUrl = 'https://i.ytimg.com/vi/x/maxresdefault.jpg'

test('alert', t => {
  t.assert.snapshot(renderWeekpaperAlert(content, { siteUrl, thumbnailUrl, unsubscribe: 'broadcast' }))
})
test('welcome', t => {
  t.assert.snapshot(renderWelcome(content, { siteUrl, thumbnailUrl, unsubscribe: 'reply', existing: false }))
})
test('welcome-existing with recap', t => {
  t.assert.snapshot(renderWelcome(content, { siteUrl, thumbnailUrl, unsubscribe: 'broadcast', existing: true, recap: { month: '2026-11' } }))
})
test('monthly recap', t => {
  t.assert.snapshot(renderMonthlyRecap(content, { siteUrl, unsubscribe: 'broadcast', recap: { month: '2026-11' } }))
})

test('the alert links to the featured episode card on the site', () => {
  const f = featuredEpisode(content)
  const { html, text } = renderWeekpaperAlert(content, { siteUrl, thumbnailUrl, unsubscribe: 'broadcast' })
  assert.ok(html.includes(`${siteUrl}/week-paper#${episodeAnchor(f.n)}`))
  assert.ok(text.includes(`${siteUrl}/week-paper#${episodeAnchor(f.n)}`))
  assert.ok(!/youtu\.be\/|youtube\.com\/(watch|embed)/.test(html), 'no direct link to the video')
})

test('a single email asks to reply instead of carrying the Broadcast unsubscribe placeholder', () => {
  const { html, text } = renderWelcome(content, { siteUrl, thumbnailUrl, unsubscribe: 'reply', existing: false })
  assert.ok(!html.includes('RESEND_UNSUBSCRIBE_URL') && !text.includes('RESEND_UNSUBSCRIBE_URL'))
})

test('recap lists the month oldest first', () => {
  const eps = recapEpisodes(content, { month: '2026-11' }, 'fr')
  assert.deepEqual(eps.map(e => e.n), [...eps.map(e => e.n)].sort((a, b) => a - b))
})

test('a Research Summary published in the 7 days before the episode is added to the alert, in each language', () => {
  const [latest] = raw.summaries as { id: string; date_iso: string }[]
  const f = featuredEpisode(content)
  const recent = loadContent({ ...raw, summaries: [{ ...latest, date_iso: f.date_iso }] })
  const { html } = renderWeekpaperAlert(recent, { siteUrl, thumbnailUrl, unsubscribe: 'broadcast' })
  assert.ok(html.includes(`${siteUrl}/research-summaries/${latest.id}`))
  assert.ok(html.includes('Lire le Research Summary') && html.includes('Read the Research Summary'))
  // The fixture's summary is a month older than the episode: not mentioned
  assert.ok(!renderWeekpaperAlert(content, { siteUrl, thumbnailUrl, unsubscribe: 'broadcast' }).html.includes('/research-summaries/'))
})

test('every email carries the same footer in its HTML and its plain text', () => {
  const emails = [
    renderWeekpaperAlert(content, { siteUrl, thumbnailUrl, unsubscribe: 'broadcast' }),
    renderWelcome(content, { siteUrl, thumbnailUrl, unsubscribe: 'reply', existing: false }),
    renderWelcome(content, { siteUrl, thumbnailUrl, unsubscribe: 'broadcast', existing: true, recap: { month: '2026-11' } }),
    renderMonthlyRecap(content, { siteUrl, unsubscribe: 'broadcast', recap: { month: '2026-11' } }),
  ]
  for (const e of emails) {
    for (const why of ['abonné·e à l\'infolettre', 'you subscribed to the newsletter']) {
      assert.ok(e.text.includes(why), `${e.name} text: ${why}`)
      assert.ok(e.html.includes(why.replace(/'/g, '&#39;')) || e.html.includes(why), `${e.name} html: ${why}`)
    }
    assert.ok(e.text.includes('----- English version -----'), `${e.name}: text has both languages`)
    assert.ok(e.text.trimEnd().endsWith('Gama Institute'), `${e.name}: text signed`)
  }
})
