import { makeWeekpaperSubmissionSchema, WEEKPAPER_FILES, PUBLISH_OPTIONS } from '@/types/weekpaperSubmission'
import { useSubmissionForm } from '@/components/forms/useSubmissionForm'
import { SubmissionFormShell } from '@/components/forms/SubmissionFormShell'
import { FormField } from '@/components/forms/FormField'
import { FileField } from '@/components/forms/FileField'
import { AiDisclosureField } from '@/components/forms/AiDisclosureField'
import { ConsentCheckbox, LegalText } from '@/components/forms/LegalNotice'

function Group({ children }: { children: React.ReactNode }) {
  return (
    <p className="col-span-full text-[0.7rem] font-bold tracking-[0.13em] uppercase text-[var(--accent-ink)] border-t border-hairline pt-4 mt-2.5 -mb-1 first:border-t-0 first:pt-0 first:mt-0">
      {children}
    </p>
  )
}

function Hint({ children }: { children: React.ReactNode }) {
  return <small className="block text-[0.78rem] text-ink-muted -mt-[11px] col-span-full">{children}</small>
}

/** WeekPaper presentation submission (POST /api/weekpaper-submission). Lifecycle in useSubmissionForm. */
export function PresentationForm({ onClose }: { onClose: () => void }) {
  const sub = useSubmissionForm({
    ns: 'weekpaper', prefix: 'submit', endpoint: '/api/weekpaper-submission',
    makeSchema: makeWeekpaperSubmissionSchema, files: WEEKPAPER_FILES,
    defaultValues: { publish: 'yt-li' },
  })
  const { t, form: { register, setValue, formState: { errors, isSubmitted } } } = sub

  return (
    <SubmissionFormShell sub={sub} onClose={onClose}>
      <Group>{t('submit.grp_you')}</Group>
      <FormField id="wp-n" required label={t('submit.name')} type="text" autoComplete="name" error={errors.name?.message} {...register('name')} />
      <FormField id="wp-e" required label={t('submit.email')} type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
      <FormField id="wp-u" label={t('submit.institution')} type="text" autoComplete="organization" error={errors.institution?.message} {...register('institution')} />
      <FormField id="wp-li" label={t('submit.linkedin')} type="url" placeholder="https://linkedin.com/in/…" error={errors.linkedin?.message} {...register('linkedin')} />
      <FormField
        id="wp-bio" required
        as="textarea"
        label={t('submit.bio')}
        rows={2}
        maxLength={sub.maxLength('bio')}
        fullWidth
        className="[&_textarea]:min-h-0"
        error={errors.bio?.message}
        {...register('bio')}
      />
      <Hint>{t('submit.bio_hint')}</Hint>
      <FileField
        id="wp-ph"
        label={t('submit.photo')}
        {...sub.fileField('photo')}
        hint={t('submit.photo_hint', sub.limits('photo'))}
      />

      <Group>{t('submit.grp_paper')}</Group>
      <FormField id="wp-t" required label={t('submit.paper_title')} type="text" fullWidth error={errors.paperTitle?.message} {...register('paperTitle')} />
      <FormField id="wp-a" required label={t('submit.paper_authors')} type="text" error={errors.paperAuthors?.message} {...register('paperAuthors')} />
      <FormField id="wp-l" required label={t('submit.paper_url')} type="url" placeholder="https://" error={errors.paperUrl?.message} {...register('paperUrl')} />

      <Group>{t('submit.grp_talk')}</Group>
      <FormField id="wp-v" required label={t('submit.video_url')} type="url" placeholder="https://" fullWidth error={errors.videoUrl?.message} {...register('videoUrl')} />
      <Hint>{t('submit.video_hint')}</Hint>
      <FileField
        id="wp-s"
        label={t('submit.slides')}
        {...sub.fileField('slides')}
        hint={t('submit.slides_hint', sub.limits('slides'))}
      />
      <FormField id="wp-yt" required label={t('submit.yt_title')} type="text" maxLength={sub.maxLength('ytTitle')} fullWidth error={errors.ytTitle?.message} {...register('ytTitle')} />
      <FormField id="wp-yd" required as="textarea" label={t('submit.yt_desc')} rows={4} maxLength={sub.maxLength('ytDescription')} fullWidth error={errors.ytDescription?.message} {...register('ytDescription')} />
      <Hint>{t('submit.yt_desc_hint')}</Hint>

      <Group>{t('submit.grp_pub')}</Group>
      <div role="radiogroup" aria-label={t('submit.publish_label')} className="col-span-full grid grid-cols-2 gap-2.5 max-[520px]:grid-cols-1">
        {PUBLISH_OPTIONS.map(opt => (
          <label
            key={opt}
            className="flex gap-2.5 items-start p-[14px] border border-hairline-2 rounded-md cursor-pointer transition-colors has-[:checked]:border-copper has-[:checked]:bg-[rgba(181,100,24,.06)] has-[:focus-visible]:shadow-[var(--ring)]"
          >
            <input type="radio" value={opt} className="mt-[3px] accent-[var(--copper)]" {...register('publish')} />
            <span>
              <b className="block text-[0.92rem] font-semibold text-ink">{t(`submit.publish.${opt}.title`)}</b>
              <small className="block text-[0.8rem] text-ink-muted mt-0.5 leading-[1.4]">{t(`submit.publish.${opt}.desc`)}</small>
            </span>
          </label>
        ))}
      </div>

      <AiDisclosureField
        id="wp-ai"
        registration={register('aiDisclosure')}
        error={errors.aiDisclosure?.message}
        onDeclareNone={s => setValue('aiDisclosure', s, { shouldValidate: isSubmitted, shouldDirty: true })}
      />

      <ConsentCheckbox id="wp-consent" required error={errors.consent?.message} {...register('consent')}>
        <LegalText ns="weekpaper" i18nKey="submit.consent" />
      </ConsentCheckbox>
    </SubmissionFormShell>
  )
}
