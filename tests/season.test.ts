// The festive season (src/lib/season.ts): when the site shows the festive logo.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isFestiveSeason } from '../src/lib/season.ts'

test('the festive season runs from 1 December to 6 January, every year', () => {
  for (const day of ['2026-12-01', '2026-12-24', '2026-12-31', '2027-01-01', '2027-01-06', '2030-12-15']) {
    assert.equal(isFestiveSeason(day), true, day)
  }
  for (const day of ['2026-11-30', '2027-01-07', '2027-06-15', '2026-02-01']) {
    assert.equal(isFestiveSeason(day), false, day)
  }
})
