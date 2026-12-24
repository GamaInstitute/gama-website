// The site's two languages. Import-free: the catalogues and the emails load it under plain Node too.
export const LANGS = ['fr', 'en'] as const
export type Lang = typeof LANGS[number]

/** The site language for i18next's current language: English when it starts with "en", else French (the default). */
export const toLang = (language: string | undefined): Lang => language?.startsWith('en') ? 'en' : 'fr'
