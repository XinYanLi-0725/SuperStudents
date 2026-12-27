// All report keys are civil dates in Asia/Shanghai. UTC calculations below
// operate on the calendar labels, independently of the viewer's time zone.
const clock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit'
});
export const today = (time = new Date()) => clock.format(new Date(time));
export const monthOf = day => day.slice(0, 7);
const asDate = day => new Date(day + 'T00:00:00Z');
const iso = d => d.toISOString().slice(0, 10);
export const isDay = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)
  && Number.isFinite(+asDate(value)) && iso(asDate(value)) === value;
export function shift(day, count) {
  const d = asDate(day);
  d.setUTCDate(d.getUTCDate() + count);
  return iso(d);
}
export function monthEnd(month) {
  const d = asDate(month + '-01');
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return iso(d);
}
export const previousMonth = day => monthOf(shift(monthOf(day) + '-01', -1));

export const weekdayIndex = day => (asDate(day).getUTCDay() + 6) % 7;
export function weekOf(day) {
  const monday = shift(day, -weekdayIndex(day));
  const sunday = shift(monday, 6);
  const month = monthOf(day);
  return {
    start: monthOf(monday) === month ? monday : month + '-01',
    end: monthOf(sunday) === month ? sunday : monthEnd(month)
  };
}
// A reminder covers seven days even when report storage splits them across months.
export function previousWeek(day) {
  const monday=shift(day,-weekdayIndex(day)-7);
  const sunday=shift(monday,6);
  const first=weekOf(monday);
  return first.end===sunday ? [first] : [first,weekOf(sunday)];
}
export function elapsedWeeks(day) {
  const result = [];
  for (let cursor = day; monthOf(cursor) === monthOf(day); ) {
    const week = weekOf(cursor);
    result.push(week);
    cursor = shift(week.start, -1);
  }
  return result;
}
export function halfYearAfter(day) {
  const d = asDate(day);
  d.setUTCMonth(d.getUTCMonth() + 6, 1);
  const last = Number(monthEnd(monthOf(iso(d))).slice(-2));
  d.setUTCDate(Math.min(last, Number(day.slice(-2))));
  return iso(d);
}
export function resumeState(resume, day) {
  if (!resume) return 'missing';
  if (resume.pushedAt && day > halfYearAfter(today(resume.pushedAt))) return 'overdue';
  if (!resume.pushedAt || resume.unavailable) return 'unknown';
  return 'fresh';
}
export function emptyReport(month) {
  return {month, monthly: null, weeks: [], evidence: {}};
}
export function currentReport(report, day) {
  return report.month === monthOf(day) ? report : emptyReport(monthOf(day));
}

// A tab can cross midnight before the first build of the next month.
// An explicit month in a shared link must never silently select another report.
export function memberPeriod(report, snapshot, day, requested) {
  if (!requested || requested === monthOf(day)) return {report:currentReport(report,day), view:'current'};
  const previous=previousMonth(day);
  if (requested!==previous) return {report:emptyReport(previous), view:'unavailable'};
  const record=[snapshot,report].find(item=>item?.month===previous);
  return {report:record ?? emptyReport(previous),view:'snapshot'};
}
