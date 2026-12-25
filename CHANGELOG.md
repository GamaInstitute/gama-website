# Changelog

All notable changes to this project will be documented in this file.
The format is based on [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/)
and this project adheres to [Semantic Versioning 2.0.0](https://semver.org/).

## [Unreleased]

### Added

- A festive logo in the header and footer from 1 December to 6 January, every year (the network wearing a Santa hat, with lights and baubles)
- Opportunités / Opportunities page (`/opportunities`): academic and professional opportunities in AI and software engineering, filtered by category, each linking to the original offer and hidden once its deadline has passed; anyone can share one with the "Partager une opportunité" form, which emails it to the editors for review. Launches with one opportunity, PhD and MSc positions in software quality at the University of Manitoba
- Newsletter: a monthly recap email, "Le mois en recherche" / "The Month in Research", sent to all subscribers from Actions → Newsletter (email `recap`): the month's infographic and links to each of that month's WeekPaper episodes. Sent once per month
- Team: the leadership section is now the Comité de pilotage (steering committee), with three new Scientific Advisors, Pr. Mohammad Hamdaqa, Pr. Heng Li and Pr. Emad Shihab; a new Formateurs (instructors) section below it; team cards now show each member's university or organization under their name

### Changed

- Home: the "chercheurs & collaborateurs" / "researchers & collaborators" figure now counts the people on the Team page by itself (9 today, shown as "09+") instead of a fixed "02+"
- Header: Research Summaries and Opportunities are grouped under a "Communauté" / "Community" menu, each with a one-line description; in the mobile menu they appear under a "Communauté" heading
- Privacy Policy: describes the opportunity sharing form (what it collects, that only the opportunity is published, never the sender's email, and how long it's kept)
- WeekPaper: publishing an episode is now one entry at the top of `src/content/weekpaper/episodes.json`, for both languages, instead of four blocks in the two `weekpaper.json` files; the newest entry is the featured episode and the subject of the email alert, and a malformed entry fails the build with a list of what's wrong
- Research Summaries: a published summary is one record in `src/content/research-summaries/summaries.json`, for both languages, instead of an entry in each `research.json`; a malformed record, or one without its `en.md` text, fails the build
- Research Summary and WeekPaper submission forms: when the server refuses a file, the message now appears under that file's field, not only as a general error
- Team: a member is one entry in `src/content/team/team.json`, for both languages, instead of an entry at the same position in each `team.json`; a malformed entry fails the build
- `npm test` runs unit tests: episode data checks and the newsletter emails, compared with saved snapshots

### Fixed

- Newsletter: the plain-text version of the welcome email now ends, like the other emails, with why the reader gets it (it only had the unsubscribe line)
- Newsletter: `node scripts/newsletter.mjs <email> --test=` with an empty address is refused; it used to be read as no test address, which would have scheduled the email to every subscriber
- Newsletter: the deploy job's alert step skips quietly when the Resend secrets are missing, before checking that the email's images are online, instead of failing on the images first
- WeekPaper: a link with a malformed episode address (such as `/week-paper#ep-%E0`) no longer leaves the page blank; it shows the episodes as usual
- Newsletter: people who subscribe on the site are now added to the newsletter's Resend segment, so they actually receive the newsletter emails

### Security

- Contact, newsletter and submission forms: when Cloudflare's Turnstile check can't be reached or gives an unreadable answer, the form is refused (403 `turnstile_failed`), and the reason is logged; it used to end in an unhandled error

## [1.2.0] - 2026-11-15

### Added

- Newsletter: the one-time email to people who subscribed before the newsletter existed can include a monthly recap, "Le mois en recherche" / "The Month in Research": the month's infographic (French or English) and links to each of that month's WeekPaper episodes on the site

## [1.1.1] - 2026-11-15

### Fixed

- The Research Summary and WeekPaper submission forms accepted links starting with `http://` although they ask for `https://`. Paper, video and LinkedIn links must now start with `https://`

## [1.1.0] - 2026-11-15

### Added

- Each WeekPaper episode has its own address on the site (for example `/week-paper#ep-7`): it opens the page of the episode list that contains it and highlights it. Newsletter emails link there, so every link in an email leads to the exact episode or Research Summary on the site
- Research Summary and WeekPaper submission forms: a required "AI-use disclosure" field, as the Publication Guidelines (section 6.4) require, with a one-click "I didn't use any AI tool" option. The editorial team sees it directly in the submission email
- More ways to subscribe to the newsletter, so visitors no longer have to scroll to the bottom of the home page: a "S'abonner à l'infolettre" button in the home page hero, a one-line sign-up under the home page video, a "Recevez les prochains résumés" box at the end of each Research Summary, and the footer's "Newsletter" link on every page now opens the sign-up window
- Newsletter emails. Every week, subscribers get the new WeekPaper episode by email (French and English in one email) about an hour after it goes live on the site. New subscribers get a welcome email right after signing up, and people who subscribed before the newsletter existed get a one-time email explaining what they'll receive. Every newsletter has an unsubscribe link
- Team page: a "Technical staff" section introducing Jordy Nouala (Operations Coordinator), Armand Meppa (Web Lead) and Christian Ngatchou (Editorial Lead)
- WeekPaper page: new "Present a paper on WeekPaper" section with the presentation format, the 6-part GAMA structure and downloadable guides and slide template, plus a form to submit a presentation (video link, slides, photo, YouTube title and description, YouTube-only or YouTube + LinkedIn). Submissions are emailed to the team for review
- Privacy Policy (`/privacy`) and Terms of Use (`/terms`) pages, in French and English, linked from the footer
- Open Access Policy (`/open-access`), in French and English, linked from the footer: the site's original content, Research Summaries, WeekPaper episodes and downloadable guides and templates are published under Creative Commons Attribution 4.0 (CC BY 4.0), with how to credit them, an attribution example and what the licence does not cover. The Terms of Use and both submission forms' consent boxes now state that accepted contributions are published under CC BY 4.0
- Research Summaries page (`/research-summaries`): community-written summaries of scientific papers, with search, topic filters and downloadable FR/EN writing templates. Students and early-career researchers can submit their own summary (Word or PDF, optional photo) through a form; submissions are emailed to the team for review. Listed in the main navigation and footer. Each published summary is read on its own page on the site (`/research-summaries/<id>`); the first one covers the move from AI coding assistants to AI teammates (the SE 3.0 vision of AI-native software engineering and AIDev, a study of 456,000 pull requests opened by AI coding agents on GitHub, in one summary with figures)
- Research Summaries are now numbered (RS. 1, RS. 2…), like WeekPaper episodes: the number shows as a badge before the topic and date in the list and on each summary's page

### Changed

- WeekPaper page: only the 10 most recent episodes are listed, and only topics with a listed episode get a filter. Older episodes stay reachable from their links (in past newsletters, for example) and open in an "Épisode des archives" box
- WeekPaper page: the episode list shows two rows at a time, with page buttons below, so the page stays short as the series grows
- Publication Guidelines: contributors now write the AI-use disclosure in the submission form instead of attaching it, and "Take this opportunity seriously" is shorter, no longer repeating "Why contribute"
- The newsletter sign-up now says what subscribers actually receive (the new WeekPaper episode every week, new Research Summaries, workshops and calls for contributions) instead of a monthly newsletter. The Privacy Policy now says Resend sends the newsletter and that its emails load the episode thumbnail from YouTube
- WeekPaper presentation and Research Summary proposals are now sent to the editorial team's inbox, editoriale@gamainstitute.ca, instead of contact@gamainstitute.ca. The Privacy Policy names both inboxes
- Topic tags now have one colour per research topic, the same on every page: AI, software engineering, cloud computing, responsible AI and cybersecurity are no longer shown in shared or mismatched colours, and the tags are easier to read in dark mode
- The contributor guides are now a single page, "GAMA Institute Publication Guidelines" (`/publication-guidelines`), in French and English, instead of Word downloads: how to write a Research Summary, how to present on WeekPaper, how GAMA reviews and publishes contributions, and how to find a paper (ACM and arXiv, with screenshots and query examples for each research axis). The Research Summaries and WeekPaper pages link to their section. The only download left is the PowerPoint slide template for WeekPaper
- Publication Guidelines updated to version 1.1 (November 2026): research-based tutorials accepted as Research Summaries, a mandatory table of contents, renamed research axes (AI4SE, SE4AI, Cloud Computing and MLOps, Cybersecurity, Responsible and Trustworthy AI), a requirement that every paper summarized or presented be published in an international peer-reviewed journal or conference (with a peer-review check for arXiv papers and advice on using AI to find papers from leading venues), and a policy on the responsible use of generative AI with its review process and consequences. Research Summary pages now show a table of contents, and, as on the Montreal AI Ethics Institute's summaries, the contributor's photo, bio and LinkedIn, and the original paper's title, authors and venue (or each paper's, when a summary covers several)
- The Publication Guidelines page is easier to navigate: requirements, tips and examples now have distinct styles, the side table of contents highlights the section being read, a "Sommaire" button on phones leads back to the contents, and the final checklist is a plain list
- WeekPaper: contributions must now relate to one of the Institute's five research axes (AI and machine learning, software engineering, cloud computing, cybersecurity, responsible AI), instead of "software engineering, AI or a related field"

### Fixed

- Signing up to the newsletter again after unsubscribing now subscribes you again; before, the sign-up said "thank you" but you stayed unsubscribed. Signing up with an address that is already subscribed no longer sends a second welcome email
- The footer's "Newsletter" link led to the Contact page, which has no sign-up form
- A newsletter sign-up that failed showed nothing; it now says so and asks to try again
- In the dark newsletter card, the email address being typed was dark text on a dark background
- Mistyped or outdated links (any address that doesn't exist on the site) no longer reload the page endlessly. They now show a "Page not found" page, in the site's layout, with links back to the home page and the contact page
- The English version is remembered again: visitors who switch to English no longer get the French site back on every new page or reload
- Pages no longer rebuild themselves right after loading, which sometimes swallowed a first click (for example on a WeekPaper topic filter) and briefly showed the wrong light/dark icon
- On the staging site (GitHub Pages), those icons, the Team photos and the Research Summary photos and figures were broken images, because their paths ignored the site's sub-folder

### Security

- Every form now explains, at the point of collection, how the information is used and where it goes, with a link to the Privacy Policy. The Research Summary and WeekPaper submission forms require explicit consent (Terms, Privacy Policy and publication) before sending, and the server rejects submissions without it. The newsletter form states what subscribers will receive and that they can unsubscribe at any time
- Embedded YouTube videos now use YouTube's privacy-enhanced mode (`youtube-nocookie.com`)

## [1.0.0] - 2026-11-12

### Fixed

- Category icons on the Home, About and WeekPaper pages (news cards, strategic pillars, playlists) were showing as broken images. They're now served from the site itself instead of an external icon service, so they can't break the same way again

### Added

- Team page: Dr. Dmytro Humeniuk added as instructor (Formateur), with photo and LinkedIn link
- WeekPaper page now lists every published episode ("Browse the series" / "Parcourir la série"), with topic filters; clicking an episode title opens it on YouTube

### Security

- Newsletter signup (`POST /api/newsletter`) now requires a verified Cloudflare Turnstile token, same invisible bot check already used on the contact form — previously open to unauthenticated scripted signups
- Removed `api.iconify.design` from the Content Security Policy's allowed image sources, since icons are now self-hosted
- Bumped `postcss` to patch an arbitrary `.map` file disclosure vulnerability (GHSA-r28c-9q8g-f849)

### Changed

- WeekPaper featured episode updated to Episode 5, "Quand un simple prompt peut attaquer votre base de données" / "When a simple prompt can attack your database" (`youtu.be/fc_XkwO7kCk`, 31:27, aired 2026-10-29), filed under a new "Cybersécurité" / "Cybersecurity" topic with its own filter chip
- WeekPaper featured episode updated to Episode 4, "Comment construire un système d'IA responsable ?" / "How do you build a responsible AI system?" (`youtu.be/yX2MjNb4Nbk`, 30:55, aired 2026-10-22), filed under a new "IA responsable" / "Responsible AI" topic with its own filter chip
- Team page photos now share the same light background and framing, so the leadership cards look consistent
- WeekPaper featured episode updated to Episode 2, "Pourquoi le code généré par l'IA est plus dangereux qu'on le pense" / "Why AI-generated code is more dangerous than you think" (`youtu.be/kl2gaCSaAK8`, 22:09, aired 2026-10-08)
- WeekPaper featured episode now plays the real Episode 1 video (`youtu.be/lFz45XSy_dk`, 23:31) instead of a placeholder loop. It no longer autoplays (click-to-play thumbnail), and the "Watch the episode" button now opens the video on YouTube instead of going nowhere
- Homepage "News & events" Research card now links to the published Empirical Software Engineering article (Springer, `doi.org/10.1007/s10664-025-10656-8`) instead of the arXiv preprint, and its date line now reads "EMSE Journal · April 2025" to show the venue
- Home page "Notre vision" video updated to the real vision video (`youtu.be/4ZHByQvt1Uk`) and no longer autoplays — shows the YouTube thumbnail with a click-to-play button instead
- Home page "Notre vision" intro copy updated to "Découvrez la vision qui guide GAMA Institute" / "Discover the vision that guides GAMA Institute"
- Contact email updated to `contact@gamainstitute.ca` (displayed on the Contact page and used as the contact-form recipient)
- About page "Strategic pillars" cards now show a category icon (flask, school, rocket, people — `mdi` set, brand-colored) instead of a plain gradient bar
- Team page "Équipe de direction" section now lists both real current team members (Patrick Loic Foalem as Founder and Principal Research Scientist, Foutse Khomh) in place of the placeholder roster. Photos are committed to `public/team/` per [D-13](DECISIONS.md), replacing the temporary hotlinks to their public academic/GitHub profiles
- `MemberCard` redesigned: larger circular centered photo (bio text removed to give it the room), role/title now shown above the name, and an optional LinkedIn badge pinned to the card's top-right corner when a member's `linkedin` URL is set
- Team page "Researchers" and "The people who move the work forward" (contributors) sections hidden pending real people to list — current entries were placeholder data
- Homepage "News & events" cards now show real content: the Research card links to Patrick Foalem's published paper on logging for responsible-ML auditing, and the Workshop card describes a session on how to read a research paper. Cards now show a brand-colored category icon over the gradient placeholder instead of a plain "image · category" label
- WeekPaper's newsletter modal now shows the same "Every month, receive: ..." perks list as the homepage newsletter section (new shared `NewsletterPerks` component), instead of WeekPaper-specific copy that implied a narrower episode-only alert — there's one shared subscriber list, not per-page segments, so the copy now matches
- WeekPaper featured episode updated to Episode 1 ("Vers une nouvelle vision du génie logiciel" / "Toward a new vision for software engineering"), replacing the placeholder Episode 24 content; no video is linked yet, so the player shows its gradient placeholder pending the actual recording
- Home page "Notre vision" video and WeekPaper's featured episode video both now play a "Coming soon" placeholder video (youtube.com/watch?v=Y-x0efG1seA) instead of the previous placeholder content, until each real video is ready
- `VideoPlayer` gained an `autoplay` prop (muted, looped, skips the click-to-start thumbnail) used by both placeholder videos above; YouTube's native controls stay visible so playback can still be paused, per WCAG 2.2.2
- All `VideoPlayer` embeds now pass `modestbranding=1&rel=0` to reduce YouTube's own branding and related-video suggestions

### Added

- New `Modal` UI primitive (`src/components/ui/Modal.tsx`) — portal-rendered, focus-trapped, closes on Esc or backdrop click, respects reduced-motion. WeekPaper page's "Email alert" button now opens the newsletter signup form in this modal instead of linking out to the generic Contact page
- Newsletter signups (`POST /api/newsletter`) now register the subscriber as a Resend Contact instead of being discarded — no separate CRM added, reuses the same Resend account as the contact form (see [D-3](DECISIONS.md))
- Team member photos: `team.json` (fr/en) carries a per-member `photo` URL field (Google Drive-hosted in production), rendered via the new `Avatar` component; falls back to a generated initials avatar on a solid accent background when no photo is set. Currently populated with `randomuser.me` stock placeholder headshots pending real photos
- Contact form now sends email via Resend (`POST /api/contact`) — requires `RESEND_API_KEY`, `CONTACT_EMAIL_TO`, and `CONTACT_EMAIL_FROM` in Cloudflare Pages env vars
- Favicon: SVG + PNG + Apple Touch Icon (`logo-icon.svg` / `logo-icon.png`)
- Five-page website: Home, About, WeekPaper, Team, Contact (Training page is built but held back for a later release)
- Bilingual support (French / English) with client-side language toggle via react-i18next; persisted in `localStorage`
- Dark mode with system-preference detection and manual toggle; persisted in `localStorage`
- Animated NetworkArt hero graphic — 15-node knowledge network with copper-to-teal gradient, Framer Motion entrance, reduced-motion fallback
- BrandMark SVG logo icon using the full 15-node network; Footer uses the STACKED brand variant
- Contact form with Cloudflare Turnstile invisible bot protection and Zod validation (`POST /api/contact`)
- Newsletter subscription stub endpoint (`POST /api/newsletter`)
- GitHub Actions workflows: staging (develop → GitHub Pages) and production (main → Cloudflare Pages)
- Keyboard-accessible skip-to-content link and reduced-motion support throughout

### Removed

- Homepage "Featured papers" cards (under the Research section) hidden pending a dedicated Research page, which will carry this content instead
- Homepage "Toutes les actualités" / "All news" link (News & events section) hidden — no news/archive page exists yet to point it to
- Team page "Conseil consultatif" / "Advisory board" section hidden — Foutse Khomh moved to the Leadership section alongside Patrick Foalem; `advisory.members` is now an empty array pending real advisory board members
- WeekPaper page "Épisodes récents" / "Recent episodes" section (browsable episode grid + topic filters) hidden pending real episodes — `episodes.items` in `weekpaper.json` was placeholder data

### Fixed

- `VideoPlayer` thumbnails were blurry — the component requested YouTube's `hqdefault.jpg` (480×360, 4:3) and stretched it to fill the 16:9 card. Now requests `maxresdefault.jpg` (1280×720) first, falling back to `hqdefault.jpg` if a given video has no maxres thumbnail
- Several images and videos were blocked on the deployed site by the CSP, which was missing their host domains: YouTube video thumbnails and playback (Home "Notre vision" section, WeekPaper episodes) needed `img.youtube.com`/`i.ytimg.com` in `img-src` and `www.youtube.com` in `frame-src`; About page pillar icons needed `api.iconify.design`; Team page photos for Patrick Loic Foalem and Foutse Khomh needed `avatars.githubusercontent.com` and `swat.polymtl.ca` in `img-src`
- Homepage news/events cards, featured papers, metrics bar, and WeekPaper playlists could vanish (opacity stuck at 0) after switching language, since translated card titles were used as React keys, which forced Framer Motion's scroll-triggered reveal to remount cards after their one-time `viewport={{ once: true }}` animation had already fired. Cards are now keyed by array index instead
- `VideoPlayer`'s play button icon was invisible on its white circle background — the SVG used `fill="var(--ink)"` as a presentation attribute, which didn't resolve; now hardcoded to the same dark ink color used elsewhere in the component
