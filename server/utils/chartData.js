const { formatDate, getDaysInMonth } = require('./dateRanges');

// Map exact database slot strings to clean camelCase keys for the chart
const SLOT_KEYS = {
  'Morning (fasting)': 'morning',
  'After breakfast': 'afterBreakfast',
  'After lunch': 'afterLunch',
  'After dinner': 'afterDinner',
};

/**
 * Pure function that builds one chart point for every calendar day of (year, month),
 * including days with no readings.
 *
 * Why null instead of 0:
 * Blood glucose cannot realistically be 0 mg/dl. Using null tells Recharts
 * (with connectNulls={false}) to leave a gap on days/slots with no reading,
 * instead of plotting a misleading drop down to 0.
 */
function buildChartData(year, month, rows = []) {
  const totalDays = getDaysInMonth(year, month);
  const days = [];
  const byDate = new Map();

  for (let day = 1; day <= totalDays; day += 1) {
    const date = formatDate(year, month, day);
    const entry = {
      day,
      date,
      morning: null,
      afterBreakfast: null,
      afterLunch: null,
      afterDinner: null,
    };
    days.push(entry);
    byDate.set(date, entry);
  }

  for (const row of rows) {
    const dateStr =
      typeof row.reading_date === 'string'
        ? row.reading_date.slice(0, 10)
        : '';
    const dayEntry = byDate.get(dateStr);
    const slotKey = SLOT_KEYS[row.slot];

    if (dayEntry && slotKey) {
      dayEntry[slotKey] = Number(row.value);
    }
  }

  return days;
}

module.exports = {
  SLOT_KEYS,
  buildChartData,
};
