import { useCallback, useEffect, useState } from 'react';
import api from '../api/axios';
import Navbar from '../components/Navbar';
import ReportSummary from '../components/ReportSummary';
import { getTodayDateString } from '../utils/date';

export default function DoctorPage() {
  const today = getTodayDateString();
  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [selectedDate, setSelectedDate] = useState(today);

  const [patientsLoading, setPatientsLoading] = useState(true);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [patientError, setPatientError] = useState('');
  const [assignEmail, setAssignEmail] = useState('');
  const [assignError, setAssignError] = useState('');
  const [assignSuccess, setAssignSuccess] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);

  const [patientReports, setPatientReports] = useState(null);

  const fetchPatients = useCallback(async () => {
    setPatientsLoading(true);
    setPatientError('');

    try {
      const res = await api.get('/doctor/patients');
      const list = res.data.data || [];
      setPatients(list);
      if (list.length > 0) {
        setSelectedPatientId((prev) =>
          prev && list.some((p) => p.id === prev) ? prev : list[0].id
        );
      } else {
        setSelectedPatientId(null);
      }
    } catch (err) {
      setPatientError(
        err.response?.data?.error || 'Could not load assigned patients.'
      );
    } finally {
      setPatientsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  const fetchPatientReports = useCallback(async (patientId, date) => {
    if (!patientId || !date) {
      setPatientReports(null);
      return;
    }

    setReportsLoading(true);
    setPatientError('');

    try {
      const res = await api.get(`/doctor/patients/${patientId}/reports`, {
        params: { date },
      });
      setPatientReports(res.data);
    } catch (err) {
      setPatientError(
        err.response?.data?.error || 'Could not load patient reports.'
      );
    } finally {
      setReportsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPatientReports(selectedPatientId, selectedDate);
  }, [selectedPatientId, selectedDate, fetchPatientReports]);

  const handleAssignPatient = async (e) => {
    e.preventDefault();
    setAssignError('');
    setAssignSuccess('');
    setIsAssigning(true);

    try {
      const res = await api.post('/doctor/patients', { email: assignEmail });
      setAssignEmail('');
      setAssignSuccess(`Assigned ${res.data.name} (${res.data.email}).`);
      await fetchPatients();
      setSelectedPatientId(res.data.id);
    } catch (err) {
      setAssignError(
        err.response?.data?.error || 'Could not assign patient.'
      );
    } finally {
      setIsAssigning(false);
    }
  };

  return (
    <div className="page-shell">
      <Navbar />

      <main className="container">
        <div className="reports-top">
          <div className="page-header">
            <h1>Doctor Portal</h1>
            <p className="subtitle">
              View daily, month-to-date, and monthly glucose reports for assigned patients
            </p>
          </div>

          <div className="form-group date-filter-group">
            <label htmlFor="doctor-report-date">Report Date</label>
            <input
              id="doctor-report-date"
              type="date"
              max={today}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>
        </div>

        <section className="card">
          <div className="doctor-panel-header">
            <div>
              <h2>Assigned Patients</h2>
              <p className="list-subtitle">
                Select a patient to inspect their glucose reports, or assign one by email
              </p>
            </div>

            <form
              className="assign-form"
              onSubmit={handleAssignPatient}
              noValidate
            >
              <input
                type="email"
                placeholder="patient@example.com"
                aria-label="Patient email"
                value={assignEmail}
                onChange={(e) => setAssignEmail(e.target.value)}
              />
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isAssigning}
              >
                {isAssigning ? 'Assigning...' : 'Assign Patient'}
              </button>
            </form>
          </div>

          {assignError && (
            <div className="error-alert" role="alert">
              {assignError}
            </div>
          )}
          {assignSuccess && (
            <div className="success-alert" role="status">
              {assignSuccess}
            </div>
          )}

          {patientsLoading ? (
            <p className="status-text">Loading assigned patients...</p>
          ) : patients.length === 0 ? (
            <div className="empty-state">
              <p className="status-text">
                No patients assigned yet. Enter a patient&apos;s email above to assign them.
              </p>
            </div>
          ) : (
            <div className="patient-chips" role="tablist" aria-label="Assigned patients">
              {patients.map((patient) => (
                <button
                  key={patient.id}
                  type="button"
                  role="tab"
                  aria-selected={patient.id === selectedPatientId}
                  className={
                    patient.id === selectedPatientId
                      ? 'patient-chip active'
                      : 'patient-chip'
                  }
                  onClick={() => setSelectedPatientId(patient.id)}
                >
                  <span className="patient-chip-name">{patient.name}</span>
                  <span className="patient-chip-email">{patient.email}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        {patientError && (
          <div className="error-alert" role="alert">
            {patientError}
          </div>
        )}

        {selectedPatientId && (
          reportsLoading ? (
            <section className="card">
              <p className="status-text">Loading patient reports...</p>
            </section>
          ) : (
            patientReports && (
              <>
                <div className="patient-banner">
                  Viewing reports for <strong>{patientReports.patient.name}</strong>{' '}
                  <span>({patientReports.patient.email})</span>
                </div>
                <ReportSummary
                  daily={patientReports.daily}
                  monthToDate={patientReports.monthToDate}
                  monthly={patientReports.monthly}
                  monthReadings={patientReports.monthReadings}
                />
              </>
            )
          )
        )}
      </main>
    </div>
  );
}
