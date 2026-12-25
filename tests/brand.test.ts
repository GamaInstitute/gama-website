// Brand constants (src/constants/brand.ts) are the single source for the site and the emails.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { TOPIC_TEXT_LIGHT, GRAD_STOPS, SOCIAL_LINKS } from '../src/constants/brand.ts'
import { TOPICS } from '../src/types/topic.ts'
import { renderWelcome, loadContent } from '../functions/_lib/newsletter.ts'

test("Tag.tsx's light-theme topic text shades are TOPIC_TEXT_LIGHT (Tailwind needs them written out there)", () => {
  const src = fs.readFileSync(new URL('../src/components/ui/Tag.tsx', import.meta.url), 'utf8')
  for (const topic of TOPICS) {
    const line = src.match(new RegExp(`^\\s*${topic}:\\s*'([^']+)'`, 'm'))?.[1]
    assert.ok(line, `no topicCls entry for ${topic}`)
    const light = line.split(' ').find(c => c.startsWith('text-[#'))
    assert.equal(light, `text-[${TOPIC_TEXT_LIGHT[topic]}]`, topic)
  }
})

test('emails use the brand gradient and social links', () => {
  const content = loadContent(JSON.parse(fs.readFileSync(new URL('./fixtures/newsletter-content.json', import.meta.url), 'utf8')))
  const { html } = renderWelcome(content, { siteUrl: 'https://gamainstitute.ca', thumbnailUrl: 'https://i.ytimg.com/vi/x/hqdefault.jpg', unsubscribe: 'reply', existing: false })
  for (const s of GRAD_STOPS) assert.ok(html.includes(s.hex), s.hex)
  for (const s of GRAD_STOPS.slice(1, -1)) assert.ok(html.includes(`${s.hex} ${Math.round(s.offset * 100)}%`), `${s.hex} at ${s.offset}`)
  for (const url of [SOCIAL_LINKS.youtube, SOCIAL_LINKS.linkedin, SOCIAL_LINKS.facebook]) assert.ok(html.includes(`href="${url}"`), url)
})
