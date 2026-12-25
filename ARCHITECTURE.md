# Architecture — Gama Institute website

_Last updated: 2026-09-09_

## Summary

A bilingual (FR default / EN toggle) static marketing website for Gama Institute. Built with Vite + React 18 + TypeScript and pre-rendered at build time by vite-react-ssg. Deployed to Cloudflare Pages; five serverless CF Functions handle the contact form, newsletter subscription, Research Summary submissions, WeekPaper presentation submissions and shared opportunities. No database, no auth.

## Components

| Layer | Technology | Notes |
|---|---|---|
| Build / SSG | Vite 5, vite-react-ssg 0.9, React 18 | Pre-renders all routes to static HTML at build time |
| UI | React 18, TypeScript, Tailwind CSS v3 | Pure Tailwind utilities + CSS custom properties; no component library |
| Routing | React Router v6 | `RootLayout` wraps all pages via `<Outlet>`; defined in `src/routes.tsx` |
| i18n | react-i18next | FR default (pages are prerendered in French); EN toggled client-side, stored in `localStorage` (`gama-lang`) and re-applied after hydration ([D-22](DECISIONS.md)) |
| Animation | Framer Motion | `whileInView` reveals, NetworkArt entrance, card hover |
| Forms | react-hook-form + Zod | Shared Zod schemas in `src/types/` (`contact.ts`, `researchSummary.ts`, `weekpaperSubmission.ts`, `opportunity.ts`); the submission forms' files as file slots, checked by `fileProblem()` in `submissionFiles.ts` on both sides |
| Content catalogues | JSON + import-free TS modules | WeekPaper episodes (`src/content/weekpaper/episodes.{json,ts}`), Research Summaries (`src/content/research-summaries/{summaries.json,catalogue.ts}`) team members (`src/content/team/team.{json,ts}`, site only, [D-25](DECISIONS.md)) and opportunities (`src/content/opportunities/opportunities.{json,ts}`, site only; hidden after their deadline, judged against the build date until hydration, then today): one record per item for both languages, checked once when loaded (`src/content/weekpaper/index.ts` and `research-summaries/summaries.ts` for the pages, `loadContent()` for the emails, shared checks in `src/content/checks.ts`), read by the pages and the newsletter emails alike ([D-24](DECISIONS.md), [D-20](DECISIONS.md)) |
| Tests | Node's built-in test runner (`npm test`) | `tests/*.test.ts`, run as TypeScript by Node itself: catalogues, the episode grid, the Markdown parser, every Function's intake (with fake Turnstile, mailer and Resend Contacts), Turnstile itself, newsletter send plan and email snapshots |
| Fonts | @fontsource-variable/sora, @fontsource-variable/inter | Self-hosted; `@import` must precede `@tailwind` directives in `base.css` |
| Meta / SEO | react-helmet-async | Per-page `<title>` and `<meta>`; must be in `ssr.noExternal` in vite.config.ts |
| Server-side | Cloudflare Pages Functions | `POST /api/contact`, `POST /api/newsletter`, `POST /api/research-summary`, `POST /api/weekpaper-submission` and `POST /api/opportunity` (the last three multipart, emailing the uploaded files as attachments, if any; each is a `SubmissionSpec` run by the intake module `functions/_lib/submission.ts`), all Turnstile-verified; shared verification helper in `functions/_lib/turnstile.ts` |
| Bot protection | Cloudflare Turnstile — invisible mode | Token obtained client-side on submit for every form (contact, newsletter signup, Research Summary and WeekPaper submissions, opportunity sharing); verified server-side in each CF Function |
| Hosting — production | Cloudflare Pages | Triggered by push to `main`; serves static files + CF Functions |
| Hosting — staging | GitHub Pages | Triggered by push to `develop`; static files only (no CF Functions) |

## Pages

`/` Home · `/about` About · `/week-paper` WeekPaper · `/research-summaries` Research Summaries (and `/research-summaries/:id`) · `/opportunities` Opportunities · `/team` Team · `/contact` Contact · `/publication-guidelines` · `/privacy` · `/terms` · `/open-access`

Training page (`src/pages/TrainingPage.tsx`) is built but not routed — held back for a later release. Route is commented out in `src/routes.tsx`.

For how each page is actually put together — section-by-section breakdown, which component renders what, exact i18n/data sources, and step-by-step recipes for common changes — see [docs/pages/](docs/pages/README.md), one file per page.

## Key data flows

**Contact form submit:**
1. User submits form → `react-hook-form` validates client-side via Zod schema
2. Turnstile token obtained silently (invisible mode)
3. `POST /api/contact` with JSON payload + token
4. CF Function verifies token with Cloudflare siteverify, re-validates body, sends the message via Resend (`CONTACT_EMAIL_TO`/`CONTACT_EMAIL_FROM`/`RESEND_API_KEY`), returns `{ ok: true }`
5. The same Turnstile-then-Resend pattern (`readJsonForm` in `functions/_lib/jsonForm.ts`; the handlers `handleContact` and `handleSignup` in `functions/_lib/`, with Resend and Turnstile passed in) is shared with `POST /api/newsletter` (contact looked up, then created, re-subscribed or only added to the segment, then a welcome email sent after the response) via `functions/_lib/turnstile.ts` — see [DECISIONS.md D-3](DECISIONS.md)
6. Newsletter sends: after each production deploy, the `weekpaper-alert` job runs `scripts/newsletter.mjs`, which schedules a Resend Broadcast to the newsletter audience when the featured WeekPaper episode (the newest in `episodes.json`) is new; every send decision is `planSend()` in `scripts/newsletter-plan.ts`. Email markup lives in `functions/_lib/newsletter.ts`, shared with the welcome email — see [DECISIONS.md D-23](DECISIONS.md)

**Language toggle:**
1. User clicks FR / EN in header → `i18n.changeLanguage()` updates react-i18next state
2. Selection written to `localStorage` (`gama-lang`) and applied to `<html lang>`
3. On next page load, anti-FOUC inline script in `index.html` reads `localStorage` and sets `lang` before React hydrates — see [DECISIONS.md D-4](DECISIONS.md)

**Theme toggle:** Same pattern — `gama-theme` in `localStorage`, applied by the same anti-FOUC script.

## Deployment topology

```
develop ──► GitHub Actions ──► GitHub Pages (staging — static only, no CF Functions)
main    ──► GitHub Actions ──► Cloudflare Pages (production — static + CF Functions)
```

`VITE_TURNSTILE_SITE_KEY` is injected at build time via GitHub Actions secrets. Runtime secrets (`TURNSTILE_SECRET_KEY`, `CONTACT_EMAIL_TO`, `EDITORIAL_EMAIL_TO`, `CONTACT_EMAIL_FROM`, `RESEND_API_KEY`) are set in the Cloudflare Pages dashboard.

This is the quick map. For the full picture, including how domain registration (Namecheap), DNS, and TLS fit in ahead of this pipeline, CI/CD detail, and every known gap versus the original SRS, see [docs/arc42/07-deployment-view.md](docs/arc42/07-deployment-view.md).

## ADRs

- [ADR 0001 — vite-react-ssg for static site generation](docs/adr/0001-vite-react-ssg.md)
- [ADR 0002 — Cloudflare Pages and Functions for hosting](docs/adr/0002-cloudflare-pages-functions.md)
- [ADR 0003 — Single URL with client-side i18n toggle](docs/adr/0003-client-side-i18n-single-url.md)

For every other non-obvious decision (not just the three above), see [DECISIONS.md](DECISIONS.md) or the topic-indexed [docs/arc42/09-architecture-decisions.md](docs/arc42/09-architecture-decisions.md).
