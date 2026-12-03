export default function ReadingList({
  selectedDate,
  readings,
  isLoading,
  error,
  onEdit,
  onDelete,
}) {
  const handleDeleteClick = (reading) => {
    const confirmed = window.confirm(
      `Delete ${reading.slot} reading (${reading.value} mg/dl) for ${reading.reading_date}?`
    );
    if (confirmed) {
      onDelete(reading.id);
    }
  };

  return (
    <section className="card">
      <div className="list-header">
        <h2>Readings for {selectedDate}</h2>
        <span className="count-badge">{readings.length} / 4</span>
      </div>

      {error && (
        <div className="error-alert" role="alert">
          {error}
        </div>
      )}

      {isLoading ? (
        <p className="status-text">Loading readings...</p>
      ) : readings.length === 0 ? (
        <p className="status-text">
          No readings recorded for {selectedDate}. Add your first reading above.
        </p>
      ) : (
        <ul className="reading-list">
          {readings.map((reading) => (
            <li key={reading.id} className="reading-item">
              <div className="reading-info">
                <span className="reading-slot">{reading.slot}</span>
                <span className="reading-value">{reading.value} mg/dl</span>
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
                  onClick={() => handleDeleteClick(reading)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
