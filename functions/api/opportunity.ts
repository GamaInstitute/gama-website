// POST /api/opportunity: an opportunity shared from /opportunities, emailed to the editorial
// inbox. The checks and the sending live in functions/_lib/submission.ts.
import { opportunitySubmission, categoryLabels } from '../_lib/opportunity'
import { submissionEndpoint } from '../_lib/submission'
import frOpportunities from '../../src/i18n/locales/fr/opportunities.json'

// The email is in French: the French labels of the categories
export const onRequestPost = submissionEndpoint(opportunitySubmission(categoryLabels(frOpportunities.categories)))
