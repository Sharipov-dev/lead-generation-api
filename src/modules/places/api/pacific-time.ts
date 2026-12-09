/** Google's Places quotas and billing run on Pacific time: daily quotas reset at its midnight, the bill on the 1st. */
const PACIFIC_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Los_Angeles',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** "2026-12-08" */
export function pacificDay(now: Date): string {
  return PACIFIC_DATE.format(now);
}

/** "2026-12" */
export function pacificMonth(now: Date): string {
  return pacificDay(now).slice(0, 7);
}
