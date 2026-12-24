# Opportunities page

_Last verified: 2026-12-24_

- **Route:** `/opportunities`
- **Files:** [src/pages/OpportunitiesPage.tsx](../../src/pages/OpportunitiesPage.tsx)
- **i18n namespace:** `opportunities` → [src/i18n/locales/{fr,en}/opportunities.json](../../src/i18n/locales/fr/opportunities.json) (headings, steps, chip and tag labels, empty states, form copy). Registered lazily by the page itself, not in `src/i18n/index.ts`, so the main bundle doesn't carry it ([D-16](../../DECISIONS.md), like `legal`).
- **Opportunities:** [src/content/opportunities/opportunities.json](../../src/content/opportunities/opportunities.json), one record per opportunity in both languages, read through the loaded catalogue `opportunities` of [index.ts](../../src/content/opportunities/index.ts) (checked once by `loadOpportunities` in [opportunities.ts](../../src/content/opportunities/opportunities.ts): a malformed record fails the build and `npm test`).
- **Page-specific components:** [src/components/opportunities/OpportunityForm.tsx](../../src/components/opportunities/OpportunityForm.tsx)
- **Backend:** `POST /api/opportunity` → [functions/api/opportunity.ts](../../functions/api/opportunity.ts), the spec in [functions/_lib/opportunity.ts](../../functions/_lib/opportunity.ts)
- **Tests:** [tests/opportunities.test.ts](../../tests/opportunities.test.ts) (the catalogue), [tests/submission.test.ts](../../tests/submission.test.ts) (the sharing form's intake)

Academic and professional opportunities in AI and software engineering (PhD and MSc positions, postdocs, internships, industry jobs, faculty posts, other), shared by the community and reviewed by the editors before they are listed. Built from the `opportunities.html` page of the "Gama Institute" Claude Design project.

## Section-by-section (rendering order)

| # | Section | Anchor id | Component(s) | Data |
|---|---|---|---|---|
| 1 | Hero + publishing steps | — | inline JSX | `hero.*`, `steps.*` |
| 2 | Category chips + list | `#opportunities` | inline JSX, `OpportunityRow` | `list.*`, `categories.*`, `opportunities.json` |
| 3 | Call-to-action band | — | inline JSX | `cta.*` |
| — | Sharing modal | — | `Modal tone="light"` + `OpportunityForm` | `form.*` |

### 1. Hero

Same layout as the Research Summaries hero: eyebrow, h1, lead and a "Partager une opportunité" button on the left; the three publishing steps (submission, review, publication) as numbered pills and a note on the right.

### 2. Chips and list

`opportunities.view(lang, filter, today)` gives everything the section shows: the open opportunities (deadline today or later, or `"rolling"`), soonest deadline first with rolling ones last, filtered by category, and the categories that have an open opportunity. The page holds no filtering or sorting logic.

- **Chips:** "Toutes" plus the six categories, in `OPPORTUNITY_CATEGORIES` order. A category with nothing open is shown but disabled. With nothing open at all, the chips are hidden and `list.none` shows instead.
- **Row:** category tag (colour fixed per category in `CATEGORY_TAG`: copper for PhD & MSc, teal for postdoc and faculty, neutral otherwise; never the topic colours, categories aren't research areas), title linking to the offer in a new tab, organisation · field, description, location, deadline (`formatEpisodeDate`, or `list.rolling`), and a "Voir l'offre ↗" link. Below 1000px the row folds to two columns, below 560px to one.
- **`today`:** the build date (`__BUILD_DATE__`, set in `vite.config.ts`) during the prerender and the first browser render, then the visitor's date once hydrated (`useHydrated`, [D-22](../../DECISIONS.md)). So the static HTML lists what was open on the build day, and an opportunity that closed since then disappears right after the page loads, without a hydration mismatch. Nothing needs to be redeployed when a deadline passes; the next build simply leaves it out of the HTML too.

### 3. Call-to-action band

A bordered box with `cta.title`, `cta.body` and the same button as the hero.

## Sharing flow

`OpportunityForm` collects the title, organisation, link (https) and email (required), the location, category, field, deadline (a date input) and description (optional), and a required consent box (Terms and Privacy Policy, permission to publish the opportunity without the email). `PrivacyNotice` sits under the form (inside `SubmissionFormShell`).

1. The form is fields only, inside `SubmissionFormShell`, with the lifecycle in `useSubmissionForm` (`src/components/forms/`), with no file slots. Fields are validated with `makeOpportunitySchema` from [src/types/opportunity.ts](../../src/types/opportunity.ts), the schema the Function uses; `maxLength` comes from it, and the description hint shows its limit through `{{max}}`.
2. An invisible Turnstile token is solved, and the fields are posted as `multipart/form-data` to `/api/opportunity`.
3. The Function runs the spec through `handleSubmission` ([functions/_lib/submission.ts](../../functions/_lib/submission.ts)): it re-validates, verifies Turnstile and emails the editorial inbox (`EDITORIAL_EMAIL_TO`, falling back to `CONTACT_EMAIL_TO`) with every field, the category's French label (from `fr/opportunities.json`), the sender as reply-to and the consent time. A spec with no file slots gets no "Pièces jointes" row.

Nothing is stored ([D-15](../../DECISIONS.md)): an editor publishes an opportunity by adding it to `opportunities.json`. Like the other forms, this only works on Cloudflare Pages (production, or `npm run dev:cf`), not on the GitHub Pages staging build.

## Recipes

**Publish an opportunity.** Add one record to `src/content/opportunities/opportunities.json` (any position: the page sorts by deadline):

- `id`: a slug, unique (`mila-postdoc-rai-2027`);
- `category`: `phd`, `postdoc`, `intern`, `ind`, `fac` or `other`;
- `organization`: the same in both languages;
- `url`: the original offer, https;
- `deadline`: the last day to apply, `YYYY-MM-DD`, or `"rolling"` when there is none;
- `published`: the day it goes on the site, `YYYY-MM-DD`, not after the deadline;
- a `fr` and an `en` block, each with `title`, `field`, `description` (one or two sentences) and `location` (city, country, or "Hybride · Québec").

Run `npm test`: it names any mistake. A past-deadline record never shows, so old ones can stay in the file or be removed at any time.

**Add a category.** Add its key to `OPPORTUNITY_CATEGORIES` in `src/content/opportunities/opportunities.ts` (the order is the chips' order), its `chip` and `tag` labels under `categories` in both locale files (a test checks both languages), and its colour in `CATEGORY_TAG`.

**Change a field limit.** Edit `makeOpportunitySchema` in `src/types/opportunity.ts`; the form and the Function follow.

## Not carried over from the design

- Its header's "Recherche" dropdown, the "Faire un don" button and its new footer columns. Its "Communauté" dropdown is adopted: the page sits there with Research Summaries (`NAV_ITEMS` in `Header.tsx`), and has one footer link.
- Its "Communauté / Opportunités" breadcrumb (the eyebrow carries it) and its seven sample rows with their "Contenu d'exemple" notice: the list starts with one real opportunity.
- Its form's "Type d'opportunité" is called "Catégorie" here, like the chips. The design's "Validation GAMA" step keeps its name in the copy; the docs and the code say the editors review submissions.
