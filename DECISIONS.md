# Decisions

Short-form rationale for non-obvious choices that don't warrant a full ADR. Numbered sequentially.

See [docs/adr/](docs/adr/) for decisions that are expensive to reverse and would otherwise be re-litigated. See [docs/arc42/09-architecture-decisions.md](docs/arc42/09-architecture-decisions.md) for both of these, ADRs and the entries below, indexed by topic instead of by number.

---

## D-1. Drop DaisyUI; use pure Tailwind v3 + CSS custom properties

**Why:** DaisyUI's component overrides conflicted with the bespoke design token system (CSS vars for `--bg`, `--ink`, `--accent`, etc.) and required non-trivial specificity workarounds. Pure Tailwind utilities give direct control over every token value and dark mode behavior.

**Alternative considered:** Keep DaisyUI for form and button primitives — rejected because the token conflict surfaced immediately during the first component pass.

---

## D-2. Invisible Cloudflare Turnstile — no visible widget

**Why:** UX decision. Invisible mode obtains a bot-protection token silently when the user submits the form, with no checkbox or challenge interrupting the flow. The token is verified server-side in the CF Function.

---

## D-3. Contact form and newsletter both use Resend — no separate CRM

**Why:** Email delivery was deferred in the initial deploy to keep the pipeline unblocked. The contact form (`POST /api/contact`) calls `https://api.resend.com/emails` after Turnstile verification, requiring `RESEND_API_KEY`, `CONTACT_EMAIL_TO` (recipient — `contact@gamainstitute.ca`), and `CONTACT_EMAIL_FROM` (verified Resend sender, e.g. `Gama Institute <noreply@gama.institute>`).

**Update (2026-09):** The newsletter endpoint (`POST /api/newsletter`) was a stub returning `{ ok: true }` without storing anything, pending a CRM choice. Rather than adding a separate CRM (Mailchimp, ConvertKit), it now registers subscribers as Resend Contacts via `resend.contacts.create({ email })` — the `resend` SDK already installed for the contact form covers this, so no new dependency or vendor is needed. Resend's Contacts API is no longer audience-scoped (the SDK's `audienceId` option is deprecated in favor of `segments`; see [migrating from audiences to segments](https://resend.com/docs/dashboard/segments/migrating-from-audiences-to-segments)) — contacts are created directly with just an email, no segment/audience setup required to get this working.

**Gotcha:** the `RESEND_API_KEY` used for `/api/contact` may be scoped to **Sending access only** (Resend lets you restrict a key's permissions at creation). That key will 401 with `restricted_api_key` on `resend.contacts.create` even though `resend.emails.send` works fine with it. The newsletter endpoint needs a key with **Full access** (or at minimum, Contacts write permission) — check this in the Resend dashboard under API Keys before assuming a "not working" report is a code bug.

**Verified (2026-11-12):** contacts created this way, with no `segments`, do land in the account's existing audience: recent site signups are listed in it. Newsletter sends (Resend Broadcasts) can target that audience as-is; don't add a `segments` parameter to fix a problem that doesn't exist.

**Signing up twice (2026-11-13):** the endpoint looks the address up first (`contacts.get`). Already subscribed: nothing happens and no second welcome email. Had unsubscribed: the form is a new explicit request, so `contacts.update({ unsubscribed: false })` and a welcome email. The visitor gets the same `{ ok: true }` in every case, so the form never reveals whether an address is on the list.

**Update (2026-12-02):** the "Verified (2026-11-12)" note no longer holds: Broadcasts now go to a dedicated newsletter segment, and a contact created without `segments` is not in it. So the signup Function now adds every subscriber to that segment: `segments: [{ id }]` on `contacts.create`, and `contacts.segments.add` for a known contact (one who had unsubscribed, or who signed up before the segment existed). The segment ID is a constant in the code, `NEWSLETTER_SEGMENT_ID` in `functions/_lib/newsletter.ts`, used by both the signup Function and `scripts/newsletter.mjs`: it's an identifier, not a credential, and a constant avoids keeping a GitHub secret and a Cloudflare variable in sync (the former `RESEND_AUDIENCE_ID` secret is no longer read). To change segment, edit the constant and deploy. Contacts who subscribed before this change must be added to the segment once, in the Resend dashboard.

**Revisit when:** Subscribers need to be organized into segments for targeted sends (e.g. WeekPaper-only vs. general newsletter) — at that point, create the relevant segment(s) in the Resend dashboard and pass `segments: [{ id }]` in the `contacts.create` call.

---

## D-4. Anti-FOUC inline script in index.html

**Why:** React hydration happens after the browser paints. Without a synchronous script that reads `gama-theme` and `gama-lang` from `localStorage` before paint, users on return visits see a flash of the wrong theme or language. The inline script sets `data-theme` and `lang` on `<html>` during the synchronous HTML parse phase, before any stylesheet or React bundle loads.

---

## D-5. Split tsconfig — separate configs for src/ and functions/

**Why:** `@cloudflare/workers-types` redefines `Response`, `Request`, and other globals in ways that conflict with the DOM typings used by Vite/React. A single tsconfig that includes both causes irresolvable type errors. Solution: `tsconfig.json` covers `src/` with `"types": ["vite/client"]`; `tsconfig.functions.json` covers `functions/` with `"types": ["@cloudflare/workers-types"]`.

See [ADR 0002](docs/adr/0002-cloudflare-pages-functions.md).

---

## D-6. Production deploy on main branch

**Why:** Simplest possible branching model for a small team. `develop` → GitHub Pages staging preview; `main` → Cloudflare Pages production. No separate release branch needed.

---

## D-7. BrandMark uses the full 15-node network, not the simplified 7-node version

**Why:** The brand sheet shows the full knowledge-network graphic as the logo icon. The simplified 7-node version found in the design handoff HTML was a placeholder. The full network is shared from `src/data/network.ts` (`NETWORK_NODES`, `NETWORK_EDGES`) and rendered statically in `BrandMark` and animated in `NetworkArt`.

**Alternative considered:** Keep the simplified version for readability at small sizes — rejected after the brand sheet confirmed the full network is the intended mark.

---

## D-8. Perf test (`scripts/perf-test.mjs`) gates on bundle size first, timing second

**Why:** Wall-clock timing under CPU throttling in a shared/virtualized environment swings widely enough between back-to-back runs to flip pass/fail with no code change at all (observed ±40% on load time). A direct check of the main `app-*.js` chunk size is deterministic and is what actually caught the regression this test was built for — importing framer-motion in `routes.tsx` (the non-lazy root) pulled it out of the lazy per-page chunks and into the eager bundle, 340KB → 452KB, invisible to a human eyeballing the page. Timing (median of 3 runs, generous budgets) stays as a secondary signal for genuine main-thread cost, not the primary gate.

**Alternative considered:** Timing-only budgets — rejected as too noisy to trust in CI without averaging over many more runs than is practical per commit.

**Revisit when:** This runs in CI on dedicated (non-shared) runners, where timing variance would be low enough to tighten the timing budgets or promote them to a primary gate.

---

## D-9. Tailwind `darkMode` set to `['selector', '[data-theme="dark"]']`

**Why:** With no `darkMode` config, Tailwind defaults to the `media` strategy — `dark:` utilities only respond to the OS `prefers-color-scheme`, not the app's own theme toggle (which sets `data-theme` on `<html>`, see [D-4](#d-4-anti-fouc-inline-script-in-indexhtml)). That mismatch meant any component using `dark:` classes (e.g. `DarkCTA`) rendered the wrong colors whenever a visitor's OS preference didn't match their in-app toggle choice. Most components sidestep this by using CSS-custom-property-driven classes (`bg-surface`, `text-ink`, etc.) that flip automatically via the `[data-theme="dark"]` selector in `base.css` — those never needed `dark:` at all. This config change makes `dark:` utilities, where used, track the same attribute.

**Revisit when:** Never intentionally — this is the correct wiring; don't remove it to "fix" a future dark-mode-looks-wrong report without checking this first.

---

## D-10. Team member photos are linked via URL (Google Drive), not committed to the repo

**Why:** Team member entries in `team.json` (fr/en) carry a `photo` field — a direct image URL — instead of a local asset path under `public/`. The institute's workflow is to host photos on Google Drive and drop the link into the JSON, so non-technical staff can swap a photo without a PR or a rebuild-triggering asset commit. `Avatar` (`src/components/team/Avatar.tsx`) renders the URL as an `<img>` when set, falling back to a generated initials avatar (solid `--accent` background + initials) when `photo` is empty. `img-src` in `public/_headers` was widened accordingly, currently allowing `https://drive.google.com`, `https://lh3.googleusercontent.com` (Drive's real image-serving domains), and `https://randomuser.me` (temporary dev placeholder photos, see below).

A plain Drive "share" link (`drive.google.com/file/d/<ID>/view`) is an HTML viewer page, not an image — it will not render in an `<img>` tag. Use the thumbnail form instead: `https://drive.google.com/thumbnail?id=<ID>&sz=w800` (redirects to `lh3.googleusercontent.com`). The file must be shared as "Anyone with the link."

**Don't use `https://drive.google.com/uc?export=view&id=<ID>`** — as of 2026-08 it 303-redirects to `drive.usercontent.google.com`, which sends `Cross-Origin-Resource-Policy: same-site` on the image response. Browsers silently refuse to load that as a cross-origin `<img>` (no network error surfaces — the element just falls back to rendering its `alt` text), so photos linked this way appear blank on the live site even though the URL works fine when fetched directly (e.g. via curl). `thumbnail?...` avoids this because it lands on `lh3.googleusercontent.com`, which sets no CORP header.

**Photo spec:** square (1:1), at least 800×800px, headshot centered with shoulders visible and even margin on all sides. `Avatar` always crops with `object-cover` into whichever shape the section uses — a rounded rectangle in `MemberCard` (leadership/advisory-big, up to ~400px wide) or a circle in `AdvisorRow` (researchers/contributors, 56px). A square, centered source crops cleanly into both; an off-center or non-square source will crop faces oddly in one shape or the other. 800px covers the largest on-screen size (`MemberCard`, ~400px) at 2x for retina. Export as JPEG or WebP, ideally under 500KB — there's no resizing or CDN in front of Drive-hosted images, so the browser downloads the file at full size.

When a supplied photo doesn't meet spec (e.g. a tall full-body portrait instead of a centered square headshot — Patrick Foalem's Drive photo is one), don't re-crop the source file. Set an optional per-member `"photoPosition"` in `team.json` instead (CSS `object-position`, e.g. `"center top"`), which `Avatar`/`MemberCard` pass straight through to the `<img>`'s inline style. Omit the field for photos that already match spec — `object-cover`'s default centering is correct for those.

**Placeholder photos (current state):** all 19 members currently point to `https://randomuser.me/api/portraits/{men,women}/N.jpg` — generic stock headshots, not real people — as a stand-in until real Drive links are supplied. `randomuser.me` is a placeholder-only dependency; when real photos are ready, replace each `photo` value with the Drive direct-view URL for that person and drop `https://randomuser.me` from `img-src` in `public/_headers`.

**Alternative considered:** Commit photos to `public/team/`, referenced by local path — rejected because it puts photo updates behind a PR and a deploy, defeating the point of letting staff self-serve updates. **Update:** this was reconsidered for Patrick Foalem and Foutse Khomh specifically — see [D-13](#d-13-patrick-foalems-and-foutse-khomhs-photos-are-committed-locally-not-drive-hosted).

**Revisit when:** Photo count or load performance makes an unmanaged external host (no resizing, no CDN cache control) a real problem — a proper asset pipeline (Cloudflare Images, or committed + optimized files) would replace this.

---

## D-13. Patrick Foalem's and Foutse Khomh's photos are committed locally, not Drive-hosted

**Why:** Both photos were supplied as local files (not Drive share links) and are small (139KB, 35KB), so they were committed to `public/team/` (`patrick-foalem.jpg`, `foutse-khomh.webp`) and referenced by local path instead of routed through Google Drive. This sidesteps the CORP-header fragility documented above ([D-10](#d-10-team-member-photos-are-linked-via-url-google-drive-not-committed-to-the-repo)) entirely for these two confirmed, stable photos. The general Drive-hosted, self-serve workflow in D-10 still stands for placeholder swaps and future members — this is a per-photo exception, not a reversal of the convention.

**Update (2026-10-13):** Dmytro Humeniuk's photo follows the same exception (`public/team/dmytro-humeniuk.webp`). The same day, all three committed photos were background-removed and recomposited onto one shared backdrop at 400×400 with matched framing (recipe in [docs/pages/team.md](docs/pages/team.md#how-team-photos-work)), which also departs from D-10's "don't re-crop, use `photoPosition`" advice: `photoPosition` can shift a crop but can't zoom in or change a background. 400px is 4× the 96px avatar. The original, unprocessed photos are in git history.

**Revisit when:** A local-only convention is chosen deliberately for all team photos (would fully supersede D-10), or these two photos need to change again — at that point, either update the committed file directly or move back to a Drive link using the `thumbnail?...` form.

---

## D-11. Academic partner logos on the homepage are hotlinked from Wikimedia Commons and partner sites

**Why:** The "Partenaires & collaborations" section (`home.json` → `partners.categories`) renders real logos for IVADO, Mila, Polytechnique Montréal, Université de Montréal, McGill University and HEC Montréal — chosen as IVADO's actual consortium partner universities (Université Laval, the fifth, was dropped: its only available Commons file is a ~5MB SVG, too heavy for a homepage image). Each `logo` field is a direct image URL, sourced either from Wikimedia Commons (`upload.wikimedia.org`) or, for IVADO, its own site header asset (`ivado.ca`) since no clean Commons file existed for it. `img-src` in `public/_headers` was widened to allow both hosts. `HomePage.tsx` renders each in a fixed `bg-white` card (not the theme-following `bg-surface`) so logos with dark or colored elements stay legible in both light and dark site themes — same reasoning as [D-9](#d-9-tailwind-darkmode-set-to-selector-data-themedark).

**Caution for future edits:** several Commons files under plausible-looking names (e.g. `McGill_(logo).svg`, `Université-de-Montréal_(logo).svg`) turned out to be a generic black-box placeholder template reused across unrelated Montreal-borough articles, not the institution's real logo — confirmed by inspecting the SVG source (`sodipodi:docname` referenced a different place entirely) and a rendered screenshot. Don't trust a Commons filename or a search-engine summary alone; render the candidate image and look at it before wiring it in.

**Alternative considered:** Commit logo files to `public/partners/` — likely the better long-term home (stable, no dependency on a third party's file staying put), but skipped for now since these are still placeholder-quality picks pending each institution's actual permission/brand-usage confirmation, not final assets worth committing to the repo yet.

**Revisit when:** Real partnerships are confirmed and the institute has permission to display each logo — at that point, source each institution's actual brand-kit asset (not a scraped Commons or third-party-site file) and commit it to `public/partners/`. Same trigger for making the logos clickable through to each partner's homepage (see TODO in `HomePage.tsx`) — displaying a logo already implies a relationship; linking out to the partner's own site firms that claim up further, so it should wait for the same confirmation.

---

## D-12. WeekPaper kept its name after moving from a weekly to a bi-weekly release cadence

**Why:** The series switched from a weekly to a bi-weekly episode schedule, but the `WeekPaper` brand name (product name, YouTube channel, page title) was kept as-is rather than renamed. Copy on the WeekPaper page (`weekpaper.json`, fr/en — hero h1, meta description, subscribe lead) was updated to say "every two weeks" / "toutes les deux semaines" instead of "every week" / "chaque semaine". Renaming would cost the established YouTube branding and any inbound links/SEO for a cosmetic mismatch that plenty of recognizable series live with (name outlives an early cadence choice).

**Revisit when:** The cadence changes again, or if audience feedback shows the name is genuinely causing confusion about release frequency.

**Update (2026-09-06):** Cadence reverted back to weekly. Copy in `weekpaper.json` (fr/en — hero h1, meta description, subscribe lead) restored to "every week" / "chaque semaine". The name-vs-cadence mismatch this entry was about no longer applies; kept here for history per the "update, don't delete" convention.

## D-14. Content icons are self-hosted SVGs in `public/icons/`, not hotlinked from Iconify

**Why:** Category/pillar icons on Home, About and WeekPaper used to be `<img>` URLs pointing at `api.iconify.design/mdi:<name>.svg?color=...`. In October 2026 Iconify stopped serving that URL form (404, only `mdi/<name>.svg` still works), and every icon on the site went blank at once with no deploy on our side. The icons are now downloaded once with the brand color baked in (`public/icons/<name>-<hex>.svg`) and served same-origin, so a third-party API change can't break them, and `api.iconify.design` was dropped from the CSP `img-src`.

**Alternative considered:** Switching to the `mdi/<name>.svg` URL form. A one-line fix, but it keeps a runtime dependency on a free API that has already changed under us once. Bundling an icon library (e.g. `@mdi/js`) was also possible, but the icon is chosen per item in i18n JSON, so a plain path fits the existing content model with no code change.

## D-15. Research Summary and WeekPaper submissions are emailed as Resend attachments, not stored

**Why:** The submission form on `/research-summaries` collects a Word/PDF summary and an optional photo. Every submission is reviewed by a person before anything is published, so the file only has to reach the team's inbox. `POST /api/research-summary` reuses the contact form's Turnstile + Resend setup and attaches the files to an email to `CONTACT_EMAIL_TO`. That adds no new binding, bucket, secret or retention policy. _Update 2026-11-12:_ WeekPaper and Research Summary submissions now go to the editorial inbox, `EDITORIAL_EMAIL_TO` (editoriale@gamainstitute.ca), falling back to `CONTACT_EMAIL_TO` when unset so no submission is lost before the variable is configured. Limits (10MB summary, 5MB photo) live in `src/types/researchSummary.ts`, are checked on both client and server, and stay well under Resend's 40MB per-email cap.

**Alternative considered:** Uploading to an R2 bucket and emailing a link. That's more robust for large files and keeps attachments out of mailboxes, but it needs a bucket binding, access control on the stored files and a cleanup policy, all for a low-volume, human-reviewed flow.

**Revisit when:** submissions regularly hit the size limits, volume grows enough that inbox triage becomes the bottleneck, or published summaries need to be served from the site itself (at that point the files need a real home anyway).

**Note (2026-10-31):** the WeekPaper presentation form (`POST /api/weekpaper-submission`) follows the same pattern. Its video is collected as a share link (Drive, Dropbox…), not an upload, since talk-length videos are far over any email limit. Only the slides (≤15MB) and photo (≤5MB) are attached.

## D-16. The `legal` i18n namespace is registered lazily by the legal page chunk

**Why:** `src/i18n/index.ts` imports every namespace eagerly, so its JSON ships in the main bundle on every page (see the gotcha in docs/pages/README.md). The Privacy Policy and Terms are several KB of text per language and are only needed on `/privacy` and `/terms`. `LegalDocument.tsx` calls `i18n.addResourceBundle(lang, 'legal', …)` when its module loads, so the text lands only in the lazily loaded legal chunk while still living in `src/i18n/locales/{fr,en}/legal.json` like all other copy.

**Alternative considered:** Registering it in `src/i18n/index.ts` like every other namespace. Simpler and consistent, but it adds the legal text to every page's initial download for no benefit.

**Revisit when:** another large, single-page namespace appears. At that point, generalize this into a small per-page namespace loader rather than repeating the pattern.

**Update 2026-12-24:** the `opportunities` namespace (Opportunities page, about 3 KB per language) repeats the pattern in `OpportunitiesPage.tsx`. Two copies of four lines don't call for a loader yet; a third single-page namespace would.

## D-17. Original content and published contributions are licensed CC BY 4.0

**Why:** The Open Access Policy (`/open-access`, modelled on the [Montreal AI Ethics Institute's](https://montrealethics.ai/our-open-access-policy/)) puts the site's original content, Research Summaries, WeekPaper episodes and the downloadable guides and templates under Creative Commons Attribution 4.0. The Institute's goal is reach, including translations, and CC BY allows any reuse with credit without anyone having to ask. Contributors keep their copyright and agree to CC BY publication through the submission consent box and the Terms' Contributions section, so every published item can carry the same licence. Brand elements, photos of people, partner logos, third-party figures, the summarized papers and course materials are excluded.

**Alternative considered:** CC BY-NC 4.0 (or the previous "personal, educational, non-commercial" wording in the Terms). It keeps control over commercial reuse, but makes translations and reuse by companies, publishers and some open platforms ambiguous, and NC is not considered an open licence under most open access definitions.

**Revisit when:** a contributor or partner needs different terms for a specific item (mark it "unless otherwise noted" on that item), or before anything is published under CC BY if the Institute wants to restrict commercial use. A CC licence cannot be withdrawn for copies already made, so a switch only applies to content published afterwards.

## D-18. Downloadable Word guides and templates are served from Google Drive, not `public/downloads/`

**Why:** The team maintains these documents in a shared Google Drive folder and edits them there. Linking each file's direct-download URL (`drive.google.com/uc?export=download&id=…`, collected in `DOWNLOADS` in `src/constants/index.ts`) means a new version uploaded to the same Drive file ("Manage versions") is live immediately, with no commit or deploy, and the site never ships a stale copy. Before the switch, 5 of the 6 self-hosted copies had already drifted from the Drive versions.

**Alternative considered:** Keeping the files in `public/downloads/`. Same-origin, no dependency on Drive sharing settings, and versioned in git, but every document edit needs a developer and a deploy.

**Revisit when:** a file's sharing is changed and the link breaks (visitors land on a Google sign-in page), Drive starts interposing a warning page (it does for files over ~100MB), or the team stops using Drive. The `.pptx` slide template is not in the Drive folder yet and is still self-hosted.

**Note (2026-11-02):** superseded. The guides are now web pages (D-19), and the Word research summary templates were dropped too: the writing guide page replaces them. Nothing is served from Drive any more; the only download left is the self-hosted `.pptx` slide template.

## D-19. The Publication Guidelines are Markdown files rendered by a small in-house renderer

**Why:** The contributor guides (research summary, WeekPaper, finding papers) were Word downloads; they are now a single page, "GAMA Institute Publication Guidelines" (`/publication-guidelines`), on the model of freeCodeCamp's publication style guide: about 3,000 words per language with tables, code blocks, screenshots and checklists. Locale JSON, the convention for all other copy, is impractical for that: every paragraph becomes an escaped string and tables become nested arrays. The text instead lives in `src/content/publication-guidelines/{fr,en}.md`, imported with `?raw`, and is rendered by `src/components/guides/Markdown.tsx` (about 150 lines). It supports only the syntax the guides use, adds no dependency, resolves internal links to router `Link`s and `download:<key>` to `DOWNLOADS`, and adds the deploy base path to images.

**Alternative considered:** `react-markdown` + `remark-gfm` (or `marked`). Full CommonMark/GFM support, but tens of KB more in the guide chunk, plus extra wiring for router links and base paths. Also considered: keeping the guidelines as JSON blocks like the legal pages (D-16), which works for prose sections but not for tables, code and figures.

**Revisit when:** the guides need syntax the renderer doesn't handle (nested lists, footnotes), or the site gets more long-form content (blog). At that point a Markdown library or a content collection is worth its weight. (2026-11-03: the Research Summary pages now use the same renderer, see D-20.)

## D-20. Each published Research Summary is a page on the site, its text in Markdown, its listing data in locale JSON

**Why:** Validated summaries are read on the site itself (`/research-summaries/:id`), like articles on freeCodeCamp, rather than linked elsewhere. The listing data (title, author, axis, date, original publication) stays in `items[]` of `research.json`, which the list page already reads and which needs a translated title; the text, several hundred words with headings and tables, is Markdown in `src/content/research-summaries/<id>/en.md`, rendered by the D-19 renderer. Summaries are written in English (Publication Guidelines), so `fr.md` is optional and the French site falls back to the English text with a note. Pages are prerendered via vite-react-ssg's `getStaticPaths`, with ids read from `research.json`.

**Update (2026-12-24):** the listing data moved out of `items[]` of both `research.json` files into `src/content/research-summaries/summaries.json`: one record per summary, the language-neutral facts once and a `fr`/`en` block for the title, description, bio and papers, read through `loadSummaries()` (`catalogue.ts`). Same pattern and reasons as the WeekPaper episodes (D-24): the facts were copied by hand in two files, the route's ids came from the French file alone, and a summary without its Markdown only failed at runtime; now the build fails.

**Alternative considered:** one Markdown file per summary with all metadata in front matter, the list built from the files. One place per summary, but the list page would then have to load every text (or a build step would have to extract the front matter), and the French title would need its own field anyway.

**Revisit when:** there are more than a few dozen summaries. The texts are imported eagerly into the summary page's chunk, so it grows with each one; switch to a non-eager `import.meta.glob` loaded in the route's `lazy`, or to a content collection.

## D-21. Each research topic has one fixed colour, set in code, not per item in content

**Why:** Topic tags (WeekPaper episodes, Research Summaries, Training courses) used to take a `tagVariant` chosen per item in the JSON, from only three colours for five topics. Unrelated topics shared a colour (AI and Cloud were both teal), and the same topic looked different from one page to the next. Now `TopicTag` maps each topic key to one of the five brand gradient stops (`TOPIC_COLORS`): AI copper, software engineering amber, cloud sage, responsible AI mid teal, cybersecurity teal. Content only gives the topic. Text shades are darker (light theme) or lighter (dark theme) variants of each colour, checked for at least 4.5:1 contrast.

**Alternative considered:** one neutral style for every topic tag, relying on the text alone. Calmer, but visitors lose the at-a-glance cue, and the brand palette has exactly five colours for the five topics.

**Revisit when:** a sixth topic is added; the palette then needs a sixth colour that stays distinct from the others in both themes.

**Update (2026-12-24):** the colours live in `src/constants/brand.ts` with the light-theme text shades (`TOPIC_TEXT_LIGHT`), and the newsletter emails read them from there instead of keeping a copy. `TopicTag`'s classes still spell the shades out, because Tailwind only generates classes it finds written in the source; `tests/brand.test.ts` fails when they differ from `brand.ts`.

## D-22. Browser-only state (saved language, theme, today's date) is applied after hydration, not during the first render

**Why:** Pages are prerendered once at build time, in French, light theme, with that day's date. React requires the first browser render to match that HTML. Reading `localStorage` or `prefers-color-scheme` in the first render (the theme toggle did) or computing "3 days ago" from today's date made it differ, so React threw away the prerendered page on every load and re-rendered it from scratch, swallowing clicks made meanwhile. Reading the saved language through i18next's language detector didn't work either: the fixed `lng: 'fr'` needed for the prerender made the detector skip the lookup and overwrite the saved choice with `fr`. Now the first render always uses the build-time values; `useHydrated()` and the effects in `useTheme` and `RootLayout` switch to the visitor's values right after hydration. The anti-FOUC script (D-4) still applies the theme's colours before paint.

**Alternative considered:** prerender each page twice (`/en/...`) and pick the language by URL. No flash of French for English visitors and better SEO for English, but it doubles the pages and changes every URL; out of scope for a bug fix.

**Revisit when:** English visitors notice the brief French flash on load, or English SEO matters: then move to per-language URLs.

**Update 2026-12-24:** "the build date" is a constant, `__BUILD_DATE__` (YYYY-MM-DD, local time of the build, set once by `define` in `vite.config.ts`, typed in `src/types/build.d.ts`), so the prerender and the client bundle render the same date. The Opportunities page judges deadlines against it until `useHydrated()` turns true, then against today. A page that needs the date before hydration uses this constant, never `new Date()`.

## D-23. Newsletter emails are Resend Broadcasts sent from the production deploy workflow, bilingual, 1 hour after the episode goes live

**Why:** A WeekPaper episode is published every Thursday by deploying a new `featured` episode to `main`, so the alert hangs off that deploy: the `weekpaper-alert` job in `deploy-production.yml` runs after a successful deploy (links in the email then work) and schedules a Resend Broadcast to the newsletter audience. Broadcasts handle the per-contact unsubscribe link and the unsubscribed list, which a loop of single emails wouldn't. Safeguards: the Broadcast is named after the episode (`weekpaper-ep-07`) and never created twice, so unrelated deploys send nothing; an episode more than 3 days old is ignored, so a release that still features last week's episode doesn't email it; and it is scheduled 1 hour ahead (`SEND_AT`), leaving the team time to cancel it in the Resend dashboard. Subscribers' language isn't recorded, so every email is bilingual, French first, English below (the English half skips the thumbnail). The markup lives in `functions/_lib/newsletter.ts`, built from the locale JSON so nothing is written twice; the signup Function uses the same file for the welcome email, and `scripts/newsletter.mjs` runs it directly with Node's TypeScript support, which is why that file has no imports. The welcome email is a single email, not a Broadcast, so it has no per-contact unsubscribe link and asks people to reply instead. The same audience that site signups already land in is used as-is (D-3).

**Alternative considered:** a GitHub Actions cron every Thursday (decoupled from the deploy, but GitHub cron runs late and would fire even when no episode was published); a Cloudflare Worker cron (a second deployable just for this); pressing "Send" in the Resend dashboard each week (no code, but easy to forget and to get wrong). Per-language emails would need the language recorded at signup, which existing subscribers don't have.

**Send rules (2026-12-24):** every decision of `scripts/newsletter.mjs` (which flags combine, staging only for tests, the 3-day window, missing secrets) is made by `planSend()` in `scripts/newsletter-plan.ts`, with the clock passed in, and covered by `tests/newsletter-plan.test.ts`; the script and the workflows only carry it out.

**Links (2026-11-13):** every link and image in these emails points to the site, never straight to YouTube: an episode is `/week-paper#ep-N` (its card in the paginated grid, outlined), a summary `/research-summaries/<id>`. Links follow the environment that sends the email (`siteUrlFor`, `--env`); subscribers only ever get production links. The site has no page per episode; the anchor keeps old emails pointing at the right episode after it stops being featured.

**Revisit when:** the signup form records each subscriber's language (then send one language per contact), or more than one email a week goes out (then a digest or a schedule may beat per-episode Broadcasts).

## D-24. WeekPaper episodes live in one file for both languages, read through one catalogue module

**Why:** Each episode used to be written four times: the `featured` block and an `episodes.items` entry, in both `weekpaper.json` files. The date, video, duration and topic were copied by hand, and three readers (the page, the alert, the recap) each worked out the episode number from a label string with their own regex. Nothing checked that the copies agreed, and the alert emails every subscriber. Now `src/content/weekpaper/episodes.json` holds one record per episode, with the language-neutral facts once and `fr`/`en` title and body. `src/content/weekpaper/episodes.ts` (`loadEpisodes`) derives the featured episode (the newest), the labels, the anchor and a month's episodes, and refuses a malformed file, which fails the build and `npm test`. It is import-free and erasable-only, so `functions/_lib/newsletter.ts` can import it under Node as well as in the Worker bundle; that file's old "no imports" rule became "only relative `.ts` imports of files under the same rules". This is an exception to "all copy in i18n JSON" (like D-19 and D-20): an episode's text sits with its facts so publishing is one edit.

**Alternative considered:** keep the text in `weekpaper.json` and only move the facts out: an episode would then span three files instead of four blocks. Derive `featured` from `episodes.items[0]` without moving anything: still a copy per language.

**Update (2026-12-24, later the same day):** each catalogue is now checked once per load and handed around loaded: `src/content/weekpaper/index.ts` (`episodes`) and `src/content/research-summaries/summaries.ts` (`summaries`) for the pages, `loadContent()` for the emails, which then render from catalogues instead of raw JSON. The checks both catalogues share (dates, topics, newest first) are in `src/content/checks.ts`. `routes.tsx` still reads the raw summary ids, to keep the checks out of the main bundle.

**Revisit when:** episodes get a page of their own, or a CMS.

## D-25. Team members live in one file for both languages, like the episodes

**Why:** Every member was written twice, in `fr/team.json` and `en/team.json`, at the same array index. Only the role and bio differ between languages (and one affiliation, Concordia), yet a photo, a LinkedIn link or an affiliation had to be changed in both files, and a missing entry in one language left a blank card. `src/content/team/team.json` now holds one record per member per section: the facts once and a `fr`/`en` block for the role, the bio and, when its name is translated, the affiliation. `loadTeam()` (`team.ts`) checks it and gives each section in one language; the headings, hero and Join us cards stay in the `team` namespace. Same exception to "all copy in i18n JSON" as D-24, for the same reason. The members also left the main bundle (they were in a namespace loaded on every page).

**Alternative considered:** one record per person, with sections listing ids (Dr. Foalem is in two sections). Fewer copies of a photo path, but a member then spans two places in the file and each section still needs its own role; not worth it for one person.

**Revisit when:** members get pages of their own, or the same person appears in many sections.
