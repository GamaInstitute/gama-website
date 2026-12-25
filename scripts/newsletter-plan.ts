// What `node scripts/newsletter.mjs …` will do, decided without sending or fetching anything:
// planSend() reads the flags, the environment, the clock and the content, and answers
// refuse / skip / send. scripts/newsletter.mjs only carries out the plan (render, check the
// images online, write or send), and tests/newsletter-plan.test.ts covers every decision.
//
// Run by Node directly (no bundler): relative imports with their .ts extension, erasable TypeScript only.
import type { Lang } from '../src/types/lang.ts'
import { SITE_URLS, featuredEpisode, recapEpisodes, type Content, type Recap } from '../functions/_lib/newsletter.ts'

export const COMMANDS = ['alert', 'recap', 'welcome-existing'] as const
export type Command = typeof COMMANDS[number]

/** The alert goes out for an episode at most this many days old (and at most 1 day in the future). See D-23. */
export const MAX_EPISODE_AGE_DAYS = 3

export const USAGE = 'Usage: node scripts/newsletter.mjs <alert|recap|welcome-existing> [--dry-run] [--test=<email>] [--force]'

export type SendRequest = {
  argv: string[]
  env: Record<string, string | undefined>
  now: Date
  content: Content
  /** Whether public/email/recap/<month>-<lang>.jpg exists in the repo */
  recapImageExists(month: string, lang: Lang): boolean
}

/**
 * - dry-run: render to newsletter-out/, send nothing
 * - test: one copy to `testTo`, no Broadcast
 * - broadcast: a Resend Broadcast to every subscriber, `scheduledAt`, never twice for the same email
 */
export type SendMode = 'dry-run' | 'test' | 'broadcast'

export type SendPlan =
  /** Exit 1 with this message */
  | { action: 'refuse'; message: string; siteUrl?: string }
  /** Exit 0 with this message: nothing to do */
  | { action: 'skip'; message: string; siteUrl: string }
  | {
      action: 'send'
      command: Command
      mode: SendMode
      /** Every link and image of the email points here */
      siteUrl: string
      recap?: Recap
      testTo?: string
      /** Sender and reply address; absent in dry-run, where secrets aren't needed */
      from?: string
      replyTo?: string
      scheduledAt: string
      /** A missing or broken image refuses a broadcast, and only warns otherwise */
      imagesMustBeOnline: boolean
    }

/** Days since an episode's air date (UTC midnight); negative when it is in the future. */
export const episodeAgeDays = (dateIso: string, now: Date): number =>
  (now.getTime() - Date.parse(`${dateIso}T00:00:00Z`)) / 86_400_000

/** "2026-11" when `now` is in December 2026 */
export function previousMonth(now: Date): string {
  const d = new Date(now.getTime())
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() - 1)
  return d.toISOString().slice(0, 7)
}

export function planSend(r: SendRequest): SendPlan {
  const args = r.argv
  const command = args.find(a => !a.startsWith('--'))
  const flag = (name: string) => args.some(a => a === `--${name}`)
  const option = (name: string) => args.find(a => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=')

  // An empty --test= must never fall through to a send to everyone
  const testTo = option('test')
  if (testTo !== undefined && !testTo.trim()) return { action: 'refuse', message: '--test needs an address, e.g. --test=you@example.com' }
  const mode: SendMode = flag('dry-run') ? 'dry-run' : testTo ? 'test' : 'broadcast'

  const siteEnv = option('env') || 'production'
  if (!(siteEnv in SITE_URLS)) return { action: 'refuse', message: `--env must be one of: ${Object.keys(SITE_URLS).join(', ')}` }
  const siteUrl = (r.env.SITE_URL || SITE_URLS[siteEnv as keyof typeof SITE_URLS]).replace(/\/$/, '')
  // Subscribers only ever get production links: staging is for test emails and dry runs
  if (siteUrl !== SITE_URLS.production && mode === 'broadcast') {
    return { action: 'refuse', message: `A send to subscribers must use production links (got ${siteUrl}). Use --test=<email> or --dry-run to try another environment.` }
  }
  const refuse = (message: string): SendPlan => ({ action: 'refuse', message, siteUrl })

  if (!COMMANDS.includes(command as Command)) return refuse(USAGE)
  const cmd = command as Command

  // Monthly recap (recap, or optional in welcome-existing): `recap` defaults to last month
  const recapMonth = option('recap') || (cmd === 'recap' ? previousMonth(r.now) : undefined)
  let recap: Recap | undefined
  if (recapMonth) {
    if (cmd === 'alert') return refuse('--recap only applies to recap and welcome-existing')
    if (!/^\d{4}-\d{2}$/.test(recapMonth)) return refuse('--recap must look like 2026-10')
    for (const lang of ['fr', 'en'] as const) {
      if (!r.recapImageExists(recapMonth, lang)) return refuse(`Missing public/email/recap/${recapMonth}-${lang}.jpg`)
    }
    recap = { month: recapMonth }
    if (recapEpisodes(r.content, recap, 'fr').length === 0) return refuse(`No WeekPaper episode dated ${recapMonth} in src/content/weekpaper/episodes.json`)
  }

  if (cmd === 'alert' && mode === 'broadcast' && !flag('force')) {
    const f = featuredEpisode(r.content)
    const age = episodeAgeDays(f.date_iso, r.now)
    if (age > MAX_EPISODE_AGE_DAYS || age < -1) {
      return { action: 'skip', siteUrl, message: `Featured episode (${f.label}, ${f.date_iso}) isn't new: ${age.toFixed(1)} days old. No alert sent (use --force to override).` }
    }
  }

  const scheduledAt = r.env.SEND_AT || (cmd === 'welcome-existing' ? 'in 10 minutes' : 'in 1 hour')
  const plan = { action: 'send' as const, command: cmd, mode, siteUrl, scheduledAt, imagesMustBeOnline: mode === 'broadcast', ...(recap ? { recap } : {}), ...(testTo ? { testTo } : {}) }
  if (mode === 'dry-run') return plan

  const missing = ['RESEND_API_KEY', 'NEWSLETTER_FROM'].filter(k => !r.env[k])
  if (missing.length) {
    return flag('skip-if-unconfigured')
      ? { action: 'skip', siteUrl, message: `Newsletter not configured (missing ${missing.join(', ')}). Skipping.` }
      : refuse(`Missing environment variables: ${missing.join(', ')}`)
  }
  return { ...plan, from: r.env.NEWSLETTER_FROM, ...(r.env.NEWSLETTER_REPLY_TO ? { replyTo: r.env.NEWSLETTER_REPLY_TO } : {}) }
}
