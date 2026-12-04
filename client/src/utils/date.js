const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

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

/**
 * Formats a YYYY-MM-DD string into "15 Oct 2026" without creating a Date object.
 */
export function formatDisplayDate(dateStr) {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

/**
 * Formats a date range into a readable label, e.g.:
 * - same day: "15 Oct 2026"
 * - same year: "1 Oct - 15 Oct 2026"
 * - different years: "1 Dec 2025 - 15 Jan 2026"
 */
export function formatDateRangeLabel(from, to) {
  if (!from || !to) return '';
  if (from === to) {
    return formatDisplayDate(from);
  }

  const [fromYear, fromMonth, fromDay] = from.split('-').map(Number);
  const [toYear, toMonth, toDay] = to.split('-').map(Number);

  if (fromYear === toYear) {
    return `${fromDay} ${MONTHS[fromMonth - 1]} - ${toDay} ${MONTHS[toMonth - 1]} ${toYear}`;
  }

  return `${fromDay} ${MONTHS[fromMonth - 1]} ${fromYear} - ${toDay} ${MONTHS[toMonth - 1]} ${toYear}`;
}
