// The team catalogue for the site, checked once when the module loads: a malformed team.json
// fails the build.
import data from './team.json'
import { loadTeam } from './team'

export { type Member, type TeamSection } from './team'
export const team = loadTeam(data)
