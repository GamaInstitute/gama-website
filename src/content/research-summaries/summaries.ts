// The Research Summary catalogue for the site, checked once when the module loads: a
// malformed summaries.json fails the build. Listing data only: the text of each summary is
// in ./index.ts, which only the summary page imports.
import data from './summaries.json'
import { loadSummaries } from './catalogue'

export { type SummaryItem, type Paper } from './catalogue'
export const summaries = loadSummaries(data)
