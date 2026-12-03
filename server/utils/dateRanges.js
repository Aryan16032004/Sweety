/**
 * Pure calendar date-range helpers for Sweety reports.
 * All functions work directly on 'YYYY-MM-DD' strings and integer year/month/day math
 * so there are zero timezone or UTC-midnight conversion bugs.
 */

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function getDaysInMonth(year, month) {
  const daysPerMonth = [
    31,
    isLeapYear(year) ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  return daysPerMonth[month - 1];
}

function formatDate(year, month, day) {
  const yyyy = String(year).padStart(4, '0');
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function parseDateParts(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) {
    throw new Error('Please enter a valid date (YYYY-MM-DD).');
  }

  const [year, month, day] = dateStr.split('-').map(Number);

  if (month < 1 || month > 12 || day < 1 || day > getDaysInMonth(year, month)) {
    throw new Error('Please enter a valid date (YYYY-MM-DD).');
  }

  return { year, month, day };
}

/**
 * Daily report range: D to D.
 */
function getDailyRange(dateStr) {
  parseDateParts(dateStr);
  return { from: dateStr, to: dateStr };
}

/**
 * Month-to-date range: 1st of D's month to D.
 */
function getMonthToDateRange(dateStr) {
  const { year, month } = parseDateParts(dateStr);
  return {
    from: formatDate(year, month, 1),
    to: dateStr,
  };
}

/**
 * Monthly report range: the WHOLE PREVIOUS month (1st to last day).
 * If D is in January, rolls back to December of (year - 1).
 */
function getMonthlyRange(dateStr) {
  const { year, month } = parseDateParts(dateStr);

  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const lastDay = getDaysInMonth(prevYear, prevMonth);

  return {
    from: formatDate(prevYear, prevMonth, 1),
    to: formatDate(prevYear, prevMonth, lastDay),
  };
}

module.exports = {
  isLeapYear,
  getDaysInMonth,
  formatDate,
  parseDateParts,
  getDailyRange,
  getMonthToDateRange,
  getMonthlyRange,
};
