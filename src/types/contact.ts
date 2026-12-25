import { z } from 'zod'

export const ContactSubject = z.enum([
  'research',
  'supervision',
  'university',
  'industry',
  'training',
  'weekpaper',
  'press',
  'other',
])
export type ContactSubject = z.infer<typeof ContactSubject>
/** Each subject's label, in common.json contact_form.subjects (the form's options; the French one titles the email) */
export type ContactSubjectLabels = Record<ContactSubject, string>

// Full schema — used server-side (includes Turnstile token)
export const contactSchema = z.object({
  firstName:      z.string().min(1, 'Required').max(100),
  lastName:       z.string().min(1, 'Required').max(100),
  email:          z.string().min(1, 'Required').email('Invalid email').max(254),
  subject:        ContactSubject,
  message:        z.string().min(1, 'Message should not be empty').max(4000),
  turnstileToken: z.string().min(1, 'Required'),
})

/** The schema's error messages, from common.json contact_form.errors */
export type ContactFormMessages = { required: string; email: string; messageEmpty: string }

// Client form schema: localized messages, omits turnstileToken. Same limits as contactSchema.
export function makeContactFormSchema(m: ContactFormMessages) {
  return z.object({
    firstName: z.string().min(1, m.required).max(100),
    lastName:  z.string().min(1, m.required).max(100),
    email:     z.string().min(1, m.required).email(m.email).max(254),
    subject:   ContactSubject,
    message:   z.string().min(1, m.messageEmpty).max(4000),
  })
}

export type ContactPayload     = z.infer<typeof contactSchema>
export type ContactFormPayload = z.infer<ReturnType<typeof makeContactFormSchema>>
