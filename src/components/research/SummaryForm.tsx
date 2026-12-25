import { makeResearchSummarySchema, RESEARCH_SUMMARY_FILES } from '@/types/researchSummary'
import { useSubmissionForm } from '@/components/forms/useSubmissionForm'
import { SubmissionFormShell } from '@/components/forms/SubmissionFormShell'
import { FormField } from '@/components/forms/FormField'
import { FileField } from '@/components/forms/FileField'
import { AiDisclosureField } from '@/components/forms/AiDisclosureField'
import { ConsentCheckbox, LegalText } from '@/components/forms/LegalNotice'

/** Research Summary submission (POST /api/research-summary). Lifecycle in useSubmissionForm. */
export function SummaryForm({ onClose }: { onClose: () => void }) {
  const sub = useSubmissionForm({
    ns: 'research', prefix: 'form', endpoint: '/api/research-summary',
    makeSchema: makeResearchSummarySchema, files: RESEARCH_SUMMARY_FILES,
  })
  const { t, form: { register, setValue, formState: { errors, isSubmitted } } } = sub

  return (
    <SubmissionFormShell sub={sub} onClose={onClose}>
      <FormField id="rs-n" required label={t('form.name')} type="text" autoComplete="name" error={errors.name?.message} {...register('name')} />
      <FormField id="rs-e" required label={t('form.email')} type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
      <FormField id="rs-u" label={t('form.institution')} type="text" autoComplete="organization" error={errors.institution?.message} {...register('institution')} />
      <FormField id="rs-li" label={t('form.linkedin')} type="url" placeholder="https://linkedin.com/in/…" error={errors.linkedin?.message} {...register('linkedin')} />

      <div className="col-span-full flex flex-col gap-[7px]">
        <FormField
          id="rs-bio"
          required
          as="textarea"
          label={t('form.bio')}
          rows={2}
          maxLength={sub.maxLength('bio')}
          placeholder={t('form.bio_ph')}
          className="[&_textarea]:min-h-0"
          error={errors.bio?.message}
          {...register('bio')}
        />
        <small className="block text-[0.78rem] text-ink-muted">{t('form.bio_hint')}</small>
      </div>

      <FileField
        id="rs-ph"
        label={t('form.photo')}
        {...sub.fileField('photo')}
        hint={t('form.photo_hint', sub.limits('photo'))}
      />

      <FormField id="rs-t" required label={t('form.paper_title')} type="text" fullWidth error={errors.paperTitle?.message} {...register('paperTitle')} />
      <FormField id="rs-l" required label={t('form.paper_url')} type="url" placeholder="https://" fullWidth error={errors.paperUrl?.message} {...register('paperUrl')} />

      <FileField
        id="rs-f"
        label={t('form.summary')}
        {...sub.fileField('summary')}
        hint={
          <>
            {t('form.summary_hint', sub.limits('summary'))}{' '}
            <a className="font-semibold text-[var(--link)] hover:underline" href={`${import.meta.env.BASE_URL}publication-guidelines#research-summaries`} target="_blank" rel="noopener">
              {t('form.summary_guide')}
            </a>.
          </>
        }
      />

      <AiDisclosureField
        id="rs-ai"
        registration={register('aiDisclosure')}
        error={errors.aiDisclosure?.message}
        onDeclareNone={s => setValue('aiDisclosure', s, { shouldValidate: isSubmitted, shouldDirty: true })}
      />

      <ConsentCheckbox id="rs-consent" required error={errors.consent?.message} {...register('consent')}>
        <LegalText ns="research" i18nKey="form.consent" />
      </ConsentCheckbox>
    </SubmissionFormShell>
  )
}
