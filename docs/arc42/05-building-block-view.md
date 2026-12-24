# 5. Building Block View

## Level 1 — whitebox of the overall system

```mermaid
flowchart TB
    subgraph Frontend["Static Frontend (src/)"]
        Layout["Layout\nHeader, Footer, RootLayout"]
        Pages["6 pages\nHome, About, Training,\nWeekPaper, Team, Contact"]
        UI["Shared UI primitives\nButton, Tag, Modal, VideoPlayer,\nReveal, SectionWrapper..."]
        I18n["i18n\nreact-i18next, per-namespace JSON"]
        State["Client-side state\ntheme + language, localStorage"]
    end

    subgraph Backend["Serverless Backend (functions/)"]
        Contact["/api/contact"]
        Newsletter["/api/newsletter"]
        TurnstileLib["_lib/turnstile.ts\nshared verification helper"]
    end

    Pages --> Layout
    Pages --> UI
    Pages --> I18n
    Layout --> State

    Contact --> TurnstileLib
    Newsletter --> TurnstileLib

    Pages -- "POST (contact form,\nnewsletter form)" --> Backend
```

The frontend and backend are two independent build targets that happen to deploy together on Cloudflare Pages: the frontend is a fully static build (works with no backend at all, as proven by the GitHub Pages staging environment), and the backend is two small, stateless serverless functions with no dependency on the frontend's internals beyond a shared Zod schema (`src/types/contact.ts`) that both sides import.

## Level 2 — Frontend decomposition

| Building block | Location | Responsibility |
|---|---|---|
| Routing | `src/routes.tsx` | Maps each URL path to a page component, code-split via React Router's `lazy()` loader so each page ships its own JS chunk |
| `RootLayout` | `src/routes.tsx` | The one part of the frontend that's never code-split — wraps every page in `Header`/`Footer`, provides i18n and Helmet context |
| Pages | `src/pages/*.tsx` | One file per page; see [docs/pages/](../pages/README.md) for a full section-by-section breakdown of each |
| Layout components | `src/components/layout/` | `Header` (nav, language/theme toggles), `Footer` (link grid, social icons) |
| Shared UI primitives | `src/components/ui/` | Reusable building blocks used across pages — `Button`, `Tag`, `Modal`, `VideoPlayer`, `Reveal`/`SectionWrapper`/`PageHero`, `NewsletterForm` — documented once in [docs/pages/README.md](../pages/README.md#shared-building-blocks) |
| Page-specific components | `src/components/{training,team,weekpaper,forms}/` | Components used by only one page — `CourseCard`, `MemberCard`, `EpisodeCard`, `ContactForm` |
| Brand assets | `src/components/brand/` | `NetworkArt` (animated SVG graphic) and `BrandMark` (logo image) |
| i18n | `src/i18n/` | `react-i18next` setup; one JSON namespace per page plus a shared `common` namespace, in `src/i18n/locales/{fr,en}/` |
| Content data (non-text) | `src/data/` | `courses.ts` (course structure/styling, paired with translated text in `training.json`), `network.ts` (the brand graphic's node/edge coordinates) |
| Client-side state | `src/hooks/useTheme.ts`, `localStorage` | Theme and language preference — no state-management library, just two `localStorage` keys and an anti-FOUC inline script in `index.html` |
| Design tokens / constants | `src/constants/index.ts`, `src/constants/brand.ts` | Animation timing (`ANIM`), contact email, `localStorage` key names; in `brand.ts`, shared with the emails: brand gradient stops, topic colours and text shades, social links |

## Level 2 — Backend decomposition

| Building block | Location | Responsibility |
|---|---|---|
| Contact form endpoint | `functions/api/contact.ts`, `functions/_lib/contact.ts` | `handleContact(request, labels, deps)`: the form through `readJsonForm` (JSON, Zod, Turnstile), then the message via Resend to `CONTACT_EMAIL_TO`. Turnstile and Resend are passed in (`tests/contact.test.ts`) |
| Newsletter endpoint | `functions/api/newsletter.ts`, `functions/_lib/signup.ts` | `handleSignup(request, deps)`: the form through `readJsonForm`, then `signupAction()` (create, resubscribe or only join the segment) on Resend Contacts, then the bilingual welcome email after the response. The Function only builds the Resend adapter (`signupDeps`); `tests/signup.test.ts` uses fakes |
| JSON form intake | `functions/_lib/jsonForm.ts` | `readJsonForm(request, schema, verifyTurnstile)`: 400 `invalid_json`, 422 `validation_failed`, 403 `turnstile_failed`, for the two JSON endpoints above |
| Newsletter emails | `functions/_lib/newsletter.ts`, `scripts/newsletter.mjs` | Email markup (Thursday WeekPaper alert, welcome) built from the locale JSON; the script sends them as Resend Broadcasts from GitHub Actions ([D-23](../../DECISIONS.md)) |
| WeekPaper submission endpoint | `functions/api/weekpaper-submission.ts` | Same pattern as the Research Summary endpoint, for presentations (slides + photo attached, video shared as a link); schema in `src/types/weekpaperSubmission.ts` |
| Opportunity endpoint | `functions/api/opportunity.ts`, spec in `functions/_lib/opportunity.ts` | Same pattern with no file slots: an opportunity shared from `/opportunities`, emailed to the editorial inbox; the category's French label comes from `fr/opportunities.json` |
| Research Summary endpoint | `functions/api/research-summary.ts` | A `SubmissionSpec`: schema (`src/types/researchSummary.ts`), file slots and the rows of the email to the editorial inbox |
| Submission intake | `functions/_lib/submission.ts` | `handleSubmission(request, spec, deps)`, shared by both submission endpoints: body size, multipart parsing, text fields against the spec's Zod schema, file slots (`fileProblem`, the same rules as the forms), Turnstile, then the email with the files attached via Resend to `EDITORIAL_EMAIL_TO` (falls back to `CONTACT_EMAIL_TO`). Turnstile, Resend and the clock are passed in, so `tests/submission.test.ts` runs it with fakes |
| Shared Turnstile verification | `functions/_lib/turnstile.ts` | Single implementation of the Cloudflare siteverify call, used by every endpoint (`turnstileFor(env)`): only a valid answer passes; an HTTP error, an unreadable answer or an unreachable siteverify fails the check (403) |
| Shared Zod schema | `src/types/contact.ts` | `ContactSubject` enum and `contactSchema`, imported by both the client form (`ContactForm.tsx`) and the server function (`contact.ts`) — the one place client and server share a type definition |

## Why there's no "Level 3"

arc42 allows further whitebox decomposition of individual building blocks. At this project's size, a third level would mostly restate what's already covered file-by-file in [docs/pages/](../pages/README.md) (which documents every component's props and behavior down to the individual gotcha) — so this document stops at Level 2 and defers to that folder for anything more granular.
