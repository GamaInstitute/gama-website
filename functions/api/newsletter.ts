import { Resend } from 'resend'
import type { PagesFunction } from '@cloudflare/workers-types'
import { turnstileFor } from '../_lib/turnstile'
import { handleSignup, type SignupDeps } from '../_lib/signup'
import { renderWelcome, pickThumbnail, siteUrlFor, featuredEpisode, loadContent, NEWSLETTER_SEGMENT_ID } from '../_lib/newsletter'
import frWeekpaper from '../../src/i18n/locales/fr/weekpaper.json'
import enWeekpaper from '../../src/i18n/locales/en/weekpaper.json'
import frResearch  from '../../src/i18n/locales/fr/research.json'
import enResearch  from '../../src/i18n/locales/en/research.json'
import episodes    from '../../src/content/weekpaper/episodes.json'
import summaries   from '../../src/content/research-summaries/summaries.json'

interface Env {
  TURNSTILE_SECRET_KEY: string
  RESEND_API_KEY: string
  // Sender of newsletter emails, e.g. "Gama Institute <infolettre@news.gamainstitute.ca>";
  // falls back to CONTACT_EMAIL_FROM
  NEWSLETTER_FROM?: string
  CONTACT_EMAIL_FROM: string
  // Where replies go (the welcome email says "reply to unsubscribe"); falls back to EDITORIAL_EMAIL_TO
  NEWSLETTER_REPLY_TO?: string
  EDITORIAL_EMAIL_TO?: string
  // Site the email's links and images point to; by default the one that received the request
  // (see siteUrlFor in functions/_lib/newsletter.ts)
  SITE_URL?: string
}

// Checked once, when the Function loads
const content = loadContent({
  fr: { weekpaper: frWeekpaper, research: frResearch },
  en: { weekpaper: enWeekpaper, research: enResearch },
  episodes,
  summaries,
})

/** The production adapter: Resend Contacts in the newsletter segment, and the welcome email. */
function signupDeps(env: Env, siteUrl: string, waitUntil: (work: Promise<unknown>) => void): SignupDeps {
  const resend = new Resend(env.RESEND_API_KEY)
  const segmentId = NEWSLETTER_SEGMENT_ID
  return {
    verifyTurnstile: turnstileFor(env),
    findContact: async email => (await resend.contacts.get({ email })).data ?? null,
    createContact: email => resend.contacts.create({ email, segments: [{ id: segmentId }] }),
    resubscribe: email => resend.contacts.update({ email, unsubscribed: false }),
    addToSegment: async email => {
      const { error } = await resend.contacts.segments.add({ email, segmentId })
      if (error) console.error('[newsletter] Could not add contact to segment', error)
    },
    // A single email, not a Broadcast, so it has no per-contact unsubscribe link:
    // it asks people to reply instead (unsubscribe: 'reply').
    sendWelcome: async to => {
      const thumbnailUrl = await pickThumbnail(featuredEpisode(content).video_url)
      const email = renderWelcome(content, { siteUrl, thumbnailUrl, unsubscribe: 'reply', existing: false })
      const replyTo = env.NEWSLETTER_REPLY_TO || env.EDITORIAL_EMAIL_TO
      const { error } = await resend.emails.send({
        from: env.NEWSLETTER_FROM || env.CONTACT_EMAIL_FROM,
        to,
        ...(replyTo ? { replyTo } : {}),
        subject: email.subject,
        html: email.html,
        text: email.text,
      })
      if (error) console.error('[newsletter] Welcome email not sent', error)
    },
    afterResponse: waitUntil,
  }
}

export const onRequestPost: PagesFunction<Env> = ({ request, env, waitUntil }) =>
  handleSignup(request, signupDeps(env, siteUrlFor(request.url, env.SITE_URL), waitUntil))
