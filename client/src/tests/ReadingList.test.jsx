import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ReadingList from '../components/ReadingList';

describe('ReadingList delete confirmation dialog', () => {
  const sampleReading = {
    id: 10,
    reading_date: '2026-12-03',
    slot: 'After lunch',
    value: 145,
  };

  it('opens a centered dialog on Delete click and confirms deletion', async () => {
    const user = userEvent.setup();
    const handleDelete = vi.fn().mockResolvedValue(undefined);

    render(
      <ReadingList
        selectedDate="2026-12-03"
        readings={[sampleReading]}
        isLoading={false}
        error=""
        onEdit={vi.fn()}
        onDelete={handleDelete}
      />
    );

    await user.click(screen.getByRole('button', { name: /delete/i }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent('After lunch');
    expect(dialog).toHaveTextContent('145 mg/dl');
    expect(handleDelete).not.toHaveBeenCalled();

    // Cancel closes without deleting
    await user.click(within(dialog).getByRole('button', { name: /cancel/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(handleDelete).not.toHaveBeenCalled();

    // Confirm inside dialog triggers onDelete
    await user.click(screen.getByRole('button', { name: /delete/i }));
    const reopenedDialog = screen.getByRole('dialog');
    await user.click(
      within(reopenedDialog).getByRole('button', { name: /delete/i })
    );

    expect(handleDelete).toHaveBeenCalledTimes(1);
    expect(handleDelete).toHaveBeenCalledWith(10);
  });
});
