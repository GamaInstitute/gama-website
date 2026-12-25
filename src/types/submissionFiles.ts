// The files a submission form takes, declared once per form (RESEARCH_SUMMARY_FILES in
// researchSummary.ts, WEEKPAPER_FILES in weekpaperSubmission.ts) and checked with the same
// rules in the browser (the form's error messages) and in the Function (functions/_lib/submission.ts).

import type { Lang } from './lang.ts'

export type FileLimits = {
  maxBytes: number
  types: readonly string[]
  /** The <input type="file"> accept attribute */
  accept: string
}

export type FileSlot = FileLimits & {
  /** Multipart field name, and the prefix of the error codes and messages (summary_type, summary_missing…) */
  key: string
  required: boolean
  isAllowed(file: { name: string; type: string }): boolean
}

/** What is wrong with one file: `missing` (required and absent), `type` or `size`. */
export type FileProblem = 'missing' | 'type' | 'size'

export function fileProblem(slot: FileSlot, file: { name: string; type: string; size: number } | null | undefined): FileProblem | null {
  if (!file || file.size === 0) return slot.required ? 'missing' : null
  if (!slot.isAllowed(file)) return 'type'
  if (file.size > slot.maxBytes) return 'size'
  return null
}

/** Largest request a form can legitimately send: every file at its max, plus the text fields and multipart overhead. */
export const maxBodyBytes = (slots: readonly FileSlot[]): number =>
  slots.reduce((sum, s) => sum + s.maxBytes, 0) + 64 * 1024

/** "10 Mo" / "10 MB": a file limit as the forms show it ({{max}} in their hints and size messages). */
export const fileSizeLabel = (bytes: number, lang: Lang): string =>
  `${Math.round(bytes / (1024 * 1024))} ${lang === 'fr' ? 'Mo' : 'MB'}`

/**
 * The slot a Function's file error code is about (summary_missing, photo_invalid…), with what
 * went wrong. `_invalid` covers both type and size on the server; `file`, the file the form sent,
 * tells which. Null for any other code (too_large, turnstile_failed…).
 */
export function fileErrorFromServer(code: unknown, slots: readonly FileSlot[], file: (key: string) => File | null | undefined): { slot: FileSlot; problem: FileProblem } | null {
  if (typeof code !== 'string') return null
  for (const slot of slots) {
    if (code === `${slot.key}_missing`) return { slot, problem: 'missing' }
    if (code === `${slot.key}_invalid`) return { slot, problem: fileProblem(slot, file(slot.key)) ?? 'type' }
  }
  return null
}

/** The .max() of a text field of a Zod object schema, for its input's maxLength; undefined if it has none. */
export function textMaxLength(schema: { shape: Record<string, unknown> }, key: string): number | undefined {
  type Def = { typeName?: string; innerType?: { _def: Def }; schema?: { _def: Def }; checks?: { kind: string; value?: number }[] }
  let def = (schema.shape[key] as { _def: Def } | undefined)?._def
  while (def && (def.innerType || def.schema)) def = (def.innerType ?? def.schema)!._def
  return def?.typeName === 'ZodString' ? def.checks?.find(c => c.kind === 'max')?.value : undefined
}
