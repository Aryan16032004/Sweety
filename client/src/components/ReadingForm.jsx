import { useEffect, useState } from 'react';
import { getTodayDateString } from '../utils/date';

export const READING_SLOTS = [
  'Morning (fasting)',
  'After breakfast',
  'After lunch',
  'After dinner',
];

/**
 * Reusable form for adding or editing a blood glucose reading.
 * Extracted into its own component so it can be unit-tested independently.
 * Uses `noValidate` so validation rules stay enforced on the backend and
 * the frontend simply displays backend error messages.
 */
export default function ReadingForm({
  selectedDate,
  onDateChange,
  editingReading = null,
  onSubmit,
  onCancelEdit,
  serverError = '',
  isSubmitting = false,
}) {
  const [readingDate, setReadingDate] = useState(selectedDate);
  const [slot, setSlot] = useState(READING_SLOTS[0]);
  const [value, setValue] = useState('');

  const today = getTodayDateString();
  const isEditing = Boolean(editingReading);

  useEffect(() => {
    if (editingReading) {
      setReadingDate(editingReading.reading_date);
      setSlot(editingReading.slot);
      setValue(String(editingReading.value));
    } else {
      setReadingDate(selectedDate);
      setSlot(READING_SLOTS[0]);
      setValue('');
    }
  }, [editingReading, selectedDate]);

  const handleDateChange = (e) => {
    const nextDate = e.target.value;
    setReadingDate(nextDate);
    if (!isEditing && onDateChange) {
      onDateChange(nextDate);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const succeeded = await onSubmit({
      reading_date: readingDate,
      slot,
      value,
    });

    if (succeeded && !isEditing) {
      setValue('');
    }
  };

  return (
    <section className="card">
      <h2>{isEditing ? 'Edit Reading' : 'Add Reading'}</h2>

      {serverError && (
        <div className="error-alert" role="alert">
          {serverError}
        </div>
      )}

      <form className="reading-form" onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label htmlFor="reading-date">Date</label>
          <input
            id="reading-date"
            type="date"
            max={today}
            value={readingDate}
            onChange={handleDateChange}
          />
        </div>

        <div className="form-group">
          <label htmlFor="reading-slot">Slot</label>
          <select
            id="reading-slot"
            value={slot}
            onChange={(e) => setSlot(e.target.value)}
          >
            {READING_SLOTS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="reading-value">Glucose (mg/dl)</label>
          {/* Using text + inputMode="numeric" avoids browser number-input quirks and lets backend validate decimals/range */}
          <input
            id="reading-value"
            type="text"
            inputMode="numeric"
            placeholder="40 - 600"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </div>

        <div className="form-actions">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSubmitting}
          >
            {isSubmitting
              ? 'Saving...'
              : isEditing
                ? 'Update Reading'
                : 'Add Reading'}
          </button>

          {isEditing && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onCancelEdit}
              disabled={isSubmitting}
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
