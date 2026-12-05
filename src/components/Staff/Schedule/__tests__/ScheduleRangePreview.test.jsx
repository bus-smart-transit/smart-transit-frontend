import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import ScheduleRangePreview from '../ScheduleRangePreview';
import { rangeSpan } from '../../../../utils/scheduleRange';

const preview = {
  from_date: '2026-10-07', to_date: '2026-10-09', create_count: 2, skip_count: 1,
  days: [
    { date: '2026-10-07', ok: true, reason: null },
    { date: '2026-10-08', ok: false, reason: 'This driver already has a shift block scheduled for this date.' },
    { date: '2026-10-09', ok: true, reason: null },
  ],
};

const chips = () => screen.getAllByTestId('range-day').map((chip) => chip.getAttribute('aria-label'));

describe('ScheduleRangePreview', () => {
  test('shows each day as a chip with the date span and the skipped reason, and saves nothing until confirmed', () => {
    const onConfirm = vi.fn();
    render(<ScheduleRangePreview preview={preview} saving={false} onConfirm={onConfirm} />);

    expect(screen.getByText(/2 of 3 days can be scheduled/)).toBeTruthy();
    expect(screen.getByTestId('range-span')).toHaveTextContent('Wed, Oct 7 to Fri, Oct 9');
    expect(chips()).toEqual(['Wed, Oct 7, will be scheduled', 'Thu, Oct 8, skipped', 'Fri, Oct 9, will be scheduled']);
    expect(screen.getAllByTestId('range-skipped-day').map((row) => row.textContent)).toEqual([
      'Thu, Oct 8 skipped: This driver already has a shift block scheduled for this date.',
    ]);
    expect(screen.getByText('Nothing is saved until you confirm.')).toBeTruthy();
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Schedule 2 days' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  // 2026-12-05 (user: a month took the whole screen): every day of a long range fits as chips; no skipped list.
  test('keeps a month compact: one chip per day and no skipped list when every day can be scheduled', () => {
    const days = Array.from({ length: 27 }, (_, i) => ({ date: `2026-12-${String(5 + i).padStart(2, '0')}`, ok: true, reason: null }));
    render(<ScheduleRangePreview preview={{ create_count: 27, days }} saving={false} onConfirm={() => {}} />);

    expect(screen.getAllByTestId('range-day')).toHaveLength(27);
    expect(screen.getByTestId('range-span')).toHaveTextContent('Sat, Dec 5 to Thu, Dec 31');
    expect(screen.queryByTestId('range-skipped')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Schedule 27 days' })).toBeEnabled();
    expect(rangeSpan([{ date: '2026-12-05' }])).toBe('Sat, Dec 5');
    expect(rangeSpan([])).toBe('');
  });

  test('disables confirm while a request is out (no double tap) and when no day can be scheduled', () => {
    const { rerender } = render(<ScheduleRangePreview preview={preview} saving onConfirm={() => {}} />);
    expect(screen.getByRole('button', { name: /Schedule 2 days/ })).toBeDisabled();

    rerender(<ScheduleRangePreview preview={{ ...preview, create_count: 0, days: preview.days.map((d) => ({ ...d, ok: false, reason: 'Busy.' })) }} saving={false} onConfirm={() => {}} />);
    expect(screen.getByRole('button', { name: 'No days to schedule' })).toBeDisabled();
  });

  test('shows the result with the skipped days and their reason', () => {
    const onDone = vi.fn();
    const result = { ...preview, message: '2 days scheduled, 1 skipped', days: preview.days.map((d) => (d.ok ? { ...d, shift_block_id: 1 } : d)) };
    render(<ScheduleRangePreview result={result} onDone={onDone} />);

    expect(screen.getByText('2 days scheduled, 1 skipped')).toBeTruthy();
    expect(chips()).toEqual(['Wed, Oct 7, scheduled', 'Thu, Oct 8, skipped', 'Fri, Oct 9, scheduled']);
    expect(screen.getByTestId('range-skipped')).toHaveTextContent('Thu, Oct 8 skipped: This driver already has a shift block scheduled for this date.');
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  test('renders nothing without a preview', () => {
    const { container } = render(<ScheduleRangePreview preview={null} onConfirm={() => {}} />);
    expect(container.firstChild).toBeNull();
  });
});
