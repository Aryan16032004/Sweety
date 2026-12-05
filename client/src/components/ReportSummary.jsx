import { useMemo } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDateRangeLabel } from '../utils/date';
import { getGlucoseStatus } from '../utils/glucose';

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
        <div className="empty-state">
          <p className="status-text">
            No readings recorded for this period yet.
          </p>
        </div>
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
            <div className="stat-box stat-highlight">
              <span className="stat-label">Average</span>
              <span className="stat-value">{report.average} mg/dl</span>
            </div>
            <div className="stat-box">
              <span className="stat-label">Readings</span>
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

/**
 * Reusable report cards + Recharts trend chart shared by Patient ReportsPage and DoctorPage.
 */
export default function ReportSummary({
  daily,
  monthToDate,
  monthly,
  monthReadings = [],
}) {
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
        shortDate: r.reading_date.slice(5),
        reading_date: r.reading_date,
        slot: r.slot,
        value: r.value,
      }));
  }, [monthReadings]);

  return (
    <>
      <div className="reports-grid">
        <ReportCard title="Daily" report={daily}>
          {daily?.readings?.length > 0 && (
            <ul className="daily-slot-list">
              {daily.readings.map((r) => {
                const status = getGlucoseStatus(r.value);
                return (
                  <li key={r.id} className="daily-slot-item">
                    <span>{r.slot}</span>
                    <span className="daily-slot-right">
                      <strong>{r.value} mg/dl</strong>
                      <span className={`status-pill ${status.className}`}>
                        {status.label}
                      </span>
                    </span>
                  </li>
                );
              })}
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
          <div className="empty-state">
            <p className="status-text">
              No readings recorded in this month yet to plot.
            </p>
          </div>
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
                  stroke="#0d9488"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#0d9488' }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </>
  );
}
