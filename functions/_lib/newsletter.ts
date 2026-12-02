// Newsletter emails: the Thursday WeekPaper alert, the monthly recap and the welcome email.
//
// Shared by the signup Function (welcome email, functions/api/newsletter.ts) and the
// GitHub Actions sender (scripts/newsletter.mjs), which runs this file directly with
// Node's TypeScript support. So: no imports, and only erasable TypeScript syntax
// (no enums, no namespaces). Content comes in as the parsed locale JSON.
//
// Emails are bilingual, French first then English (the subscriber's language isn't
// recorded). The markup is table-based with inline styles: mail clients ignore
// stylesheets, flexbox, CSS variables and positioning. See DECISIONS.md D-23.

export type Featured = {
  ep: string
  tag: string
  topic: string
  title: string
  body: string
  date_iso: string
  duration: string
  video_url: string
}
export type SummaryItem = {
  id: string
  no: string
  axis: string
  title: string
  description: string
  author: string
  date_iso: string
}
export type EpisodeItem = {
  no: string
  topic: string
  tag: string
  title: string
  date_iso: string
}
export type LocaleContent = {
  weekpaper: { featured: Featured; episodes: { items: EpisodeItem[] } }
  research: { items: SummaryItem[]; axes: Record<string, string> }
}
export type Content = { fr: LocaleContent; en: LocaleContent }

export type Unsubscribe =
  // Resend Broadcasts replace this placeholder with each contact's own link
  | 'broadcast'
  // Single emails (the welcome email) have no per-contact link: unsubscribe by replying
  | 'reply'

export type RenderedEmail = { name: string; subject: string; previewText: string; html: string; text: string }

type Lang = 'fr' | 'en'

// The Resend segment (formerly "audience") of newsletter subscribers: every site signup joins it
// (functions/api/newsletter.ts) and every Broadcast goes to it (scripts/newsletter.mjs). An ID, not a secret.
export const NEWSLETTER_SEGMENT_ID = '32c30272-0954-476d-8612-274f29106305'

const UNSUBSCRIBE_PLACEHOLDER = '{{{RESEND_UNSUBSCRIBE_URL}}}'

// Every link and image in an email points to the environment that sent it.
export const SITE_URLS = {
  production: 'https://gamainstitute.ca',
  // GitHub Pages build of `develop` (static only, but every page and image is there)
  staging: 'https://gamainstitute.github.io/gama-website',
} as const

/**
 * Site address for emails sent by a Function: SITE_URL if set, else the site that received
 * the request (production, or a Cloudflare preview deploy). A local `npm run dev:cf` request
 * (http://localhost) can't be opened from an inbox, so it falls back to staging.
 */
export function siteUrlFor(requestUrl: string, override?: string): string {
  if (override) return override.replace(/\/$/, '')
  const { protocol, hostname, origin } = new URL(requestUrl)
  const local = protocol !== 'https:' || hostname === 'localhost' || hostname === '127.0.0.1'
  return local ? SITE_URLS.staging : origin
}

/** One episode on the site: its card on the WeekPaper page (anchor handled by WeekPaperPage.tsx). */
export function episodeUrl(siteUrl: string, f: Featured): string {
  return `${siteUrl}/week-paper#ep-${episodeNumber(f)}`
}

// Same addresses as SOCIAL_LINKS in src/constants/index.ts (copied: this file can't import)
const SOCIAL: [string, string][] = [
  ['YouTube', 'https://www.youtube.com/@gamainstitut'],
  ['LinkedIn', 'https://www.linkedin.com/company/gamainstitute'],
  ['Facebook', 'https://www.facebook.com/profile.php?id=61592239571013'],
]

const C = {
  ink: '#0E2230', soft: '#3A4B57', muted: '#5A6B76', line: '#E2E2DC', band: '#F6F4EF',
  page: '#EEF0EE', copper: '#B56418', copperInk: '#8E4D11', teal: '#165C71',
}
const FONT_BODY = "Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif"
const FONT_DISPLAY = "Sora, Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif"

// Same colours as TopicTag on the site (light theme), see D-21
const TOPIC: Record<string, [string, string, string]> = {
  ai:    ['#8E4D11', '#F7EFE7', '#E9CCB0'],
  se:    ['#6B5A0A', '#FBF4E9', '#F0D8B1'],
  cloud: ['#4A6537', '#F2F5EF', '#D6DFCC'],
  rai:   ['#1B6B69', '#EAF4F3', '#BCDBDA'],
  sec:   ['#165C71', '#ECF2F4', '#C1D4DA'],
}

const STR = {
  fr: {
    alsoNew: 'À lire aussi sur le site',
    watch: "Regarder l'épisode",
    present: ['Vous avez étudié un article récemment ?', 'Présentez-le sur WeekPaper : 20 à 30 minutes, en français, sur un des cinq axes de recherche de GAMA.', 'Soumettre une présentation'],
    by: 'Par',
    readRs: 'Lire le Research Summary',
    why: "Vous recevez ce courriel parce que vous vous êtes abonné·e à l'infolettre sur gamainstitute.ca.",
    unsub: 'Se désabonner',
    unsubReply: 'Pour vous désabonner, répondez simplement à ce courriel.',
    privacy: 'Politique de confidentialité',
    welcome: {
      subjectNew: 'Bienvenue dans la communauté GAMA',
      subjectOld: 'Votre infolettre GAMA commence cette semaine',
      h1New: 'Bienvenue dans la communauté GAMA',
      h1Old: 'Votre infolettre commence cette semaine',
      hello: 'Bonjour,',
      introNew: "Merci de vous être abonné·e. Gama Institute est un institut de recherche et de formation à la croisée du génie logiciel et de l'intelligence artificielle.",
      introOld: "Vous vous êtes inscrit·e à l'infolettre de Gama Institute sur notre site, et nous ne vous avions encore rien envoyé. Merci de votre patience : voici ce que vous recevrez désormais. Si ce n'est plus pour vous, un clic en bas de ce courriel suffit pour vous désabonner.",
      what: 'Ce que vous recevrez',
      items: [
        ['Chaque semaine', ' : le nouvel épisode WeekPaper, un article de recherche décortiqué en vidéo.'],
        ['Dès leur parution', ' : les nouveaux Research Summaries, des résumés accessibles écrits par la relève.'],
        ['De temps en temps', ' : nos ateliers et les appels à contributions.'],
      ],
      start: 'Pour commencer',
      latest: 'Le dernier épisode',
      cta: 'Découvrir WeekPaper',
      sign: ['À la semaine prochaine,', "L'équipe Gama Institute"],
      kicker: 'Infolettre',
    },
    recap: {
      title: 'Le mois en recherche',
      episodes: (n: number) => `Les ${n} épisodes du mois`,
      alt: (month: string, n: number) => `Le mois en recherche, ${month} : le récapitulatif des ${n} épisodes WeekPaper du mois.`,
      intro: (month: string, n: number) => `Voici le récapitulatif de ${month} : ${n} épisodes WeekPaper, chacun un article de recherche décortiqué en vidéo. Vous en avez manqué un ? C'est le moment de le rattraper.`,
      cta: 'Tous les épisodes',
      sign: ['Bon visionnement,', "L'équipe Gama Institute"],
    },
  },
  en: {
    alsoNew: 'Also new on the site',
    watch: 'Watch the episode',
    present: ['Studied a paper recently?', "Present it on WeekPaper: 20 to 30 minutes, in French, on one of GAMA's five research areas.", 'Submit a presentation'],
    by: 'By',
    readRs: 'Read the Research Summary',
    why: 'You are receiving this email because you subscribed to the newsletter on gamainstitute.ca.',
    unsub: 'Unsubscribe',
    unsubReply: 'To unsubscribe, simply reply to this email.',
    privacy: 'Privacy Policy',
    welcome: {
      subjectNew: 'Welcome to the GAMA community',
      subjectOld: 'Your GAMA newsletter starts this week',
      h1New: 'Welcome to the GAMA community',
      h1Old: 'Your newsletter starts this week',
      hello: 'Hello,',
      introNew: 'Thank you for subscribing. Gama Institute is a research and training institute at the intersection of software engineering and artificial intelligence.',
      introOld: "You signed up for the Gama Institute newsletter on our website, and we hadn't sent you anything yet. Thank you for your patience: here is what you will receive from now on. If it's no longer for you, one click at the bottom of this email unsubscribes you.",
      what: "What you'll receive",
      items: [
        ['Every week', ': the new WeekPaper episode, one research paper broken down on video.'],
        ['As soon as they are published', ': new Research Summaries, accessible summaries written by early-career researchers.'],
        ['From time to time', ': our workshops and calls for contributions.'],
      ],
      start: 'Where to start',
      latest: 'The latest episode',
      cta: 'Explore WeekPaper',
      sign: ['See you next week,', 'The Gama Institute team'],
      kicker: 'Newsletter',
    },
    recap: {
      title: 'The Month in Research',
      episodes: (n: number) => `This month's ${n} episodes`,
      alt: (month: string, n: number) => `The Month in Research, ${month}: a recap of the month's ${n} WeekPaper episodes.`,
      intro: (month: string, n: number) => `Here is the ${month} recap: ${n} WeekPaper episodes, each one a research paper broken down on video. Missed one? Now's the time to catch up.`,
      cta: 'All episodes',
      sign: ['Happy watching,', 'The Gama Institute team'],
    },
  },
} as const

// ── Helpers ─────────────────────────────────────────────────────────

// Also keeps French "? ! : ;" on the same line as the word before them
const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
    .replace(/ ([?!:;])/g, '&nbsp;$1')

const LOCALE: Record<Lang, string> = { fr: 'fr-CA', en: 'en-CA' }

function longDate(iso: string, lang: Lang, weekday = false): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat(LOCALE[lang], {
    weekday: weekday ? 'long' : undefined, day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)))
}

/** "29:04" → "29 min", "1:02:30" → "62 min" */
function minutes(duration: string): string {
  const parts = duration.split(':').map(Number)
  const mins = parts.length === 3 ? parts[0] * 60 + parts[1] : parts[0]
  return `${mins} min`
}

/** "Épisode 7" → 7 */
export function episodeNumber(f: Featured): number {
  const n = Number(f.ep.match(/\d+/)?.[0])
  if (!n) throw new Error(`No episode number in "${f.ep}"`)
  return n
}

export function youtubeId(url: string): string {
  const id = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/)?.[1]
  if (!id) throw new Error(`Not a YouTube URL: ${url}`)
  return id
}

/** The 1280×720 thumbnail when the video has one, else the 480×360 one every video has. */
export async function pickThumbnail(videoUrl: string): Promise<string> {
  const id = youtubeId(videoUrl)
  const hd = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`
  try {
    const res = await fetch(hd, { method: 'HEAD' })
    if (res.ok) return hd
  } catch (_) { /* fall back */ }
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
}

/** The Research Summary to mention in an alert: one published in the 7 days up to the episode. */
export function recentSummary(c: Content, episodeIso: string): string | null {
  const latest = c.fr.research.items[0]
  if (!latest) return null
  const days = (Date.parse(episodeIso) - Date.parse(latest.date_iso)) / 86_400_000
  return days >= 0 && days < 7 ? latest.id : null
}

// ── Building blocks (table-based, inline styles) ─────────────────────

const p = (html: string, extra = '') =>
  `<p style="margin:0 0 16px;font-family:${FONT_BODY};font-size:16px;line-height:1.6;color:${C.soft};${extra}">${html}</p>`
const h1 = (text: string, href?: string) =>
  `<h1 style="margin:0 0 14px;font-family:${FONT_DISPLAY};font-size:26px;line-height:1.2;font-weight:600;letter-spacing:-0.3px;color:${C.ink};">${
    href ? `<a href="${esc(href)}" style="color:${C.ink};text-decoration:none;">${esc(text)}</a>` : esc(text)}</h1>`
const h2 = (text: string) =>
  `<h2 style="margin:0 0 12px;font-family:${FONT_DISPLAY};font-size:18px;line-height:1.3;font-weight:600;color:${C.ink};">${esc(text)}</h2>`
const eyebrow = (text: string) =>
  `<p style="margin:0 0 10px;font-family:${FONT_BODY};font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:${C.copperInk};">${esc(text)}</p>`
const rule = () =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid ${C.line};font-size:0;line-height:0;height:24px;">&nbsp;</td></tr></table>`

function tag(topic: string, label: string): string {
  const [fg, bg, border] = TOPIC[topic] ?? TOPIC.sec
  return `<span style="display:inline-block;font-family:${FONT_BODY};font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${fg};background:${bg};border:1px solid ${border};border-radius:999px;padding:3px 9px;">${esc(label)}</span>`
}

function button(href: string, label: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 26px;"><tr>
<td style="border-radius:999px;background:${C.copper};"><a href="${esc(href)}" style="display:inline-block;padding:13px 24px;font-family:${FONT_BODY};font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;">${esc(label)} &rarr;</a></td>
</tr></table>`
}

function thumbnail(href: string, src: string, alt: string, duration: string): string {
  return `<a href="${esc(href)}" style="display:block;text-decoration:none;"><img src="${esc(src)}" width="536" alt="${esc(alt)}" style="display:block;width:100%;max-width:536px;height:auto;border:0;border-radius:6px;"></a>
<p style="margin:8px 0 18px;font-family:${FONT_BODY};font-size:13px;color:${C.muted};">&#9654;&nbsp; ${esc(duration)}</p>`
}

function summaryCard(item: SummaryItem, axes: Record<string, string>, lang: Lang, siteUrl: string): string {
  const href = `${siteUrl}/research-summaries/${item.id}`
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;border:1px solid ${C.line};border-radius:6px;"><tr><td style="padding:16px 18px;">
<span style="display:inline-block;font-family:Menlo,Consolas,monospace;font-size:12px;font-weight:700;background:${C.ink};color:#F8F8F6;padding:2px 8px;border-radius:3px;">${esc(item.no)}</span>&nbsp; ${tag(item.axis, axes[item.axis] ?? item.axis)}
<p style="margin:10px 0 6px;font-family:${FONT_DISPLAY};font-size:16px;line-height:1.35;font-weight:600;"><a href="${esc(href)}" style="color:${C.ink};text-decoration:none;">${esc(item.title)}</a></p>
<p style="margin:0;font-family:${FONT_BODY};font-size:14px;line-height:1.55;"><a href="${esc(href)}" style="color:${C.soft};text-decoration:none;">${esc(item.description)}</a></p>
<p style="margin:8px 0 0;font-family:${FONT_BODY};font-size:13px;color:${C.muted};">${STR[lang].by} ${esc(item.author)} · ${esc(longDate(item.date_iso, lang))}</p>
<p style="margin:12px 0 0;font-family:${FONT_BODY};font-size:14px;font-weight:600;"><a href="${esc(href)}" style="color:${C.teal};">${esc(STR[lang].readRs)}&nbsp;&rarr;</a></p>
</td></tr></table>`
}

function presentBox(lang: Lang, siteUrl: string): string {
  const [title, body, link] = STR[lang].present
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px;background:${C.band};border-radius:6px;"><tr><td style="padding:18px 20px;">
<p style="margin:0 0 6px;font-family:${FONT_DISPLAY};font-size:16px;font-weight:600;color:${C.ink};">${esc(title)}</p>
<p style="margin:0;font-family:${FONT_BODY};font-size:15px;line-height:1.55;color:${C.soft};">${esc(body)} <a href="${siteUrl}/week-paper#contribute" style="color:${C.teal};font-weight:600;">${esc(link)}&nbsp;&rarr;</a></p>
</td></tr></table>`
}

// ── Monthly recap ───────────────────────────────────────────────────

/** A month's recap: its infographic (public/email/recap/<month>-<lang>.jpg) and that month's episodes. */
export type Recap = { month: string }

export const recapImageUrl = (siteUrl: string, r: Recap, lang: Lang) => `${siteUrl}/email/recap/${r.month}-${lang}.jpg`

/** "2026-10" → "octobre 2026" / "October 2026" */
function monthLabel(month: string, lang: Lang): string {
  const [y, m] = month.split('-').map(Number)
  return new Intl.DateTimeFormat(LOCALE[lang], { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 1)))
}

/** Episodes published that month, oldest first (the infographic's order). */
export function recapEpisodes(c: Content, r: Recap, lang: Lang): EpisodeItem[] {
  return c[lang].weekpaper.episodes.items.filter(e => e.date_iso.startsWith(`${r.month}-`)).reverse()
}

const itemEpisodeUrl = (siteUrl: string, e: EpisodeItem) => `${siteUrl}/week-paper#ep-${Number(e.no.match(/\d+/)?.[0])}`

/** The infographic, then the same episodes as links: readable when images are blocked, and each opens its card. */
function recapContent(c: Content, r: Recap, lang: Lang, siteUrl: string): string {
  const s = STR[lang].recap, month = monthLabel(r.month, lang), eps = recapEpisodes(c, r, lang)
  const list = eps.map(e => `<tr><td style="padding:0 0 8px;font-family:${FONT_BODY};font-size:14px;line-height:1.45;">
<span style="font-family:Menlo,Consolas,monospace;font-size:12px;font-weight:700;color:${C.muted};">${esc(e.no)}</span>&nbsp;&nbsp;<a href="${esc(itemEpisodeUrl(siteUrl, e))}" style="color:${C.ink};text-decoration:none;font-weight:600;">${esc(e.title)}</a></td></tr>`).join('')
  return `<a href="${siteUrl}/week-paper" style="display:block;text-decoration:none;margin:0 0 18px;"><img src="${esc(recapImageUrl(siteUrl, r, lang))}" width="536" alt="${esc(s.alt(month, eps.length))}" style="display:block;width:100%;max-width:536px;height:auto;border:0;border-radius:6px;"></a>`
    + h2(s.episodes(eps.length))
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px;">${list}</table>`
}

function recapBlock(c: Content, r: Recap, lang: Lang, siteUrl: string): string {
  return rule() + eyebrow(`${STR[lang].recap.title} · ${monthLabel(r.month, lang)}`) + recapContent(c, r, lang, siteUrl)
}

const section = (inner: string, lang: Lang) =>
  `<tr><td class="px" lang="${lang}" style="padding:28px 32px 4px;">${inner}</td></tr>`

function languageDivider(): string {
  return `<tr><td class="px" id="english" style="padding:10px 32px 0;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="border-top:3px double ${C.line};font-size:0;line-height:0;">&nbsp;</td>
<td style="width:1%;white-space:nowrap;padding:0 12px;font-family:${FONT_BODY};font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${C.muted};">English version</td>
<td style="border-top:3px double ${C.line};font-size:0;line-height:0;">&nbsp;</td>
</tr></table></td></tr>`
}

function layout(o: { previewText: string; kicker: string; siteUrl: string; fr: string; en: string; unsubscribe: Unsubscribe }): string {
  const fr = STR.fr, en = STR.en
  const unsub = o.unsubscribe === 'broadcast'
    ? `<a href="${UNSUBSCRIBE_PLACEHOLDER}" style="color:${C.soft};">${fr.unsub} / ${en.unsub}</a> · `
    : `${fr.unsubReply}<br>${en.unsubReply}<br>`
  // Pads the inbox preview so mail clients don't pull body text after the preview text
  const spacer = '&#847;&zwnj;&nbsp;'.repeat(60)
  return `<!doctype html>
<html lang="fr"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>Gama Institute</title>
<style>
  @media (max-width: 620px) { .px { padding-left: 20px !important; padding-right: 20px !important; } .h-kicker { display: none !important; } }
</style>
</head>
<body style="margin:0;padding:0;background:${C.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${esc(o.previewText)}${spacer}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.page};"><tr><td align="center" style="padding:24px 10px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:4px;">
<tr><td style="height:5px;font-size:0;line-height:0;background:${C.teal};background-image:linear-gradient(90deg,#B56418,#D8942A 30%,#8EA57A 55%,#2A8C8A 78%,#165C71);border-radius:4px 4px 0 0;">&nbsp;</td></tr>
<tr><td class="px" style="padding:22px 32px 18px;border-bottom:1px solid ${C.line};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td><a href="${o.siteUrl}" style="text-decoration:none;"><img src="${o.siteUrl}/email/logo.png" width="34" height="34" alt="" style="vertical-align:middle;border:0;">&nbsp;&nbsp;<span style="vertical-align:middle;font-family:${FONT_DISPLAY};font-size:14px;font-weight:700;letter-spacing:2.5px;color:${C.ink};">GAMA INSTITUTE</span></a></td>
<td class="h-kicker" align="right" style="font-family:${FONT_BODY};font-size:12px;font-weight:600;letter-spacing:1px;text-transform:uppercase;color:${C.muted};">${esc(o.kicker)}</td>
</tr></table></td></tr>
<tr><td class="px" align="right" style="padding:10px 32px 0;font-family:${FONT_BODY};font-size:13px;font-weight:600;"><a href="#english" style="color:${C.teal};text-decoration:none;">English version below &darr;</a></td></tr>
${section(o.fr, 'fr')}
${languageDivider()}
${section(o.en, 'en')}
<tr><td class="px" style="padding:22px 32px 26px;background:${C.band};border-radius:0 0 4px 4px;font-family:${FONT_BODY};font-size:13px;line-height:1.6;color:${C.muted};">
<p style="margin:0 0 10px;font-weight:600;">${SOCIAL.map(([label, href]) => `<a href="${href}" style="color:${C.soft};">${label}</a>`).join(' &nbsp; ')} &nbsp; <a href="${o.siteUrl}" style="color:${C.soft};">gamainstitute.ca</a></p>
<p style="margin:0 0 8px;">${esc(fr.why)}<br><span lang="en">${esc(en.why)}</span></p>
<p style="margin:0 0 8px;">${unsub}<a href="${o.siteUrl}/privacy" style="color:${C.soft};">${fr.privacy} / ${en.privacy}</a></p>
<p style="margin:0;">Gama Institute</p>
</td></tr>
</table></td></tr></table>
</body></html>`
}

// ── Thursday WeekPaper alert ─────────────────────────────────────────

export function renderWeekpaperAlert(c: Content, o: { siteUrl: string; thumbnailUrl: string; unsubscribe: Unsubscribe }): RenderedEmail {
  const frF = c.fr.weekpaper.featured
  const n = episodeNumber(frF)
  const nn = String(n).padStart(2, '0')
  const summaryId = recentSummary(c, frF.date_iso)

  const half = (lang: Lang, second: boolean) => {
    const f = c[lang].weekpaper.featured, s = STR[lang]
    const rs = summaryId ? c[lang].research.items.find(it => it.id === summaryId) : undefined
    const href = episodeUrl(o.siteUrl, f)
    return eyebrow(`WeekPaper · ${f.ep}`)
      + h1(f.title, href)
      + `<p style="margin:0 0 14px;">${tag(f.topic, f.tag)} <span style="font-family:${FONT_BODY};font-size:14px;color:${C.muted};">&nbsp;${minutes(f.duration)}</span></p>`
      // The English half doesn't repeat the thumbnail: same video, shorter email
      + (second ? '' : thumbnail(href, o.thumbnailUrl, f.title, f.duration))
      + p(esc(f.body))
      + button(href, s.watch)
      + (rs ? rule() + h2(s.alsoNew) + summaryCard(rs, c[lang].research.axes, lang, o.siteUrl) : rule())
      + presentBox(lang, o.siteUrl)
  }

  const subject = `WeekPaper #${nn} · ${frF.title}`
  const previewText = `${minutes(frF.duration)} · English version below. ${c.en.weekpaper.featured.title}`
  const html = layout({
    previewText, kicker: longDate(frF.date_iso, 'fr', true), siteUrl: o.siteUrl,
    fr: half('fr', false), en: half('en', true), unsubscribe: o.unsubscribe,
  })

  const textHalf = (lang: Lang) => {
    const f = c[lang].weekpaper.featured
    return `WeekPaper · ${f.ep} · ${f.tag} · ${minutes(f.duration)}\n\n${f.title}\n\n${f.body}\n\n${STR[lang].watch}: ${episodeUrl(o.siteUrl, f)}`
  }
  const text = `${textHalf('fr')}\n\n----- English version -----\n\n${textHalf('en')}\n\n--\n${STR.fr.why}\n${STR.en.why}\n${
    o.unsubscribe === 'broadcast' ? `${STR.fr.unsub} / ${STR.en.unsub}: ${UNSUBSCRIBE_PLACEHOLDER}` : `${STR.fr.unsubReply}\n${STR.en.unsubReply}`}\nGama Institute`

  return { name: `weekpaper-ep-${nn}`, subject, previewText, html, text }
}

// ── Welcome email ────────────────────────────────────────────────────

/**
 * `existing`: the one-time email to people who signed up before any newsletter went out.
 * `recap`: adds that month's recap (infographic + episode list) after the latest episode.
 */
export function renderWelcome(c: Content, o: { siteUrl: string; thumbnailUrl: string; unsubscribe: Unsubscribe; existing: boolean; recap?: Recap }): RenderedEmail {
  const half = (lang: Lang, second: boolean) => {
    const w = STR[lang].welcome, f = c[lang].weekpaper.featured, rs = c[lang].research.items[0]
    const href = episodeUrl(o.siteUrl, f)
    return h1(o.existing ? w.h1Old : w.h1New)
      + p(w.hello)
      + p(esc(o.existing ? w.introOld : w.introNew))
      + h2(w.what)
      + w.items.map(([b, rest]) => p(`<b style="color:${C.ink};">${esc(b)}</b>${esc(rest)}`, 'margin-bottom:10px;')).join('')
      + '<div style="height:8px;line-height:8px;font-size:0;">&nbsp;</div>' + rule()
      + h2(w.start)
      + eyebrow(`${w.latest} · ${f.ep}`)
      + (second ? '' : thumbnail(href, o.thumbnailUrl, f.title, f.duration))
      + `<p style="margin:0 0 6px;font-family:${FONT_DISPLAY};font-size:17px;line-height:1.35;font-weight:600;"><a href="${esc(href)}" style="color:${C.ink};text-decoration:none;">${esc(f.title)}</a></p>`
      + `<p style="margin:0 0 20px;font-family:${FONT_BODY};font-size:14px;font-weight:600;"><a href="${esc(href)}" style="color:${C.teal};">${esc(STR[lang].watch)} (${minutes(f.duration)})&nbsp;&rarr;</a></p>`
      + (rs ? summaryCard(rs, c[lang].research.axes, lang, o.siteUrl) : '')
      + (o.recap ? recapBlock(c, o.recap, lang, o.siteUrl) : '')
      + button(`${o.siteUrl}/week-paper`, w.cta)
      + p(`${esc(w.sign[0])}<br>${esc(w.sign[1])}`, 'margin-bottom:26px;')
  }

  const fr = STR.fr.welcome
  const subject = o.existing ? fr.subjectOld : fr.subjectNew
  const previewText = o.existing
    ? (o.recap
        ? `Ce que vous recevrez désormais, et le mois en recherche : ${monthLabel(o.recap.month, 'fr')} · English version below.`
        : 'Ce que vous recevrez désormais · English version below.')
    : 'Chaque semaine, un article décortiqué en vidéo · English version below.'
  const html = layout({
    previewText, kicker: fr.kicker, siteUrl: o.siteUrl,
    fr: half('fr', false), en: half('en', true), unsubscribe: o.unsubscribe,
  })

  const textHalf = (lang: Lang) => {
    const w = STR[lang].welcome, f = c[lang].weekpaper.featured
    const recap = o.recap
      ? ['', `${STR[lang].recap.title} · ${monthLabel(o.recap.month, lang)}`,
         ...recapEpisodes(c, o.recap, lang).map(e => `- ${e.no} ${e.title}: ${itemEpisodeUrl(o.siteUrl, e)}`)]
      : []
    return [w.hello, o.existing ? w.introOld : w.introNew, '', w.what, ...w.items.map(([b, r]) => `- ${b}${r}`), '',
      `${w.latest} · ${f.ep}: ${f.title}`, `${STR[lang].watch}: ${episodeUrl(o.siteUrl, f)}`, ...recap, '',
      `${w.cta}: ${o.siteUrl}/week-paper`, '', ...w.sign].join('\n')
  }
  const text = `${textHalf('fr')}\n\n----- English version -----\n\n${textHalf('en')}\n\n--\n${
    o.unsubscribe === 'broadcast' ? `${STR.fr.unsub} / ${STR.en.unsub}: ${UNSUBSCRIBE_PLACEHOLDER}` : `${STR.fr.unsubReply}\n${STR.en.unsubReply}`}\nGama Institute`

  return { name: o.existing ? 'welcome-existing-subscribers' : 'welcome', subject, previewText, html, text }
}

// ── Monthly recap email ──────────────────────────────────────────────

/** "Le mois en recherche": the month's infographic and links to its episodes, sent once per month. */
export function renderMonthlyRecap(c: Content, o: { siteUrl: string; unsubscribe: Unsubscribe; recap: Recap }): RenderedEmail {
  const r = o.recap
  const half = (lang: Lang) => {
    const s = STR[lang].recap, month = monthLabel(r.month, lang), n = recapEpisodes(c, r, lang).length
    return eyebrow(`WeekPaper · ${month}`)
      + h1(s.title)
      + p(esc(s.intro(month, n)))
      + recapContent(c, r, lang, o.siteUrl)
      + button(`${o.siteUrl}/week-paper`, s.cta)
      + rule()
      + presentBox(lang, o.siteUrl)
      + p(`${esc(s.sign[0])}<br>${esc(s.sign[1])}`, 'margin-bottom:26px;')
  }

  const frMonth = monthLabel(r.month, 'fr'), n = recapEpisodes(c, r, 'fr').length
  const subject = `${STR.fr.recap.title} · ${frMonth}`
  const previewText = `${STR.fr.recap.episodes(n)} · English version below. ${STR.en.recap.title}, ${monthLabel(r.month, 'en')}`
  const html = layout({
    previewText, kicker: frMonth, siteUrl: o.siteUrl, fr: half('fr'), en: half('en'), unsubscribe: o.unsubscribe,
  })

  const textHalf = (lang: Lang) => {
    const s = STR[lang].recap, month = monthLabel(r.month, lang), eps = recapEpisodes(c, r, lang)
    return [`${s.title} · ${month}`, '', s.intro(month, eps.length), '',
      ...eps.map(e => `- ${e.no} ${e.title}: ${itemEpisodeUrl(o.siteUrl, e)}`), '',
      `${s.cta}: ${o.siteUrl}/week-paper`, '', ...s.sign].join('\n')
  }
  const text = `${textHalf('fr')}\n\n----- English version -----\n\n${textHalf('en')}\n\n--\n${STR.fr.why}\n${STR.en.why}\n${
    o.unsubscribe === 'broadcast' ? `${STR.fr.unsub} / ${STR.en.unsub}: ${UNSUBSCRIBE_PLACEHOLDER}` : `${STR.fr.unsubReply}\n${STR.en.unsubReply}`}\nGama Institute`

  return { name: `recap-${r.month}`, subject, previewText, html, text }
}
