import { z } from 'zod'
import { httpsUrl, consentField, type FieldMessages } from './researchSummary.ts'
import { OPPORTUNITY_CATEGORIES } from '../content/opportunities/opportunities.ts'
import { isIsoDate } from '../content/checks.ts'

// "Share an opportunity" (/opportunities), POST /api/opportunity: text fields only, no files.
// Only the title, organisation, link, email and consent are required.
const optional = (max: number) => z.string().trim().max(max).optional().default('')

export function makeOpportunitySchema(m: FieldMessages) {
  return z.object({
    title:        z.string().trim().min(1, m.required).max(200),
    organization: z.string().trim().min(1, m.required).max(200),
    location:     optional(120),
    category:     z.union([z.literal(''), z.enum(OPPORTUNITY_CATEGORIES)]).optional().default(''),
    field:        optional(120),
    // From an <input type="date">: a real day as YYYY-MM-DD, or empty. The browser can't send anything
    // else, so the message only matters to a hand-made request.
    deadline:     z.union([z.literal(''), z.string().refine(isIsoDate, m.required)]).optional().default(''),
    url:          httpsUrl(m.url),
    description:  optional(1000),
    email:        z.string().trim().min(1, m.required).email(m.email).max(254),
    consent:      consentField(m.consent),
  })
}

// Server-side copy with plain English messages (only seen in 422 response bodies)
export const opportunitySchema = makeOpportunitySchema({
  required: 'Required',
  email:    'Invalid email',
  url:      'Invalid URL',
  consent:  'Consent required',
})

export type OpportunityFields = z.infer<typeof opportunitySchema>
