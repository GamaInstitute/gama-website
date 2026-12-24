import type { Topic } from '@/types/topic'

export const ANIM = {
  REVEAL_DURATION: 0.7,
  REVEAL_EASE: [0.22, 1, 0.36, 1] as const,
  STAGGER_CHILD: 0.08,
  CARD_HOVER_Y: -4,
  CARD_HOVER_DURATION: 0.25,
  MODAL_DURATION: 0.2,
} as const

// Gradient, topic colours and social links: in brand.ts, which the emails load too
export { BRAND_GRADIENT, GRAD_STOPS, TOPIC_COLORS, TOPIC_TEXT_LIGHT, SOCIAL_LINKS } from './brand'
export type { Topic }

export const CONTACT_EMAIL = {
  general: 'contact@gamainstitute.ca',
} as const

// Files offered for download. Only the PowerPoint slide template: the contributor
// guidelines are a web page (src/content/publication-guidelines/), not documents.
/** A site path from content files (e.g. "/team/x.webp") under the deploy base, which is
 *  not "/" on GitHub Pages. External URLs pass through unchanged. */
export function publicUrl(path: string) {
  return path.startsWith('/') ? import.meta.env.BASE_URL + path.slice(1) : path
}

export const DOWNLOADS = {
  slide_template: `${import.meta.env.BASE_URL}downloads/GAMA_Institute_Slide_Template.pptx?v=2026-11-06b`,
} as const

export type DownloadKey = keyof typeof DOWNLOADS

export const LS_KEYS = {
  theme: 'gama-theme',
  lang:  'gama-lang',
} as const
