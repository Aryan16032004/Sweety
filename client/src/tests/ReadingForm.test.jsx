import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ReadingForm, { READING_SLOTS } from '../components/ReadingForm';
import { getTodayDateString } from '../utils/date';

describe('ReadingForm', () => {
  const today = getTodayDateString();

  it('renders date picker (max=today), all 4 slots, and glucose value input', () => {
    render(
      <ReadingForm
        selectedDate={today}
        onDateChange={vi.fn()}
        onSubmit={vi.fn()}
      />
    );

    const dateInput = screen.getByLabelText(/date/i);
    expect(dateInput).toHaveAttribute('type', 'date');
    expect(dateInput).toHaveAttribute('max', today);
    expect(dateInput).toHaveValue(today);

    const slotSelect = screen.getByLabelText(/slot/i);
    for (const slot of READING_SLOTS) {
      expect(screen.getByRole('option', { name: slot })).toBeInTheDocument();
    }
    expect(slotSelect).toHaveValue('Morning (fasting)');

    expect(screen.getByLabelText(/glucose/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /add reading/i })
    ).toBeInTheDocument();
  });

  it('submits { reading_date, slot, value } and resets value on success', async () => {
    const user = userEvent.setup();
    const handleSubmit = vi.fn().mockResolvedValue(true);

    render(
      <ReadingForm
        selectedDate={today}
        onDateChange={vi.fn()}
        onSubmit={handleSubmit}
      />
    );

    await user.selectOptions(screen.getByLabelText(/slot/i), 'After lunch');
    await user.type(screen.getByLabelText(/glucose/i), '142');
    await user.click(screen.getByRole('button', { name: /add reading/i }));

    expect(handleSubmit).toHaveBeenCalledTimes(1);
    expect(handleSubmit).toHaveBeenCalledWith({
      reading_date: today,
      slot: 'After lunch',
      value: '142',
    });
    expect(screen.getByLabelText(/glucose/i)).toHaveValue('');
  });

  it('displays backend validation error messages clearly near the form', async () => {
    const user = userEvent.setup();
    const handleSubmit = vi.fn().mockResolvedValue(false);

    render(
      <ReadingForm
        selectedDate={today}
        onDateChange={vi.fn()}
        onSubmit={handleSubmit}
        serverError="Value must be between 40 and 600 mg/dl."
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Value must be between 40 and 600 mg/dl.'
    );

    await user.type(screen.getByLabelText(/glucose/i), '39');
    await user.click(screen.getByRole('button', { name: /add reading/i }));

    // Value stays in the input when submission fails so the user can fix it
    expect(screen.getByLabelText(/glucose/i)).toHaveValue('39');
  });

  it('populates fields in edit mode and triggers onCancelEdit when Cancel is clicked', async () => {
    const user = userEvent.setup();
    const handleCancel = vi.fn();
    const handleSubmit = vi.fn().mockResolvedValue(true);

    render(
      <ReadingForm
        selectedDate={today}
        onDateChange={vi.fn()}
        editingReading={{
          id: 5,
          reading_date: '2026-12-01',
          slot: 'After dinner',
          value: 165,
        }}
        onSubmit={handleSubmit}
        onCancelEdit={handleCancel}
      />
    );

    expect(screen.getByLabelText(/date/i)).toHaveValue('2026-12-01');
    expect(screen.getByLabelText(/slot/i)).toHaveValue('After dinner');
    expect(screen.getByLabelText(/glucose/i)).toHaveValue('165');

    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(handleCancel).toHaveBeenCalledTimes(1);
  });
});
