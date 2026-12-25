// The WeekPaper episode catalogue for the site, checked once when the module loads: a
// malformed episodes.json fails the build. The emails load the same file through
// loadContent() in functions/_lib/newsletter.ts.
import data from './episodes.json'
import { loadEpisodes } from './episodes'

export { episodeAnchor, parseEpisodeAnchor, type Episode, type FeaturedEpisode } from './episodes'
export const episodes = loadEpisodes(data)
