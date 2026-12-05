const request = require('supertest');
const app = require('../src/app');
const { setupTestDb, cleanTestDb, closeTestDb } = require('./helpers/testDb');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-for-jest';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';

async function registerUser(name, email, role = 'patient') {
  const res = await request(app).post('/auth/register').send({
    name,
    email,
    password: 'password123',
    role,
  });
  return res.body;
}

describe('Doctor role integration tests', () => {
  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await cleanTestDb();
  });

  afterAll(async () => {
    await closeTestDb();
  });

  it('blocks patient accounts from accessing /doctor routes with 403', async () => {
    const patient = await registerUser('Pat', 'pat@example.com', 'patient');

    const res = await request(app)
      .get('/doctor/patients')
      .set('Authorization', `Bearer ${patient.token}`);

    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'Doctor access required.' });
  });

  it('allows a doctor to assign a patient and view their reports, while blocking unassigned patients', async () => {
    const doctor = await registerUser('Dr. Priya', 'priya@example.com', 'doctor');
    const assignedPatient = await registerUser('Aryan', 'aryan@example.com', 'patient');
    const unassignedPatient = await registerUser('Other', 'other@example.com', 'patient');

    // Add a reading for the assigned patient
    await request(app)
      .post('/readings')
      .set('Authorization', `Bearer ${assignedPatient.token}`)
      .send({
        reading_date: '2026-12-03',
        slot: 'Morning (fasting)',
        value: 96,
      });

    // Doctor assigns Aryan by email
    const assignRes = await request(app)
      .post('/doctor/patients')
      .set('Authorization', `Bearer ${doctor.token}`)
      .send({ email: 'aryan@example.com' });

    expect(assignRes.status).toBe(201);
    expect(assignRes.body).toMatchObject({
      id: assignedPatient.user.id,
      name: 'Aryan',
      email: 'aryan@example.com',
    });

    // Doctor lists assigned patients
    const listRes = await request(app)
      .get('/doctor/patients')
      .set('Authorization', `Bearer ${doctor.token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].email).toBe('aryan@example.com');

    // Doctor views assigned patient's reports
    const reportRes = await request(app)
      .get(`/doctor/patients/${assignedPatient.user.id}/reports?date=2026-12-03`)
      .set('Authorization', `Bearer ${doctor.token}`);

    expect(reportRes.status).toBe(200);
    expect(reportRes.body.patient).toMatchObject({
      id: assignedPatient.user.id,
      name: 'Aryan',
    });
    expect(reportRes.body.daily).toMatchObject({
      highest: 96,
      lowest: 96,
      average: 96,
      count: 1,
    });

    // Doctor gets 404 when trying to view an unassigned patient's reports
    const blockedRes = await request(app)
      .get(`/doctor/patients/${unassignedPatient.user.id}/reports?date=2026-12-03`)
      .set('Authorization', `Bearer ${doctor.token}`);

    expect(blockedRes.status).toBe(404);
    expect(blockedRes.body).toEqual({ error: 'Assigned patient not found.' });
  });
});
