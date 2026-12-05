import { useCallback, useEffect, useState } from 'react';
import api from '../api/axios';
import Navbar from '../components/Navbar';
import ReportSummary from '../components/ReportSummary';
import { getTodayDateString } from '../utils/date';

export default function ReportsPage() {
  const today = getTodayDateString();
  const [selectedDate, setSelectedDate] = useState(today);
  const [daily, setDaily] = useState(null);
  const [monthToDate, setMonthToDate] = useState(null);
  const [monthly, setMonthly] = useState(null);
  const [monthReadings, setMonthReadings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchReports = useCallback(async (date) => {
    if (!date) return;
    setIsLoading(true);
    setError('');

    const monthStart = `${date.slice(0, 7)}-01`;

    try {
      const [dailyRes, mtdRes, monthlyRes, readingsRes] = await Promise.all([
        api.get('/reports/daily', { params: { date } }),
        api.get('/reports/month-to-date', { params: { date } }),
        api.get('/reports/monthly', { params: { date } }),
        api.get('/readings', {
          params: { from: monthStart, to: date, limit: 200 },
        }),
      ]);

      setDaily(dailyRes.data);
      setMonthToDate(mtdRes.data);
      setMonthly(monthlyRes.data);
      setMonthReadings(readingsRes.data.data || []);
    } catch (err) {
      setError(
        err.response?.data?.error || 'Could not load reports. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports(selectedDate);
  }, [selectedDate, fetchReports]);

  return (
    <div className="page-shell">
      <Navbar />

      <main className="container">
        <div className="reports-top">
          <div className="page-header">
            <h1>Reports</h1>
            <p className="subtitle">
              Daily, month-to-date, and previous-month glucose summaries
            </p>
          </div>

          <div className="form-group date-filter-group">
            <label htmlFor="report-date">Report Date</label>
            <input
              id="report-date"
              type="date"
              max={today}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>
        </div>

        {error && (
          <div className="error-alert" role="alert">
            {error}
          </div>
        )}

        {isLoading ? (
          <section className="card">
            <p className="status-text">Loading reports...</p>
          </section>
        ) : (
          <ReportSummary
            daily={daily}
            monthToDate={monthToDate}
            monthly={monthly}
            monthReadings={monthReadings}
          />
        )}
      </main>
    </div>
  );
}
