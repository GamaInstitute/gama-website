// What the submission forms take from the shared rules (src/types/submissionFiles.ts) and the
// copy useSubmissionForm reads for each file slot.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { fileSizeLabel, fileErrorFromServer, textMaxLength } from '../src/types/submissionFiles.ts'
import { RESEARCH_SUMMARY_FILES, researchSummarySchema } from '../src/types/researchSummary.ts'
import { WEEKPAPER_FILES, weekpaperSubmissionSchema } from '../src/types/weekpaperSubmission.ts'

const locale = (lang: string, ns: string) => JSON.parse(fs.readFileSync(new URL(`../src/i18n/locales/${lang}/${ns}.json`, import.meta.url), 'utf8'))

test('text inputs take their maxLength from the schema', () => {
  assert.equal(textMaxLength(researchSummarySchema, 'bio'), 300)
  assert.equal(textMaxLength(weekpaperSubmissionSchema, 'bio'), 400)
  assert.equal(textMaxLength(weekpaperSubmissionSchema, 'ytTitle'), 100)
  assert.equal(textMaxLength(weekpaperSubmissionSchema, 'ytDescription'), 5000)
  assert.equal(textMaxLength(researchSummarySchema, 'institution'), 200, 'through .optional().default()')
  assert.equal(textMaxLength(researchSummarySchema, 'consent'), undefined)
  assert.equal(textMaxLength(researchSummarySchema, 'nope'), undefined)
})

test('file limits as the forms show them', () => {
  assert.equal(fileSizeLabel(10 * 1024 * 1024, 'fr'), '10 Mo')
  assert.equal(fileSizeLabel(15 * 1024 * 1024, 'en'), '15 MB')
})

test("a Function's file error code points at its field, with type or size told apart", () => {
  const big = new File([new Uint8Array(10)], 's.pdf', { type: 'application/pdf' })
  Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 })
  const files: Record<string, File | null> = { summary: big, photo: null }
  const at = (code: unknown) => { const r = fileErrorFromServer(code, RESEARCH_SUMMARY_FILES, k => files[k]); return r && `${r.slot.key}:${r.problem}` }
  assert.equal(at('summary_missing'), 'summary:missing')
  assert.equal(at('summary_invalid'), 'summary:size')
  files.summary = new File(['x'], 's.txt', { type: 'text/plain' })
  assert.equal(at('summary_invalid'), 'summary:type')
  assert.equal(at('turnstile_failed'), null)
  assert.equal(at(undefined), null)
})

test('every file slot has its messages in both languages, with {{max}} where a size is shown', () => {
  for (const [ns, prefix, slots] of [['research', 'form', RESEARCH_SUMMARY_FILES], ['weekpaper', 'submit', WEEKPAPER_FILES]] as const) {
    for (const lang of ['fr', 'en']) {
      const copy = locale(lang, ns)[prefix]
      for (const s of slots) {
        assert.ok(copy.errors[`${s.key}_type`], `${lang} ${ns} ${s.key}_type`)
        assert.match(copy.errors[`${s.key}_size`], /\{\{max\}\}/, `${lang} ${ns} ${s.key}_size`)
        assert.match(copy[`${s.key}_hint`], /\{\{max\}\}/, `${lang} ${ns} ${s.key}_hint`)
      }
      for (const k of ['sub', 'required_note', 'error', 'cancel', 'submit', 'submitting', 'ok_title', 'ok_body', 'close']) assert.ok(copy[k], `${lang} ${ns} ${prefix}.${k}`)
      for (const k of ['required', 'email', 'url']) assert.ok(copy.errors[k], `${lang} ${ns} errors.${k}`)
    }
  }
})
