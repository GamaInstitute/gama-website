// Brand constants shared by the site and the emails (functions/_lib/newsletter.ts loads this
// file under plain Node too): so only relative imports of import-free files, with their .ts
// extension, and only erasable TypeScript. Re-exported by src/constants/index.ts.
import type { Topic } from '../types/topic.ts'

export const BRAND_GRADIENT = 'linear-gradient(110deg, #B56418 0%, #D8942A 28%, #8EA57A 54%, #2A8C8A 76%, #165C71 100%)'

export const GRAD_STOPS = [
  { offset: 0,   hex: '#B56418' },
  { offset: 0.28, hex: '#D8942A' },
  { offset: 0.54, hex: '#8EA57A' },
  { offset: 0.76, hex: '#2A8C8A' },
  { offset: 1,   hex: '#165C71' },
] as const

// One colour per research topic, taken from the brand gradient, so a topic looks the same
// on every page (WeekPaper, Research Summaries, Training) and in the emails (D-21).
export const TOPIC_COLORS: Record<Topic, string> = {
  ai:    '#B56418',
  se:    '#D8942A',
  cloud: '#8EA57A',
  rai:   '#2A8C8A',
  sec:   '#165C71',
}

// Text of a topic tag in the light theme: a darker shade of its colour, at least 4.5:1 on the
// tag background. Tag.tsx has to spell its Tailwind classes out literally, so it repeats these;
// tests/brand.test.ts fails when the two differ.
export const TOPIC_TEXT_LIGHT: Record<Topic, string> = {
  ai:    '#8E4D11',
  se:    '#6B5A0A',
  cloud: '#4A6537',
  rai:   '#1B6B69',
  sec:   '#165C71',
}

export const SOCIAL_LINKS = {
  linkedin: 'https://www.linkedin.com/company/gamainstitute',
  facebook: 'https://www.facebook.com/profile.php?id=61592239571013',
  youtube:  'https://www.youtube.com/@gamainstitut',
  github:   'https://github.com/GamaInstitute',
} as const
