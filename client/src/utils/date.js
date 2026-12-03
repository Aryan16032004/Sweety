/**
 * Returns today's calendar date as YYYY-MM-DD in the user's local timezone.
 * We avoid `new Date().toISOString().slice(0, 10)` because it uses UTC and can
 * return yesterday's date in positive timezones like IST (+05:30).
 */
export function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
