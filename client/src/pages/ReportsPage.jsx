import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../api/axios';
import Navbar from '../components/Navbar';
import { formatDateRangeLabel, getTodayDateString } from '../utils/date';

const SLOT_ORDER = {
  'Morning (fasting)': 1,
  'After breakfast': 2,
  'After lunch': 3,
  'After dinner': 4,
};

function ReportCard({ title, report, children }) {
  const rangeLabel = report
    ? formatDateRangeLabel(report.from, report.to)
    : '';

  return (
    <section className="card report-card">
      <div className="report-card-header">
        <h2>{title}</h2>
        {rangeLabel && <span className="range-label">{rangeLabel}</span>}
      </div>

      {!report || report.count === 0 ? (
        <p className="status-text">
          No readings recorded for this period yet.
        </p>
      ) : (
        <>
          <div className="stats-grid">
            <div className="stat-box">
              <span className="stat-label">Highest</span>
              <span className="stat-value">{report.highest} mg/dl</span>
            </div>
            <div className="stat-box">
              <span className="stat-label">Lowest</span>
              <span className="stat-value">{report.lowest} mg/dl</span>
            </div>
            <div className="stat-box">
              <span className="stat-label">Average</span>
              <span className="stat-value">{report.average} mg/dl</span>
            </div>
            <div className="stat-box">
              <span className="stat-label">Count</span>
              <span className="stat-value">{report.count}</span>
            </div>
          </div>
          {children}
        </>
      )}
    </section>
  );
}

/**
 * Custom tooltip so hovering a chart point clearly shows the reading's date, slot, and value.
 */
function ChartTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const point = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-date">{point.reading_date}</div>
      <div>{point.slot}</div>
      <strong>{point.value} mg/dl</strong>
    </div>
  );
}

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

    // First day of the selected date's month (YYYY-MM-01)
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

  // Shape readings for Recharts: sort chronologically (oldest -> newest, then by meal slot),
  // and map each reading to a flat object: { shortDate, reading_date, slot, value }.
  const chartData = useMemo(() => {
    return [...monthReadings]
      .sort((a, b) => {
        if (a.reading_date !== b.reading_date) {
          return a.reading_date.localeCompare(b.reading_date);
        }
        return (SLOT_ORDER[a.slot] || 99) - (SLOT_ORDER[b.slot] || 99);
      })
      .map((r) => ({
        shortDate: r.reading_date.slice(5), // "MM-DD" keeps X-axis labels compact
        reading_date: r.reading_date,
        slot: r.slot,
        value: r.value,
      }));
  }, [monthReadings]);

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
          <>
            <div className="reports-grid">
              <ReportCard title="Daily" report={daily}>
                {daily?.readings?.length > 0 && (
                  <ul className="daily-slot-list">
                    {daily.readings.map((r) => (
                      <li key={r.id} className="daily-slot-item">
                        <span>{r.slot}</span>
                        <strong>{r.value} mg/dl</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </ReportCard>

              <ReportCard title="Month-to-Date" report={monthToDate} />

              <ReportCard title="Previous Month" report={monthly} />
            </div>

            <section className="card">
              <div className="report-card-header">
                <h2>Month Trend</h2>
                {monthToDate && (
                  <span className="range-label">
                    {formatDateRangeLabel(monthToDate.from, monthToDate.to)}
                  </span>
                )}
              </div>

              {chartData.length === 0 ? (
                <p className="status-text">
                  No readings recorded in this month yet to plot.
                </p>
              ) : (
                <div className="chart-wrapper">
                  <ResponsiveContainer width="100%" height={280}>
                    <LineChart
                      data={chartData}
                      margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="shortDate" tick={{ fontSize: 12 }} />
                      <YAxis domain={['auto', 'auto']} tick={{ fontSize: 12 }} />
                      <Tooltip content={<ChartTooltip />} />
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke="#2563eb"
                        strokeWidth={2}
                        dot={{ r: 4 }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
