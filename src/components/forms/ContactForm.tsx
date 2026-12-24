import { useRef, useState, useMemo, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { makeContactFormSchema, ContactSubject, type ContactFormPayload } from '@/types/contact'
import { useTurnstileToken } from '@/hooks/useTurnstileToken'
import { FormField } from './FormField'
import { Button } from '@/components/ui/Button'
import { PrivacyNotice } from './LegalNotice'

type FormState = 'idle' | 'submitting' | 'success' | 'error'

interface ContactFormProps {
  defaultSubject?: ContactSubject
}

export function ContactForm({ defaultSubject }: ContactFormProps) {
  const { t: tc, i18n } = useTranslation('common')
  const t = (key: string) => tc(`contact_form.${key}`)
  const [formState, setFormState] = useState<FormState>('idle')
  const turnstileRef = useRef<HTMLDivElement>(null)

  const schema = useMemo(
    () => makeContactFormSchema({ required: t('errors.required'), email: t('errors.email'), messageEmpty: t('errors.message_empty') }),
    [i18n.language],
  )

  const {
    register,
    handleSubmit,
    trigger,
    formState: { errors, isSubmitted },
  } = useForm<ContactFormPayload>({
    resolver: zodResolver(schema),
    defaultValues: defaultSubject ? { subject: defaultSubject } : undefined,
  })

  useEffect(() => {
    if (isSubmitted) trigger()
  }, [i18n.language, isSubmitted, trigger])

  const getToken = useTurnstileToken(turnstileRef)

  const onSubmit = handleSubmit(async (data) => {
    setFormState('submitting')
    try {
      const token = await getToken()
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, turnstileToken: token }),
      })
      if (!res.ok) throw new Error('Server error')
      setFormState('success')
    } catch {
      setFormState('error')
    }
  })

  if (formState === 'success') {
    return (
      <div className="bg-surface border border-hairline rounded-lg p-[clamp(24px,3vw,36px)] text-center">
        <p className="font-display text-[1.4rem] font-semibold text-ink">
          {t('success_title')}
        </p>
        <p className="text-ink-soft mt-2">
          {t('success_body')}
        </p>
      </div>
    )
  }

  return (
    <form
      onSubmit={onSubmit}
      className="bg-surface border border-hairline rounded-lg p-[clamp(24px,3vw,36px)]"
      noValidate
    >
      <h2 className="font-display text-[1.5rem] font-semibold text-ink mb-1.5">
        {t('title')}
      </h2>
      <p className="text-ink-soft mb-6">
        {t('intro')}
      </p>

      <div className="grid grid-cols-2 gap-[18px] max-[620px]:grid-cols-1">
        <FormField
          id="fn"
          label={t('first_name')}
          type="text"
          placeholder={t('first_name_placeholder')}
          error={errors.firstName?.message}
          {...register('firstName')}
        />
        <FormField
          id="ln"
          label={t('last_name')}
          type="text"
          placeholder={t('last_name_placeholder')}
          error={errors.lastName?.message}
          {...register('lastName')}
        />
        <FormField
          id="em"
          as="input"
          label={t('email')}
          type="email"
          placeholder={t('email_placeholder')}
          fullWidth
          error={errors.email?.message}
          {...register('email')}
        />
        <FormField
          id="sub"
          as="select"
          label={t('subject')}
          fullWidth
          error={errors.subject?.message}
          {...register('subject')}
        >
          {ContactSubject.options.map(subject => (
            <option key={subject} value={subject}>{t(`subjects.${subject}`)}</option>
          ))}
        </FormField>
        <FormField
          id="msg"
          as="textarea"
          label={t('message')}
          placeholder={t('message_placeholder')}
          fullWidth
          error={errors.message?.message}
          {...register('message')}
        />
      </div>

      {/* Invisible Turnstile container */}
      <div ref={turnstileRef} />

      {formState === 'error' && (
        <p className="text-red-600 text-[0.9rem] mt-3">
          {t('error')}
        </p>
      )}

      <div className="mt-[22px] flex items-center gap-4 flex-wrap">
        <Button type="submit" variant="accent" disabled={formState === 'submitting'}>
          {formState === 'submitting' ? t('sending') : t('send')}
        </Button>
      </div>

      <PrivacyNotice className="mt-4" />
    </form>
  )
}
