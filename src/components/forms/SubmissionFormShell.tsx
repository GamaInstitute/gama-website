import { PrivacyNotice } from '@/components/forms/LegalNotice'
import { Button } from '@/components/ui/Button'
import type { SubmissionForm } from './useSubmissionForm'

/**
 * Everything around a submission form's fields: intro and required note, the privacy notice,
 * the Turnstile container, the error line, cancel/submit, and the thank-you view after success.
 * Copy under `<prefix>.`: sub, required_note, error, cancel, submit, submitting, ok_title, ok_body, close.
 */
export function SubmissionFormShell({ sub, onClose, children }: { sub: SubmissionForm; onClose: () => void; children: React.ReactNode }) {
  const { t, prefix: k, state } = sub
  if (state === 'success') {
    return (
      <div className="text-center py-5">
        <h3 className="font-display font-semibold text-[1.4rem] text-ink">{t(`${k}.ok_title`)}</h3>
        <p className="text-ink-soft mt-3 mb-[22px]">{t(`${k}.ok_body`)}</p>
        <Button variant="ghost" onClick={onClose}>{t(`${k}.close`)}</Button>
      </div>
    )
  }

  return (
    <form onSubmit={sub.onSubmit} noValidate>
      <p className="text-ink-soft text-[0.94rem] -mt-2">{t(`${k}.sub`)}</p>
      <p className="text-ink-muted text-[0.8rem] mt-1.5 mb-[22px]">
        <span aria-hidden="true" className="text-[var(--accent-ink)]">*</span> {t(`${k}.required_note`)}
      </p>

      <div className="grid grid-cols-2 gap-[18px] max-[620px]:grid-cols-1">
        {children}
      </div>

      <PrivacyNotice className="mt-4" />

      {/* Invisible Turnstile container */}
      <div ref={sub.turnstileRef} />

      {state === 'error' && (
        <p className="text-red-600 text-[0.9rem] mt-3" role="alert">{t(`${k}.error`)}</p>
      )}

      <div className="flex justify-end gap-2.5 mt-6 flex-wrap">
        <Button type="button" variant="ghost" onClick={onClose}>{t(`${k}.cancel`)}</Button>
        <Button type="submit" variant="accent" disabled={state === 'submitting'}>
          {state === 'submitting' ? t(`${k}.submitting`) : <>{t(`${k}.submit`)} <span aria-hidden="true">→</span></>}
        </Button>
      </div>
    </form>
  )
}
