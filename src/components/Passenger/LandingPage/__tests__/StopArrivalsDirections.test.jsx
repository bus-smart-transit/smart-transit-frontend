import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import useStopArrivals from '../../../../api/hooks/Passenger/useStopArrivals';
import StopArrivalsCard from '../StopArrivalsCard';
import { firstDirection, splitByDirection, swipedDirection } from '../../../../utils/stopArrivals';

vi.mock('../../../../api/hooks/Passenger/useStopArrivals', () => ({ default: vi.fn() }));

// 2026-12-03 (user): the stop card separates outbound and inbound buses. SAMPLE arrivals, soonest first, shaped like
// the server's StopArrivalsService.
const bus = (id, direction, destination, minutes) => ({
  trip_id: id, direction, bus_company: 'Sample Lines', body_no: `10${id}`, destination, eta_minutes: minutes,
  scheduled_time: '13:00', eta_time: '13:00', late_by_minutes: 0, live: false, delayed: false,
});
const answer = (arrivals) => ({ stop: { stop_code: 'sample-stop', name: 'Sample Stop' }, arrivals, updated_at: new Date().toISOString() });
const open = (arrivals) => {
  useStopArrivals.mockReturnValue({ loading: false, data: answer(arrivals), error: '' });
  render(<StopArrivalsCard stop={{ code: 'sample-stop', name: 'Sample Stop' }} onClose={() => {}} />);
};

describe('stop card directions', () => {
  it('splits by direction, opens on the soonest bus\'s side, and swipes between the two', () => {
    const list = [bus(1, 'inbound', 'Home Terminal', 3), bus(2, 'outbound', 'Far Town', 9), bus(3, undefined, 'Far Town', 20)];
    expect(splitByDirection(list).inbound.map((a) => a.trip_id)).toEqual([1]);
    expect(splitByDirection(list).outbound.map((a) => a.trip_id)).toEqual([2, 3]);
    expect(firstDirection(list)).toBe('inbound');
    expect(firstDirection([])).toBe('outbound');
    expect(swipedDirection('outbound', -80)).toBe('inbound');
    expect(swipedDirection('inbound', 80)).toBe('outbound');
    expect(swipedDirection('inbound', -80)).toBeNull();
    expect(swipedDirection('outbound', -20)).toBeNull();
  });

  it('shows the counts, opens on the soonest side, and switches with a tap', () => {
    open([bus(1, 'inbound', 'Home Terminal', 3), bus(2, 'outbound', 'Far Town', 9), bus(3, 'outbound', 'Far Town', 20)]);

    expect(screen.getByRole('tab', { name: 'Outbound (2)' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tab', { name: 'Inbound (1)' })).toHaveAttribute('aria-selected', 'true');
    const side = screen.getByTestId('arrivals-side');
    expect(within(side).getByText('To Home Terminal')).toBeInTheDocument();
    expect(within(side).queryByText('To Far Town')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Outbound (2)' }));
    expect(within(screen.getByTestId('arrivals-side')).getAllByTestId('arrival-body-no').map((n) => n.textContent)).toEqual(['102', '103']);
  });

  it('changes side with a swipe and says when a side has no bus', () => {
    open([bus(2, 'outbound', 'Far Town', 9)]);
    const side = screen.getByTestId('arrivals-side');
    expect(side).toHaveAttribute('data-side', 'outbound');

    fireEvent.touchStart(side, { touches: [{ clientX: 300 }] });
    fireEvent.touchEnd(side, { changedTouches: [{ clientX: 180 }] });

    expect(screen.getByTestId('arrivals-side')).toHaveAttribute('data-side', 'inbound');
    expect(screen.getByTestId('arrivals-side-none')).toHaveTextContent('No inbound buses are due here in the next few hours.');
  });
});
