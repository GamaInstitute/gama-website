// The team catalogue (src/content/team/team.ts) and the real team.json.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { loadTeam, teamProblems, TEAM_SECTIONS, type MemberRecord } from '../src/content/team/team.ts'

const real = JSON.parse(fs.readFileSync(new URL('../src/content/team/team.json', import.meta.url), 'utf8'))
const m = (name: string, extra: Partial<MemberRecord> = {}): MemberRecord =>
  ({ name, photo: '/team/x.webp', fr: { role: 'Rôle' }, en: { role: 'Role' }, ...extra })
const sections = (leadership: unknown[]) => Object.fromEntries(TEAM_SECTIONS.map(s => [s, s === 'leadership' ? leadership : []]))

test('the real team.json is valid', () => {
  assert.deepEqual(teamProblems(real), [])
})

test("each language gets its own role, bio and translated affiliation; the facts are shared", () => {
  const team = loadTeam(sections([
    m('A', { affiliation: 'Polytechnique Montréal', linkedin: 'https://linkedin.com/in/a', fr: { role: 'Conseiller', bio: 'Bio fr' }, en: { role: 'Advisor', bio: 'Bio en' } }),
    m('B', { fr: { role: 'Professeur', affiliation: 'Université Concordia' }, en: { role: 'Professor', affiliation: 'Concordia University' } }),
  ]))
  assert.deepEqual(team.section('leadership', 'fr')[0], { name: 'A', affiliation: 'Polytechnique Montréal', photo: '/team/x.webp', linkedin: 'https://linkedin.com/in/a', role: 'Conseiller', bio: 'Bio fr' })
  assert.equal(team.section('leadership', 'en')[0].role, 'Advisor')
  assert.deepEqual(team.section('leadership', 'fr').map(x => x.affiliation), ['Polytechnique Montréal', 'Université Concordia'])
  assert.deepEqual(team.section('leadership', 'en').map(x => x.affiliation), ['Polytechnique Montréal', 'Concordia University'])
  assert.equal('fr' in team.section('leadership', 'en')[0], false)
})

test('every kind of mistake is reported, and loadTeam refuses the data', () => {
  const cases: [unknown, RegExp][] = [
    [[], /must be an object/],
    [{ ...sections([]), advisors: [] }, /unknown section "advisors"/],
    [{ ...sections([]), staff: undefined }, /staff: must be an array/],
    [sections([m('')]), /name is required/],
    [sections([m('A'), m('A')]), /listed twice/],
    [sections([m('A', { photo: 'team/x.webp' })]), /photo must be/],
    [sections([m('A', { linkedin: 'http://x' })]), /linkedin must be an https URL/],
    [sections([m('A', { en: undefined as never })]), /the en block/],
    [sections([m('A', { fr: { role: ' ' } })]), /fr\.role is required/],
    [sections([m('A', { fr: { role: 'R', affiliation: 'X' } })]), /needs both fr\.affiliation and en\.affiliation/],
    [sections([m('A', { affiliation: 'X', fr: { role: 'R', affiliation: 'Y' }, en: { role: 'R', affiliation: 'Z' } })]), /keep one/],
  ]
  for (const [data, problem] of cases) {
    assert.ok(teamProblems(data).some(p => problem.test(p)), `${problem}: ${teamProblems(data).join(' / ')}`)
    assert.throws(() => loadTeam(data), /team\.json/)
  }
})

test('headcount counts each person once across the sections asked for', () => {
  const team = loadTeam({ ...sections([m('A'), m('B')]), instructors: [m('A'), m('C')], staff: [m('D')] })
  assert.equal(team.headcount(['leadership', 'instructors']), 3)
  assert.equal(team.headcount(['leadership', 'instructors', 'staff']), 4)
  assert.equal(team.headcount([]), 0)
})
