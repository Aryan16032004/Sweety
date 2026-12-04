const db = require('../../db');
const AppError = require('../utils/AppError');
const {
  isValidDateString,
  validateReadingInput,
} = require('../validators/readingValidator');

// Select reading_date with TO_CHAR so pg returns a plain 'YYYY-MM-DD' string
// instead of a JS Date at local midnight (which shifts dates when serialized to JSON).
const READING_COLUMNS = `
  id,
  user_id,
  TO_CHAR(reading_date, 'YYYY-MM-DD') AS reading_date,
  slot,
  value,
  created_at,
  updated_at
`;

/**
 * Checks database-backed daily limits:
 * - Max 4 readings per day per user (400 Bad Request)
 * - Only one reading per slot per day per user (409 Conflict)
 *
 * Note: We check max-4 before duplicate-slot because there are only 4 valid slots;
 * if duplicate-slot ran first, trying to add a 5th reading on a full day would always
 * return 409 duplicate-slot and "You can add only 4 readings per day." would be unreachable.
 * When updating an existing reading, excludeId ignores that row itself.
 */
async function checkDailyConstraints(userId, readingDate, slot, excludeId = null) {
  // Max 4 readings per day check
  const countQuery = excludeId
    ? `SELECT COUNT(*)::int AS count FROM readings
       WHERE user_id = $1 AND reading_date = $2 AND id <> $3`
    : `SELECT COUNT(*)::int AS count FROM readings
       WHERE user_id = $1 AND reading_date = $2`;

  const countParams = excludeId
    ? [userId, readingDate, excludeId]
    : [userId, readingDate];

  const countResult = await db.query(countQuery, countParams);
  if (countResult.rows[0].count >= 4) {
    throw new AppError('You can add only 4 readings per day.', 400);
  }

  // Duplicate slot check
  const duplicateQuery = excludeId
    ? `SELECT id FROM readings
       WHERE user_id = $1 AND reading_date = $2 AND slot = $3 AND id <> $4`
    : `SELECT id FROM readings
       WHERE user_id = $1 AND reading_date = $2 AND slot = $3`;

  const duplicateParams = excludeId
    ? [userId, readingDate, slot, excludeId]
    : [userId, readingDate, slot];

  const duplicateResult = await db.query(duplicateQuery, duplicateParams);
  if (duplicateResult.rows.length > 0) {
    throw new AppError(
      `You already have an ${slot} reading for this date.`,
      409
    );
  }
}

/**
 * Creates a new reading for the authenticated user.
 */
async function createReading(userId, payload) {
  const { value, slot, reading_date } = validateReadingInput(payload);

  await checkDailyConstraints(userId, reading_date, slot);

  const result = await db.query(
    `INSERT INTO readings (user_id, reading_date, slot, value)
     VALUES ($1, $2, $3, $4)
     RETURNING ${READING_COLUMNS}`,
    [userId, reading_date, slot, value]
  );

  return result.rows[0];
}

/**
 * Lists readings belonging to the authenticated user, with optional date filter and pagination.
 */
async function listReadings(userId, queryParams = {}) {
  const page =
    queryParams.page !== undefined ? Number(queryParams.page) : 1;
  const limit =
    queryParams.limit !== undefined ? Number(queryParams.limit) : 20;

  if (!Number.isInteger(page) || page < 1) {
    throw new AppError('Page must be a positive integer.', 400);
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
    throw new AppError('Limit must be a whole number between 1 and 200.', 400);
  }

  const conditions = ['user_id = $1'];
  const params = [userId];

  if (queryParams.date !== undefined && queryParams.date !== '') {
    const dateFilter = String(queryParams.date).trim();
    if (!isValidDateString(dateFilter)) {
      throw new AppError('Please enter a valid date (YYYY-MM-DD).', 400);
    }
    params.push(dateFilter);
    conditions.push(`reading_date = $${params.length}`);
  }

  if (queryParams.from !== undefined && queryParams.from !== '') {
    const fromFilter = String(queryParams.from).trim();
    if (!isValidDateString(fromFilter)) {
      throw new AppError('Please enter a valid date (YYYY-MM-DD).', 400);
    }
    params.push(fromFilter);
    conditions.push(`reading_date >= $${params.length}`);
  }

  if (queryParams.to !== undefined && queryParams.to !== '') {
    const toFilter = String(queryParams.to).trim();
    if (!isValidDateString(toFilter)) {
      throw new AppError('Please enter a valid date (YYYY-MM-DD).', 400);
    }
    params.push(toFilter);
    conditions.push(`reading_date <= $${params.length}`);
  }

  const whereClause = conditions.join(' AND ');

  const countResult = await db.query(
    `SELECT COUNT(*)::int AS total FROM readings WHERE ${whereClause}`,
    params
  );
  const total = countResult.rows[0].total;

  const offset = (page - 1) * limit;
  const dataParams = [...params, limit, offset];

  const dataResult = await db.query(
    `SELECT ${READING_COLUMNS}
     FROM readings
     WHERE ${whereClause}
     ORDER BY reading_date DESC, id DESC
     LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
    dataParams
  );

  return {
    data: dataResult.rows,
    total,
    page,
    limit,
  };
}

/**
 * Updates an existing reading owned by the authenticated user.
 * Returns 404 if the reading does not exist or belongs to another user.
 */
async function updateReading(userId, readingIdParam, payload) {
  const readingId = Number(readingIdParam);
  if (!Number.isInteger(readingId) || readingId < 1) {
    throw new AppError('Reading not found.', 404);
  }

  // Verify ownership first so another user's reading always returns 404
  const existing = await db.query(
    'SELECT id FROM readings WHERE id = $1 AND user_id = $2',
    [readingId, userId]
  );

  if (existing.rows.length === 0) {
    throw new AppError('Reading not found.', 404);
  }

  const { value, slot, reading_date } = validateReadingInput(payload);

  // Pass readingId as excludeId so editing the same slot/date does not conflict with itself
  await checkDailyConstraints(userId, reading_date, slot, readingId);

  const result = await db.query(
    `UPDATE readings
     SET reading_date = $1,
         slot = $2,
         value = $3,
         updated_at = NOW()
     WHERE id = $4 AND user_id = $5
     RETURNING ${READING_COLUMNS}`,
    [reading_date, slot, value, readingId, userId]
  );

  return result.rows[0];
}

/**
 * Deletes a reading owned by the authenticated user.
 * Returns 404 if the reading does not exist or belongs to another user.
 */
async function deleteReading(userId, readingIdParam) {
  const readingId = Number(readingIdParam);
  if (!Number.isInteger(readingId) || readingId < 1) {
    throw new AppError('Reading not found.', 404);
  }

  const result = await db.query(
    'DELETE FROM readings WHERE id = $1 AND user_id = $2 RETURNING id',
    [readingId, userId]
  );

  if (result.rows.length === 0) {
    throw new AppError('Reading not found.', 404);
  }

  return { message: 'Reading deleted.', id: result.rows[0].id };
}

module.exports = {
  createReading,
  listReadings,
  updateReading,
  deleteReading,
};
