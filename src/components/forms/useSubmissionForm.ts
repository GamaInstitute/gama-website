import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useForm, type DefaultValues, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import type { z } from 'zod'
import type { FieldMessages } from '@/types/researchSummary'
import { fileProblem, fileSizeLabel, fileErrorFromServer, textMaxLength, type FileSlot, type FileProblem } from '@/types/submissionFiles'
import { useTurnstileToken } from '@/hooks/useTurnstileToken'
import { toLang } from '@/types/lang'

export type SubmissionState = 'idle' | 'submitting' | 'success' | 'error'

/**
 * Everything a submission form does besides laying out its fields: the schema with localized
 * messages, the files (checked by the same slots and rules as the Function), Turnstile, the
 * multipart POST, and a file error from the server shown on its field. Used by SummaryForm and
 * PresentationForm, with SubmissionFormShell around their fields.
 *
 * Messages are read under `<prefix>.` in namespace `ns`: errors.required/email/url,
 * errors.<file key>_type and _size (given {{max}}), plus the shell's keys.
 */
export function useSubmissionForm<S extends z.AnyZodObject>(o: {
  ns: string
  prefix: string
  endpoint: string
  makeSchema: (m: FieldMessages) => S
  files: readonly FileSlot[]
  defaultValues?: DefaultValues<z.input<S>>
}) {
  const { t, i18n } = useTranslation(o.ns)
  const lang = toLang(i18n.language)
  const [state, setState] = useState<SubmissionState>('idle')
  const [files, setFiles] = useState<Record<string, File | null>>(() => Object.fromEntries(o.files.map(s => [s.key, null])))
  const [fileErrors, setFileErrors] = useState<Record<string, string>>({})
  const turnstileRef = useRef<HTMLDivElement>(null)
  const getToken = useTurnstileToken(turnstileRef)

  const schema = useMemo(() => o.makeSchema({
    required: t(`${o.prefix}.errors.required`),
    email:    t(`${o.prefix}.errors.email`),
    url:      t(`${o.prefix}.errors.url`),
    consent:  t('common:forms.consent_required'),
  }), [t]) // eslint-disable-line react-hooks/exhaustive-deps
  const form = useForm<z.input<S>>({ resolver: zodResolver(schema) as unknown as Resolver<z.input<S>>, defaultValues: o.defaultValues })
  const { isSubmitted } = form.formState

  // Messages follow a language switch once they are shown
  useEffect(() => {
    if (isSubmitted) form.trigger()
  }, [lang, isSubmitted]) // eslint-disable-line react-hooks/exhaustive-deps

  const slot = (key: string) => {
    const s = o.files.find(x => x.key === key)
    if (!s) throw new Error(`No file slot "${key}"`)
    return s
  }
  /** {{max}} of a file slot's hints and size message: "10 Mo" / "10 MB" */
  const limits = (key: string) => ({ max: fileSizeLabel(slot(key).maxBytes, lang) })
  const message = (s: FileSlot, problem: FileProblem) =>
    problem === 'missing' ? t(`${o.prefix}.errors.required`) : t(`${o.prefix}.errors.${s.key}_${problem}`, limits(s.key))

  function validateFiles(next = files) {
    const errs: Record<string, string> = {}
    for (const s of o.files) {
      const problem = fileProblem(s, next[s.key])
      if (problem) errs[s.key] = message(s, problem)
    }
    setFileErrors(errs)
    return Object.keys(errs).length === 0
  }

  const onSubmit = form.handleSubmit(
    async data => {
      if (!validateFiles()) return
      setState('submitting')
      try {
        const token = await getToken()
        const body = new FormData()
        Object.entries(data).forEach(([k, v]) => body.append(k, String(v ?? '')))
        for (const { key } of o.files) {
          const file = files[key]
          if (file) body.append(key, file)
        }
        body.append('turnstileToken', token)
        const res = await fetch(o.endpoint, { method: 'POST', body })
        if (!res.ok) {
          const { error } = await res.json().catch(() => ({})) as { error?: unknown }
          const fileError = fileErrorFromServer(error, o.files, key => files[key])
          if (fileError) setFileErrors({ [fileError.slot.key]: message(fileError.slot, fileError.problem) })
          throw new Error(`Server error ${String(error ?? res.status)}`)
        }
        setState('success')
      } catch {
        setState('error')
      }
    },
    () => { validateFiles() },
  )

  return {
    t, prefix: o.prefix, form, state, turnstileRef, onSubmit,
    /** Props of the FileField of a slot */
    fileField: (key: string) => {
      const s = slot(key)
      return {
        accept: s.accept,
        required: s.required,
        file: files[key] ?? null,
        error: fileErrors[key],
        onChange: (file: File | null) => {
          const next = { ...files, [key]: file }
          setFiles(next)
          if (isSubmitted) validateFiles(next)
        },
      }
    },
    /** maxLength of a text field: its schema's .max() */
    maxLength: (key: keyof z.input<S> & string) => textMaxLength(schema, key),
    limits,
  }
}

/** What SubmissionFormShell needs from the hook */
export type SubmissionForm = Pick<ReturnType<typeof useSubmissionForm>, 't' | 'prefix' | 'state' | 'turnstileRef' | 'onSubmit'>
