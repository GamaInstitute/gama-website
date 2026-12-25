# CLAUDE.md — Gama Institute website

_Last updated: 2026-12-24_

## Overview

Marketing and information website for Gama Institute, a bilingual (FR/EN) research and training institute at the intersection of software engineering and AI. Pages: Home, About, Training, WeekPaper, Research Summaries, Opportunities, Team, Contact, plus the Publication Guidelines (`/publication-guidelines`), Privacy Policy, Terms of Use and Open Access Policy. Statically generated (SSG), deployed to Cloudflare Pages with five serverless Functions handling the contact form, newsletter signup (Resend Contacts), Research Summary submissions, WeekPaper presentation submissions and shared opportunities.

See [ARCHITECTURE.md](ARCHITECTURE.md) for the system map.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server with HMR (no CF Functions) |
| `npm run dev:cf` | Build then serve with Wrangler — tests CF Functions locally (use this to test the contact form); no HMR, rebuild to pick up changes |
| `npm run build` | SSG build — outputs to `dist/` |
| `npm run preview` | Serve `dist/` locally |
| `npm run type-check` | TypeScript check for `src/` **and** `functions/` |
| `node scripts/newsletter.mjs alert --dry-run` | Renders the Thursday WeekPaper alert for the featured episode into `newsletter-out/` without sending (also `recap`, the monthly "Le mois en recherche" email for last month or `--recap=YYYY-MM`, and `welcome-existing`, optionally with `--recap`; both need `public/email/recap/YYYY-MM-{fr,en}.jpg` online; `--test=<email>` sends one copy; `--env=staging` for staging links) |
| `npm test` | Unit tests (`tests/*.test.ts`, Node's built-in runner, no dependency): the content catalogues, the episode grid, the Markdown parser, every Function's intake with fake Turnstile/Resend, the newsletter send plan and email snapshots. `npm run test:update` rewrites the snapshots after an intended email change: review the diff of `tests/*.snapshot` |
| `npm run test:perf` | Builds then checks main-bundle size + per-page cold-load timing against budgets in `scripts/perf-test.mjs` — run after touching routing, bundling, or page-level dependencies |

## Pre-commit checks

Run before committing — no automated hook, do it manually:

```bash
npm run type-check   # must pass; covers tsconfig.json + tsconfig.functions.json
npm test             # must pass
```

## Environment and secrets

| Variable | Where set | Required for |
|---|---|---|
| `VITE_TURNSTILE_SITE_KEY` | GitHub Actions secret + local `.env` | Contact form — build-time Turnstile site key |
| `TURNSTILE_SECRET_KEY` | Cloudflare Pages dashboard | CF Function — server-side Turnstile verification |
| `CONTACT_EMAIL_TO` | Cloudflare Pages dashboard | CF Function — recipient address (`contact@gamainstitute.ca`) |
| `EDITORIAL_EMAIL_TO` | Cloudflare Pages dashboard | CF Functions — recipient of WeekPaper, Research Summary and opportunity submissions (`editoriale@gamainstitute.ca`); falls back to `CONTACT_EMAIL_TO` if unset |
| `CONTACT_EMAIL_FROM` | Cloudflare Pages dashboard | CF Function — verified Resend sender, e.g. `Gama Institute <noreply@gama.institute>` |
| `RESEND_API_KEY` | Cloudflare Pages dashboard | CF Function — Resend API key for email delivery **and** newsletter contacts; must have **Full access** (Sending-only keys 401 on the Contacts API) |
| `CLOUDFLARE_API_TOKEN` | GitHub Actions secret | Production deploy via Wrangler |
| `CLOUDFLARE_ACCOUNT_ID` | GitHub Actions secret | Production deploy via Wrangler |
| `RESEND_API_KEY` | GitHub Actions secret (as well as Cloudflare) | Newsletter Broadcasts from `deploy-production.yml` / `newsletter.yml`; Full access |
| `NEWSLETTER_FROM` | GitHub Actions secret **and** Cloudflare Pages dashboard | Newsletter sender, e.g. `Gama Institute <infolettre@news.gamainstitute.ca>` (domain verified in Resend); in Cloudflare it falls back to `CONTACT_EMAIL_FROM` for the welcome email |
| `SITE_URL` | Cloudflare Pages (optional) | Site the welcome email's links and images point to; by default the one that received the request (staging when local) |
| `NEWSLETTER_REPLY_TO` | GitHub Actions secret + Cloudflare (optional) | Where replies to newsletters go; the welcome email asks people to reply to unsubscribe. Cloudflare falls back to `EDITORIAL_EMAIL_TO` |

Create a `.env` file at the project root (gitignored) for local dev:

```
VITE_TURNSTILE_SITE_KEY=your_site_key_here
```

## Conventions

- **CSS:** Pure Tailwind v3 utilities + CSS custom properties (`--bg`, `--ink`, `--accent`, etc.). No DaisyUI. Token system lives in `src/styles/base.css`.
- **i18n:** All user-facing copy lives in `src/i18n/locales/{fr,en}/<namespace>.json`. Namespaces: `common`, `home`, `about`, `training`, `weekpaper`, `research`, `team`, plus `legal` and `opportunities`, which are registered lazily by `LegalDocument.tsx` and `OpportunitiesPage.tsx` instead of in `src/i18n/index.ts` ([D-16](DECISIONS.md)). Default language is French; English toggled client-side via `localStorage` (`gama-lang`), applied after hydration in `RootLayout` (`src/routes.tsx`), never in the i18next init ([D-22](DECISIONS.md)). **Exception:** the long-form Publication Guidelines are Markdown files in `src/content/publication-guidelines/{fr,en}.md`, rendered by `src/components/guides/Markdown.tsx` ([D-19](DECISIONS.md), [docs/pages/publication-guidelines.md](docs/pages/publication-guidelines.md)). Same for the text of each published Research Summary, `src/content/research-summaries/<id>/en.md`; its listing data is one record per summary, both languages, in `src/content/research-summaries/summaries.json` ([D-20](DECISIONS.md)). WeekPaper episodes (titles and descriptions included) live in `src/content/weekpaper/episodes.json`, one record per episode for both languages ([D-24](DECISIONS.md)). Opportunities likewise, in `src/content/opportunities/opportunities.json`, read through `opportunities.view(lang, filter, today)` from `@/content/opportunities`, which hides those past their deadline (`today` is `__BUILD_DATE__` until hydration). Team members likewise, in `src/content/team/team.json` (section headings stay in `team.json`), read through `team.section(key, lang)` from `@/content/team` ([D-25](DECISIONS.md)). Each is checked once and read only through its loaded catalogue: on the site `episodes` from `@/content/weekpaper` and `summaries` from `@/content/research-summaries/summaries` (the summary page: `@/content/research-summaries`, which adds the Markdown); in the emails `loadContent()` in `functions/_lib/newsletter.ts`. Never import the JSON into a page. The language type is `Lang` and the current language `toLang(i18n.language)`, both in `src/types/lang.ts`.
- **Components:** UI primitives in `src/components/ui/`, layout in `src/components/layout/`, brand assets in `src/components/brand/`, page-specific in `src/components/<page>/`. A submission form (files + Turnstile + POST to a `SubmissionSpec` Function) is its fields only, inside `SubmissionFormShell`, driven by `useSubmissionForm` (`src/components/forms/`) with the same schema factory and file slots as its Function; limits shown in copy use `{{max}}`, never a number. Any "subscribe" button opens the one site-wide window with `useOpenNewsletter()` (`src/components/newsletter/`), never its own `Modal` + form.
- **Animation constants:** Use `ANIM.*` from `src/constants/index.ts` — not ad-hoc numbers.
- **Brand constants:** `GRAD_STOPS`, `TOPIC_COLORS`, `TOPIC_TEXT_LIGHT` and `SOCIAL_LINKS` live in `src/constants/brand.ts` (import-free, re-exported by `src/constants/index.ts`), shared by the site and the newsletter emails: never copy them into an email. Gradient: copper (#B56418) → teal (#165C71), used by `NetworkArt` and the emails' top band.
- **Topic colours:** research-topic tags use `TopicTag` (`src/components/ui/Tag.tsx`) with a `topic` key (`ai | se | cloud | rai | sec`); each topic always has the same colour (`TOPIC_COLORS`, [D-21](DECISIONS.md)). The list of topics is `TOPICS` in `src/types/topic.ts`; the episode and summary catalogues refuse any other. Never pick a colour per item in content.
- **No em dashes:** Use `,` for mid-sentence pauses, `|` for page-title separators (`Page | Gama Institute`).

## Gotchas

- **Never read browser-only state while rendering.** Every page is prerendered once at build time (French, light theme, build date), and the first browser render must produce the same HTML, or React discards the whole page and re-renders it (production errors #418/#423, lost clicks). Anything that depends on `localStorage`, `matchMedia`, `window` or today's date renders the build-time value until `useHydrated()` (`src/hooks/useHydrated.ts`) returns true. To check, build with `NODE_ENV=development npx vite-react-ssg build --mode development` and serve `dist/`: React then names the mismatching element in the console. See [D-22](DECISIONS.md).
- **Unknown URLs get the prerendered `404.html`** (`NotFoundPage`, routes `404` and `*` in `src/routes.tsx`); there is no `_redirects` SPA fallback. Don't add a `public/404.html`: it would replace the generated one.
- **Two tsconfigs are intentional.** `tsconfig.json` covers `src/` with DOM types; `tsconfig.functions.json` covers `functions/` with `@cloudflare/workers-types`. Merging them causes `Response` type conflicts. See [D-5](DECISIONS.md).
- **Font `@import` must precede `@tailwind` directives** in `src/styles/base.css`. Reordering them breaks the Vite CSS pipeline.
- **Anti-FOUC inline script in `index.html` must not be removed.** It reads `gama-theme` and `gama-lang` from `localStorage` before React hydrates, preventing a flash of wrong theme/language on return visits. See [D-4](DECISIONS.md).
- **`react-helmet-async` must be in `ssr.noExternal`** in `vite.config.ts`. Without it the SSG build fails — the package loads as CJS in Node and its named exports are not found.
- **`BrandMark` is a static `<img>` of `public/logo-icon.png`, not an SVG** (`public/logo-icon-festive.png` from 1 December to 6 January, `isFestiveSeason()` in `src/lib/season.ts`, build date until hydration). Only `NetworkArt` reads the node/edge data in `src/data/network.ts` — `BrandMark` used to render an inline network SVG but was simplified to a plain logo image; don't go looking for shared graph data between the two.
- **Submissions are emailed, not stored.** `POST /api/research-summary`, `POST /api/weekpaper-submission` and `POST /api/opportunity` (no files) take `multipart/form-data` and send the uploaded files as Resend attachments to `EDITORIAL_EMAIL_TO` (the editorial inbox, falling back to `CONTACT_EMAIL_TO`). Each Function only declares a `SubmissionSpec` (schema, file slots, email rows); `handleSubmission` in `functions/_lib/submission.ts` does every check and the sending, with Turnstile, Resend and the clock passed in (`submissionDeps` in production, fakes in `tests/submission.test.ts`). A new submission form is a new spec, not a copy of a Function. The files are declared once per form as file slots (`RESEARCH_SUMMARY_FILES`, `WEEKPAPER_FILES`) and checked with `fileProblem()` (`src/types/submissionFiles.ts`) by the form and the Function alike; keep the totals under Resend's 40MB per-email cap. See [D-15](DECISIONS.md).
- **Every form that sends personal data shows `PrivacyNotice`; forms that grant publication rights also require `ConsentCheckbox`** (enforced server-side via `consentField()`). The Privacy Policy describes the site's actual data flows (no analytics, which providers, `localStorage` keys, `youtube-nocookie` embeds). Adding a form field, a third-party service, analytics or a storage key means updating `legal.json` in the same change. See [docs/pages/legal.md](docs/pages/legal.md).
- **The staging build (GitHub Pages) lives under `/gama-website/`, not `/`.** Site paths written in content files (`"/icons/x.svg"`, `"/team/x.webp"`) must go through `publicUrl()` from `src/constants/index.ts` before reaching an `<img src>`; `Avatar` and `Markdown` already do. A bare `/…` path works on Cloudflare and in dev, and only breaks on staging.
- **Publishing a WeekPaper episode emails every subscriber.** Deploying a new episode (top of `src/content/weekpaper/episodes.json`) to `main` makes the `weekpaper-alert` job schedule a bilingual Resend Broadcast, 1 hour later. Only for an episode at most 3 days old (`MAX_EPISODE_AGE_DAYS`), never twice. A wrong `body` on that episode goes out by email, so proofread before merging, or cancel the Broadcast in Resend within the hour. See [D-23](DECISIONS.md).
- **Every link and image in a newsletter email points to the site of the environment that sent it, never to YouTube directly** (episodes: `/week-paper#ep-N`, which opens the right page of the episode grid and highlights the card; summaries: `/research-summaries/<id>`). Signup Function: `SITE_URL`, else the site that received the request (production or a Cloudflare preview), else staging for a local `npm run dev:cf`. `scripts/newsletter.mjs`: `--env=production` (default) or `--env=staging`; a send to subscribers is refused with anything but production links, and when an image (e.g. `public/email/logo.png`) isn't online yet. See `siteUrlFor` / `SITE_URLS` in `functions/_lib/newsletter.ts`.
- **`functions/_lib/newsletter.ts` is also run directly by Node** (`scripts/newsletter.mjs`, no bundler): it may only import other files that follow the same rules (today the two catalogues, `src/content/weekpaper/episodes.ts` and `src/content/research-summaries/catalogue.ts`, their shared checks `src/content/checks.ts`, and `src/types/topic.ts` and `lang.ts`), by relative path with the `.ts` extension, and no non-erasable TypeScript (enums, namespaces, parameter properties). Email markup is tables with inline styles; mail clients drop stylesheets, flexbox, CSS variables and positioning.
- **Newsletter registers Resend Contacts** — `POST /api/newsletter` (`handleSignup` in `functions/_lib/signup.ts`; the decision is `signupAction()`) looks the address up (`resend.contacts.get`): already subscribed, it only joins the newsletter segment; unsubscribed, it is subscribed again (`contacts.update`); unknown, it is created in the segment (`contacts.create`). Then a welcome email goes out after the response (`waitUntil`), except for someone already subscribed. Every case answers `{ ok: true }`, so the form never reveals who is on the list. No separate CRM. Needs `RESEND_API_KEY` with Full access. See [D-3](DECISIONS.md).
- **`backdrop-filter` (or `filter`/`transform`) on an ancestor creates a new containing block for `position: fixed` descendants.** `Header.tsx`'s blur effect lives on its own inner layer, not on `<header>` itself, specifically so the mobile nav panel and its scrim stay fixed to the viewport. If you ever add `filter`/`backdrop-filter`/`transform` directly to `<header>` (or any ancestor of a `position: fixed` element), any such descendant will silently anchor to that ancestor's box instead of the viewport — no error, just wrong positioning that only shows up when you actually open the affected UI.

## Where things live

| What | Where |
|---|---|
| Pages | `src/pages/` — see `docs/pages/` for a per-page anatomy doc (sections, components, data, how-to recipes) |
| Layout (Header, Footer) | `src/components/layout/` |
| Reusable UI primitives | `src/components/ui/` |
| Brand assets (NetworkArt, BrandMark) | `src/components/brand/` |
| Design tokens and animation constants | `src/constants/index.ts`; brand colours and social links in `src/constants/brand.ts` |
| Network graph data | `src/data/network.ts` |
| Course data | `src/data/courses.ts` |
| WeekPaper episodes (catalogue module + data) | `src/content/weekpaper/episodes.{ts,json}`; the episode grid's state, `src/components/weekpaper/episodeGrid.ts` |
| Team members (catalogue module + data) | `src/content/team/team.{ts,json}` |
| Markdown parsing (guidelines, summaries) | `parseMarkdown()` in `src/components/guides/parseMarkdown.ts`, rendered by `Markdown.tsx` |
| Unit tests | `tests/` (`npm test`) |
| Newsletter send rules (flags, freshness, production-only, secrets) | `planSend()` in `scripts/newsletter-plan.ts`; `scripts/newsletter.mjs` only carries the plan out, and the workflows only map their inputs to flags |
| i18n locale files | `src/i18n/locales/{fr,en}/` |
| CSS (tokens, base, utilities) | `src/styles/base.css` |
| CF Functions | `functions/api/` |
| Shared Zod schema (contact) | `src/types/contact.ts` |
| Shared Zod schemas + file slots (submissions) | `src/types/researchSummary.ts`, `src/types/weekpaperSubmission.ts`, rules in `src/types/submissionFiles.ts` |
| Submission intake (checks + email for every submission Function) | `functions/_lib/submission.ts` |
| Opportunities (catalogue module + data; the sharing form's schema and spec) | `src/content/opportunities/opportunities.{ts,json}`; `src/types/opportunity.ts`, `functions/_lib/opportunity.ts` |
| Contact and newsletter signup intake (JSON + Turnstile, then email or Resend Contacts) | `readJsonForm` in `functions/_lib/jsonForm.ts`; `handleContact` in `functions/_lib/contact.ts`, `handleSignup` in `functions/_lib/signup.ts`, each with Resend and Turnstile passed in |
| Legal pages text (Privacy Policy, Terms, Open Access Policy) | `src/i18n/locales/{fr,en}/legal.json` |
| Research Summary texts (one page each, `/research-summaries/:id`) | `src/content/research-summaries/<id>/en.md` (optional `fr.md`); listing data in `summaries.json` beside them, read through `catalogue.ts` |
| Publication Guidelines (contributor guide, one web page) | `src/content/publication-guidelines/{fr,en}.md`, images in `public/publication-guidelines/` |
| Downloadable files | `DOWNLOADS` in `src/constants/index.ts`: only the WeekPaper `.pptx` slide template (`public/downloads/`). Guidelines are a web page, never `.docx` downloads |
| CI workflows | `.github/workflows/` |
| Public assets (CSP headers, redirects) | `public/` |

## Documentation

- [README.md](README.md) — human-facing repo overview and quick start
- [ARCHITECTURE.md](ARCHITECTURE.md) — system map, component overview, deployment topology
- [docs/arc42/](docs/arc42/README.md) — full arc42 architecture documentation for a mixed technical/non-technical audience: goals, constraints, context, quality requirements, risks/technical debt (including a verified diff against the original SRS), building blocks, runtime and deployment views. Keep in sync with reality the same way as everything else here — when a decision, constraint, or known gap changes, update the matching section.
- [docs/pages/](docs/pages/README.md) — one file per page: section-by-section anatomy, which component renders what, exact i18n/data-file sources, and how-to recipes for common changes. Update the matching page doc whenever you add/remove/restructure a section, not just when you add a whole new page.
- [docs/guides/content-editing.md](docs/guides/content-editing.md) — the existing `docs/guides/` entry: everyday content changes (text, photos, courses) with no code required. See the rule below for when to add another.
- [GLOSSARY.md](GLOSSARY.md) — the domain terms (contribution, episode, research area, subscriber…), the words to use in copy, docs and tickets
- [CHANGELOG.md](CHANGELOG.md) — user- and contributor-facing changes; Keep a Changelog 1.1.0
- [DECISIONS.md](DECISIONS.md) — short-form rationale for non-obvious choices (D-1 through D-25)
- [docs/adr/](docs/adr/) — full ADRs for the three heaviest architectural choices
- [docs/sessions/](docs/sessions/) — session logs (write only when warranted; see rule below)

README is for humans; CLAUDE.md is for AI context — keep them distinct. Update CLAUDE.md and ARCHITECTURE.md when conventions or structure change; stale routing docs are worse than none. Add a guide to `docs/guides/` when answering the same "how to" question for the second time. Prefer generated reference where possible; mark hand-written reference with a "last verified" date.

## Agent skills

### Issue tracker

Issues and specs are local markdown files under `.scratch/<feature>/` (gitignored, so they stay on this machine). See `docs/agents/issue-tracker.md`.

### Triage labels

The five default roles, as `Status:` lines: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` (the domain terms, English with their French equivalents) and `docs/adr/` at the repo root, plus the short-form `DECISIONS.md`. Code identifiers that predate the glossary (`topic`, `leadership`…) stay; the mapping is in `docs/agents/domain.md`.

## Keeping CHANGELOG.md current

Add an entry to `## [Unreleased]` in [CHANGELOG.md](CHANGELOG.md) when — and only when — the work would matter to a user or contributor reading the next release notes. **Default is no entry.**

Apply this in the same turn as the change; no need to be asked.

**Triggers** (necessary but not sufficient — apply the "would a reader thank me for this line?" test):

- New user-visible feature, page, or component → **Added**
- Behavior change a visitor would notice on upgrade → **Changed**
- Removed feature or page → **Removed**
- Bug fix the affected user would describe in their own words → **Fixed**
- Security-relevant change (vulnerability patched, CSP tightened, Turnstile logic changed) → **Security**
- Feature marked deprecated → **Deprecated**

**Don't add for:** refactors, renames, comment tweaks, internal wiring, documentation-only edits, dependency bumps with no observable effect.

When the project version moves, rename `## [Unreleased]` to `## [X.Y.Z] - YYYY-MM-DD` and open a fresh `## [Unreleased]` above it.

## Keeping ADRs current

Write an ADR when, and only when, a decision meets **all three**:

1. Closed off real alternatives — not just "we picked the obvious thing."
2. Expensive to reverse — a meaningful chunk of code is shaped around it.
3. Future contributors would otherwise re-litigate it.

When a decision meets the bar: flag it in one sentence and **wait for confirmation before writing the file.** Format and numbering: see [docs/adr/README.md](docs/adr/README.md). When an ADR is written, also add or update the matching entry in DECISIONS.md and cross-link the two.

## Keeping DECISIONS.md current

Add an entry to [DECISIONS.md](DECISIONS.md) when the choice is non-obvious *and* future contributors would want the rationale. **Default is no entry.** Apply in the same turn as the change.

**Triggers** (apply the "would a contributor six months from now ask why?" test):

- Picking a library, pattern, or tool over a named alternative a reader would assume
- Deviating from the SRS spec, an ADR, or a previously-recorded decision
- Choosing a workaround for an upstream limitation
- Locking in a convention that other code will follow

**Don't add for:** routine refactors, bug fixes, or choices obvious from the code.

One entry per choice. Format: `## D-N. <one-line decision>` + `**Why:**` + optional `**Alternative considered:**` / `**Revisit when:**`. If an entry becomes obsolete, update it with a note rather than deleting it.

Promote a ledger entry to a full ADR only when it starts getting re-litigated and meets the three-criteria bar.

## Keeping the session log current

Write `docs/sessions/YYYY-MM-DD.md` **only** when the session:

- Produced a decision another session might re-litigate (link to/from any ADR written)
- Left something deliberately deferred — note what, why, and the trigger for picking it back up
- Touched an unfamiliar subsystem in a way worth carrying forward
- Produced handoff context another contributor would need

Skip for routine work. Add a one-line entry to `docs/sessions/INDEX.md` (newest first) when you do write one.

## Do not document

Behavior that's clear from code + tests; transient debugging notes; personal preferences not adopted as conventions; anything that restates code structure rather than explaining intent.

---

_If this contradicts the code, the code wins — flag the doc as stale._

At the end of any session that changed conventions, dependencies, commands, structure, or load-bearing behavior, re-read CLAUDE.md + ARCHITECTURE.md and update them before ending the session.
