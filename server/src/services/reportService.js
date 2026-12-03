const db = require('../../db');
const AppError = require('../utils/AppError');
const {
  getTodayDateString,
  isValidDateString,
} = require('../validators/readingValidator');
const {
  getDailyRange,
  getMonthToDateRange,
  getMonthlyRange,
} = require('../../utils/dateRanges');

/**
 * Resolves and validates the optional ?date=YYYY-MM-DD query parameter.
 * Defaults to today's date when omitted.
 */
function resolveTargetDate(dateParam) {
  if (dateParam === undefined || dateParam === '') {
    return getTodayDateString();
  }

  const trimmed = String(dateParam).trim();
  if (!isValidDateString(trimmed)) {
    throw new AppError('Please enter a valid date (YYYY-MM-DD).', 400);
  }

  return trimmed;
}

/**
 * Queries highest, lowest, average (rounded to 1 decimal), and count for a date range.
 * Returns count: 0 and null stats when no readings exist.
 */
async function fetchStatsForRange(userId, from, to) {
  const result = await db.query(
    `SELECT
       COUNT(*)::int AS count,
       MAX(value)::int AS highest,
       MIN(value)::int AS lowest,
       ROUND(AVG(value)::numeric, 1) AS average
     FROM readings
     WHERE user_id = $1
       AND reading_date BETWEEN $2 AND $3`,
    [userId, from, to]
  );

  const row = result.rows[0];
  const count = row ? Number(row.count) : 0;

  if (!row || count === 0) {
    return {
      highest: null,
      lowest: null,
      average: null,
      count: 0,
    };
  }

  return {
    highest: row.highest !== null ? Number(row.highest) : null,
    lowest: row.lowest !== null ? Number(row.lowest) : null,
    average:
      row.average !== null ? Math.round(Number(row.average) * 10) / 10 : null,
    count,
  };
}

/**
 * Daily report: stats for D to D plus the day's readings ordered by meal slot.
 */
async function getDailyReport(userId, dateParam) {
  const targetDate = resolveTargetDate(dateParam);
  const { from, to } = getDailyRange(targetDate);

  const stats = await fetchStatsForRange(userId, from, to);

  const readingsResult = await db.query(
    `SELECT
       id,
       user_id,
       TO_CHAR(reading_date, 'YYYY-MM-DD') AS reading_date,
       slot,
       value,
       created_at,
       updated_at
     FROM readings
     WHERE user_id = $1
       AND reading_date = $2
     ORDER BY CASE slot
       WHEN 'Morning (fasting)' THEN 1
       WHEN 'After breakfast' THEN 2
       WHEN 'After lunch' THEN 3
       WHEN 'After dinner' THEN 4
       ELSE 5
     END, id ASC`,
    [userId, targetDate]
  );

  return {
    from,
    to,
    ...stats,
    readings: readingsResult.rows,
  };
}

/**
 * Month-to-date report: stats from the 1st of D's month through D.
 */
async function getMonthToDateReport(userId, dateParam) {
  const targetDate = resolveTargetDate(dateParam);
  const { from, to } = getMonthToDateRange(targetDate);

  const stats = await fetchStatsForRange(userId, from, to);

  return {
    from,
    to,
    ...stats,
  };
}

/**
 * Monthly report: stats for the whole previous month (1st to last day).
 */
async function getMonthlyReport(userId, dateParam) {
  const targetDate = resolveTargetDate(dateParam);
  const { from, to } = getMonthlyRange(targetDate);

  const stats = await fetchStatsForRange(userId, from, to);

  return {
    from,
    to,
    ...stats,
  };
}

module.exports = {
  getDailyReport,
  getMonthToDateReport,
  getMonthlyReport,
};
