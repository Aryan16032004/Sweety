import { useState } from 'react';
import { getGlucoseStatus } from '../utils/glucose';
import ConfirmDialog from './ConfirmDialog';

export default function ReadingList({
  selectedDate,
  readings,
  isLoading,
  error,
  onEdit,
  onDelete,
}) {
  const [pendingDelete, setPendingDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      await onDelete(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section className="card">
      <div className="list-header">
        <div>
          <h2>Readings for {selectedDate}</h2>
          <p className="list-subtitle">Up to 4 meal-slot readings per day</p>
        </div>
        <span className="count-badge">{readings.length} / 4 logged</span>
      </div>

      {error && (
        <div className="error-alert" role="alert">
          {error}
        </div>
      )}

      {isLoading ? (
        <p className="status-text">Loading readings...</p>
      ) : readings.length === 0 ? (
        <div className="empty-state">
          <p className="status-text">
            No readings recorded for {selectedDate}. Add your first reading above.
          </p>
        </div>
      ) : (
        <ul className="reading-list">
          {readings.map((reading) => {
            const status = getGlucoseStatus(reading.value);
            return (
              <li key={reading.id} className="reading-item">
                <div className="reading-info">
                  <span className="reading-slot">{reading.slot}</span>
                  <div className="reading-value-row">
                    <span className="reading-value">{reading.value} mg/dl</span>
                    <span className={`status-pill ${status.className}`}>
                      {status.label}
                    </span>
                  </div>
                </div>

                <div className="reading-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => onEdit(reading)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => setPendingDelete(reading)}
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        title="Delete Reading"
        message={
          pendingDelete
            ? `Are you sure you want to delete the ${pendingDelete.slot} reading (${pendingDelete.value} mg/dl) for ${pendingDelete.reading_date}?`
            : ''
        }
        confirmLabel="Delete"
        isConfirming={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </section>
  );
}
