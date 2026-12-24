import { makeOpportunitySchema } from '@/types/opportunity'
import { OPPORTUNITY_CATEGORIES } from '@/content/opportunities'
import { useSubmissionForm } from '@/components/forms/useSubmissionForm'
import { SubmissionFormShell } from '@/components/forms/SubmissionFormShell'
import { FormField } from '@/components/forms/FormField'
import { ConsentCheckbox, LegalText } from '@/components/forms/LegalNotice'

/** "Share an opportunity" (POST /api/opportunity): text fields only. Lifecycle in useSubmissionForm. */
export function OpportunityForm({ onClose }: { onClose: () => void }) {
  const sub = useSubmissionForm({
    ns: 'opportunities', prefix: 'form', endpoint: '/api/opportunity',
    makeSchema: makeOpportunitySchema, files: [],
  })
  const { t, form: { register, formState: { errors } } } = sub

  return (
    <SubmissionFormShell sub={sub} onClose={onClose}>
      <FormField id="op-t" required fullWidth label={t('form.op_title')} type="text" maxLength={sub.maxLength('title')} error={errors.title?.message} {...register('title')} />
      <FormField id="op-o" required label={t('form.organization')} type="text" autoComplete="organization" maxLength={sub.maxLength('organization')} error={errors.organization?.message} {...register('organization')} />
      <FormField id="op-l" label={t('form.location')} type="text" placeholder={t('form.location_ph')} maxLength={sub.maxLength('location')} error={errors.location?.message} {...register('location')} />
      <FormField id="op-c" as="select" label={t('form.category')} error={errors.category?.message} {...register('category')}>
        <option value="">{t('form.category_none')}</option>
        {OPPORTUNITY_CATEGORIES.map(c => <option key={c} value={c}>{t(`categories.${c}.tag`)}</option>)}
      </FormField>
      <FormField id="op-f" label={t('form.field')} type="text" maxLength={sub.maxLength('field')} error={errors.field?.message} {...register('field')} />
      <FormField id="op-d" label={t('form.deadline')} type="date" error={errors.deadline?.message} {...register('deadline')} />
      <FormField id="op-u" required label={t('form.url')} type="url" placeholder="https://" error={errors.url?.message} {...register('url')} />

      <div className="col-span-full flex flex-col gap-[7px]">
        <FormField
          id="op-desc"
          as="textarea"
          label={t('form.description')}
          rows={3}
          maxLength={sub.maxLength('description')}
          className="[&_textarea]:min-h-0"
          error={errors.description?.message}
          {...register('description')}
        />
        <small className="block text-[0.78rem] text-ink-muted">{t('form.description_hint', { max: sub.maxLength('description') })}</small>
      </div>

      <FormField id="op-e" required fullWidth label={t('form.email')} type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />

      <ConsentCheckbox id="op-consent" required error={errors.consent?.message} {...register('consent')}>
        <LegalText ns="opportunities" i18nKey="form.consent" />
      </ConsentCheckbox>
    </SubmissionFormShell>
  )
}
