// Topic labels: the WeekPaper filter chips (weekpaper.filters) and the Research Summary axes
// (research.axes) name the same topics. Each keeps its own key order, which is its page's
// chip order, and its own "all" label; the topic names themselves must agree.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { TOPICS } from '../src/types/topic.ts'
import { LANGS } from '../src/types/lang.ts'

const locale = (lang: string, ns: string) =>
  JSON.parse(fs.readFileSync(new URL(`../src/i18n/locales/${lang}/${ns}.json`, import.meta.url), 'utf8'))

for (const lang of LANGS) {
  test(`${lang}: every topic has one name, the same in weekpaper.filters and research.axes`, () => {
    const filters = locale(lang, 'weekpaper').filters, axes = locale(lang, 'research').axes
    for (const labels of [filters, axes]) {
      assert.deepEqual(Object.keys(labels).filter(k => k !== 'all').sort(), [...TOPICS].sort())
      assert.ok(labels.all, 'an "all" chip label')
    }
    for (const topic of TOPICS) assert.equal(filters[topic], axes[topic], `topic ${topic}`)
  })
}
