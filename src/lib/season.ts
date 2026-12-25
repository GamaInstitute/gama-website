// The festive season, when the site shows its festive logo (BrandMark): 1 December to 6 January
// (Epiphany), every year. Change the two dates here to move it.
const FESTIVE_FROM = '12-01'
const FESTIVE_TO = '01-06'

/** `isoDay`: YYYY-MM-DD */
export function isFestiveSeason(isoDay: string): boolean {
  const monthDay = isoDay.slice(5)
  return monthDay >= FESTIVE_FROM || monthDay <= FESTIVE_TO
}
