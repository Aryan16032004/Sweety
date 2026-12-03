const AppError = require('../utils/AppError');

const ALLOWED_SLOTS = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns today's calendar date as a YYYY-MM-DD string using local date parts.
 * We never parse YYYY-MM-DD with `new Date(str)` because JavaScript interprets
 * date-only strings as UTC midnight, which can shift the day in non-UTC timezones.
 */
function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Checks that a string is YYYY-MM-DD AND represents a real calendar date
 * (for example, rejects 2026-02-30 or 2026-13-01).
 */
function isValidDateString(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) {
    return false;
  }

  const [year, month, day] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() + 1 === month &&
    utcDate.getUTCDate() === day
  );
}

/**
 * Validates reading input fields in the required order:
 * 1. required value
 * 2. whole number 40-600
 * 3. valid slot
 * 4. valid date & date not in the future
 * (Checks 5 and 6 — duplicate slot & max 4 per day — require DB queries in readingService.)
 */
function validateReadingInput({ value, slot, reading_date, date }) {
  // 1. Required value
  const isMissingValue =
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.trim() === '');

  if (isMissingValue) {
    throw new AppError('Please enter a glucose value.', 400);
  }

  // 2. Whole number between 40 and 600
  if (typeof value === 'boolean') {
    throw new AppError('Value must be between 40 and 600 mg/dl.', 400);
  }

  const numericValue = Number(value);
  if (!Number.isInteger(numericValue) || numericValue < 40 || numericValue > 600) {
    throw new AppError('Value must be between 40 and 600 mg/dl.', 400);
  }

  // 3. Valid slot
  if (!ALLOWED_SLOTS.includes(slot)) {
    throw new AppError(
      `Slot must be one of: ${ALLOWED_SLOTS.join(', ')}.`,
      400
    );
  }

  // 4. Valid date and not in the future (accepts reading_date or date field)
  const rawDate = reading_date !== undefined ? reading_date : date;
  const dateStr = typeof rawDate === 'string' ? rawDate.trim() : '';

  if (!isValidDateString(dateStr)) {
    throw new AppError('Please enter a valid date (YYYY-MM-DD).', 400);
  }

  // Comparing YYYY-MM-DD strings lexicographically avoids timezone shift bugs
  if (dateStr > getTodayDateString()) {
    throw new AppError('Date cannot be in the future.', 400);
  }

  return {
    value: numericValue,
    slot,
    reading_date: dateStr,
  };
}

module.exports = {
  ALLOWED_SLOTS,
  getTodayDateString,
  isValidDateString,
  validateReadingInput,
};
