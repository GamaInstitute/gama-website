// The opportunity catalogue (src/content/opportunities/opportunities.ts) and the real opportunities.json.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { loadOpportunities, opportunityProblems, OPPORTUNITY_CATEGORIES, type OpportunityRecord } from '../src/content/opportunities/opportunities.ts'

const real = JSON.parse(fs.readFileSync(new URL('../src/content/opportunities/opportunities.json', import.meta.url), 'utf8'))

test('the real opportunities.json is valid', () => {
  assert.deepEqual(opportunityProblems(real), [])
})

test('the launch opportunity is listed up to its deadline, and gone the day after', () => {
  const catalogue = loadOpportunities(real)
  const ids = (today: string) => catalogue.view('fr', 'all', today).opportunities.map(o => o.id)
  assert.deepEqual(ids('2026-12-24'), ['manitoba-sqm-phd-msc-2027'])
  assert.deepEqual(ids('2027-01-10'), ['manitoba-sqm-phd-msc-2027'])
  assert.deepEqual(ids('2027-01-11'), [])
})

const text = (title: string) => ({ title, field: 'Field', description: 'Description', location: 'Montréal, Canada' })
const o = (id: string, extra: Partial<OpportunityRecord> = {}): OpportunityRecord => ({
  id, category: 'phd', organization: 'Org', url: 'https://example.org/offer',
  deadline: '2027-03-01', published: '2026-12-01', fr: text(`Titre ${id}`), en: text(`Title ${id}`), ...extra,
})

test('every kind of mistake is reported, and loadOpportunities refuses the data, naming the file', () => {
  const cases: [unknown, RegExp][] = [
    [{}, /must be an array/],
    [[o('')], /id is required/],
    [[o('Not a slug')], /id must be a slug/],
    [[o('a'), o('a')], /"a" is listed twice/],
    [[o('a', { category: 'job' as never })], /unknown category "job" \(categories: phd, postdoc, intern, ind, fac, other\)/],
    [[o('a', { organization: ' ' })], /organization is required/],
    [[o('a', { url: 'http://example.org' })], /url must be an https URL/],
    [[o('a', { deadline: '10/01/2027' })], /deadline must be a date \(YYYY-MM-DD\) or "rolling"/],
    [[o('a', { published: 'yesterday' })], /published must be a date/],
    [[o('a', { published: '2027-04-01' })], /published \(2027-04-01\) is after the deadline \(2027-03-01\)/],
    [[o('a', { en: undefined as never })], /the en block .* is missing/],
    [[o('a', { fr: { ...text('T'), title: '' } })], /fr\.title is required/],
    [[o('a', { en: { ...text('T'), field: ' ' } })], /en\.field is required/],
  ]
  for (const [data, expected] of cases) {
    const problems = opportunityProblems(data)
    assert.ok(problems.some(p => expected.test(p)), `${expected} not in ${JSON.stringify(problems)}`)
    assert.throws(() => loadOpportunities(data), (e: Error) => e.message.startsWith('opportunities.json:') && expected.test(e.message))
  }
  assert.deepEqual(opportunityProblems([o('a', { deadline: 'rolling' })]), [])
})

test('soonest deadline first, rolling ones last and always open, closed ones hidden', () => {
  const catalogue = loadOpportunities([
    o('rolling-job', { category: 'ind', deadline: 'rolling' }),
    o('late', { deadline: '2027-06-30' }),
    o('closed', { category: 'fac', deadline: '2027-01-31', published: '2026-11-01' }),
    o('soon', { category: 'postdoc', deadline: '2027-02-15' }),
  ])
  const view = catalogue.view('en', 'all', '2027-02-01')
  assert.deepEqual(view.opportunities.map(x => x.id), ['soon', 'late', 'rolling-job'])
  assert.deepEqual(view.opportunities.map(x => x.deadline), [
    { kind: 'date', date: '2027-02-15' }, { kind: 'date', date: '2027-06-30' }, { kind: 'rolling' },
  ])
  assert.deepEqual(catalogue.view('en', 'all', '2030-01-01').opportunities.map(x => x.id), ['rolling-job'])
})

test('the filter keeps one category; the chips list only categories with an open opportunity', () => {
  const catalogue = loadOpportunities([
    o('phd-a', { deadline: '2027-02-01' }),
    o('phd-b', { deadline: '2027-05-01' }),
    o('closed-fac', { category: 'fac', deadline: '2027-01-15', published: '2026-11-01' }),
    o('intern', { category: 'intern', deadline: 'rolling' }),
  ])
  const today = '2027-01-20'
  assert.deepEqual(catalogue.view('fr', 'phd', today).opportunities.map(x => x.id), ['phd-a', 'phd-b'])
  assert.deepEqual(catalogue.view('fr', 'fac', today).opportunities, [])
  assert.deepEqual(catalogue.view('fr', 'phd', today).categories, ['phd', 'intern'])
  assert.deepEqual(catalogue.view('fr', 'all', '2027-01-10').categories, ['phd', 'intern', 'fac'])
})

test('each language gets its own texts; the facts are shared', () => {
  const catalogue = loadOpportunities([o('a', {
    fr: { title: 'Doctorat', field: 'IA', description: 'Description fr', location: 'Montréal, Canada' },
    en: { title: 'PhD', field: 'AI', description: 'English description', location: 'Montreal, Canada' },
  })])
  const [fr] = catalogue.view('fr', 'all', '2027-01-01').opportunities
  const [en] = catalogue.view('en', 'all', '2027-01-01').opportunities
  assert.deepEqual(fr, {
    id: 'a', category: 'phd', organization: 'Org', url: 'https://example.org/offer', published: '2026-12-01',
    title: 'Doctorat', field: 'IA', description: 'Description fr', location: 'Montréal, Canada',
    deadline: { kind: 'date', date: '2027-03-01' },
  })
  assert.equal(en.title, 'PhD')
  assert.equal(en.location, 'Montreal, Canada')
  assert.equal(en.organization, fr.organization)
})

test('both languages label every category, in chip order, for the chips, the tags and the email', () => {
  for (const lang of ['fr', 'en']) {
    const { categories } = JSON.parse(fs.readFileSync(new URL(`../src/i18n/locales/${lang}/opportunities.json`, import.meta.url), 'utf8'))
    assert.deepEqual(Object.keys(categories), [...OPPORTUNITY_CATEGORIES], lang)
    for (const [key, label] of Object.entries(categories) as [string, any][]) {
      assert.ok(label.chip?.trim() && label.tag?.trim(), `${lang}.${key}`)
    }
  }
})
