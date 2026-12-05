const db = require('../../db');
const AppError = require('../utils/AppError');
const readingService = require('./readingService');
const reportService = require('./reportService');
const { getTodayDateString, isValidDateString } = require('../validators/readingValidator');

/**
 * Lists all patients assigned to the authenticated doctor.
 */
async function listAssignedPatients(doctorId) {
  const result = await db.query(
    `SELECT u.id, u.name, u.email, dp.assigned_at
     FROM doctor_patients dp
     JOIN users u ON u.id = dp.patient_id
     WHERE dp.doctor_id = $1
     ORDER BY u.name ASC, u.id ASC`,
    [doctorId]
  );

  return result.rows;
}

/**
 * Assigns an existing patient (looked up by email) to the authenticated doctor.
 */
async function assignPatientByEmail(doctorId, email) {
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalizedEmail) {
    throw new AppError('Please enter a patient email address.', 400);
  }

  const patientResult = await db.query(
    'SELECT id, name, email, role FROM users WHERE email = $1',
    [normalizedEmail]
  );

  const patient = patientResult.rows[0];
  if (!patient) {
    throw new AppError('No user found with that email.', 404);
  }

  if (patient.role !== 'patient') {
    throw new AppError('Only patient accounts can be assigned to a doctor.', 400);
  }

  const existingAssignment = await db.query(
    'SELECT doctor_id FROM doctor_patients WHERE doctor_id = $1 AND patient_id = $2',
    [doctorId, patient.id]
  );

  if (existingAssignment.rows.length > 0) {
    throw new AppError('This patient is already assigned to you.', 409);
  }

  const insertResult = await db.query(
    `INSERT INTO doctor_patients (doctor_id, patient_id)
     VALUES ($1, $2)
     RETURNING assigned_at`,
    [doctorId, patient.id]
  );

  return {
    id: patient.id,
    name: patient.name,
    email: patient.email,
    assigned_at: insertResult.rows[0].assigned_at,
  };
}

/**
 * Verifies the patient is assigned to this doctor (returns 404 otherwise so unassigned
 * patient IDs cannot be probed), then returns daily, month-to-date, monthly reports,
 * and the selected month's readings for charting.
 */
async function getAssignedPatientReports(doctorId, patientIdParam, dateParam) {
  const patientId = Number(patientIdParam);
  if (!Number.isInteger(patientId) || patientId < 1) {
    throw new AppError('Assigned patient not found.', 404);
  }

  const assignment = await db.query(
    `SELECT u.id, u.name, u.email
     FROM doctor_patients dp
     JOIN users u ON u.id = dp.patient_id
     WHERE dp.doctor_id = $1 AND dp.patient_id = $2`,
    [doctorId, patientId]
  );

  if (assignment.rows.length === 0) {
    throw new AppError('Assigned patient not found.', 404);
  }

  const targetDate =
    dateParam !== undefined && dateParam !== ''
      ? String(dateParam).trim()
      : getTodayDateString();

  if (!isValidDateString(targetDate)) {
    throw new AppError('Please enter a valid date (YYYY-MM-DD).', 400);
  }

  const monthStart = `${targetDate.slice(0, 7)}-01`;

  const [daily, monthToDate, monthly, monthReadings] = await Promise.all([
    reportService.getDailyReport(patientId, targetDate),
    reportService.getMonthToDateReport(patientId, targetDate),
    reportService.getMonthlyReport(patientId, targetDate),
    readingService.listReadings(patientId, {
      from: monthStart,
      to: targetDate,
      limit: 200,
    }),
  ]);

  return {
    patient: assignment.rows[0],
    daily,
    monthToDate,
    monthly,
    monthReadings: monthReadings.data,
  };
}

module.exports = {
  listAssignedPatients,
  assignPatientByEmail,
  getAssignedPatientReports,
};
