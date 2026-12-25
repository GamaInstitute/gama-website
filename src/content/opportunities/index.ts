// The opportunity catalogue for the site, checked once when the module loads: a malformed
// opportunities.json fails the build.
import data from './opportunities.json'
import { loadOpportunities } from './opportunities'

export { OPPORTUNITY_CATEGORIES, type Opportunity, type OpportunityCategory } from './opportunities'
export const opportunities = loadOpportunities(data)
