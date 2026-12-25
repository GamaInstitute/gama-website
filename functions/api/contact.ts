import type { PagesFunction } from '@cloudflare/workers-types'
import { handleContact, contactDeps, type ContactEnv } from '../_lib/contact'
import frCommon from '../../src/i18n/locales/fr/common.json'

// The email is in French: the French labels of the form's subjects
const labels = frCommon.contact_form.subjects

export const onRequestPost: PagesFunction<ContactEnv> = ({ request, env }) => handleContact(request, labels, contactDeps(env))
