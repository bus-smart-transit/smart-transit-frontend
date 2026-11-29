import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';

const mocks = vi.hoisted(() => ({ planShiftBlockLegs: vi.fn() }));
vi.mock('../../../StaffService/OperatorService', () => ({ default: mocks }));

import useAutoLegTimes from '../useAutoLegTimes';

// 2026-11-29 (user): the Schedule form asks the planner for the legs after the one that changed; the newest change wins.
describe('useAutoLegTimes', () => {
  beforeEach(() => vi.clearAllMocks());

  it('asks the planner from the changed leg for the remaining legs', async () => {
    mocks.planShiftBlockLegs.mockResolvedValue({ data: { legs: [{ suggested_departure: '07:00' }, { suggested_departure: '08:30' }] } });
    const { result } = renderHook(() => useAutoLegTimes());

    const legs = await result.current({ routeId: '6', date: '2026-12-01', serviceType: 'regular', fromIndex: 2, time: '07:00', count: 2 });

    expect(mocks.planShiftBlockLegs).toHaveBeenCalledWith({ route_id: '6', scheduled_date: '2026-12-01', first_departure_time: '07:00', service_type: 'regular', start_leg: 3, leg_count: 2 });
    expect(legs.map((l) => l.suggested_departure)).toEqual(['07:00', '08:30']);
  });

  it('drops an older answer when a newer change was made, and gives null when the plan fails', async () => {
    let releaseFirst;
    mocks.planShiftBlockLegs
      .mockImplementationOnce(() => new Promise((resolve) => { releaseFirst = () => resolve({ data: { legs: [{ suggested_departure: '06:00' }] } }); }))
      .mockResolvedValueOnce({ data: { legs: [{ suggested_departure: '07:00' }] } })
      .mockRejectedValueOnce(new Error('no route'));
    const { result } = renderHook(() => useAutoLegTimes());

    const older = result.current({ routeId: '6', date: '2026-12-01', fromIndex: 0, time: '06:00', count: 2 });
    const newer = await result.current({ routeId: '6', date: '2026-12-01', fromIndex: 0, time: '07:00', count: 2 });
    releaseFirst();

    expect(await older).toBeNull();
    expect(newer).toHaveLength(1);
    expect(await result.current({ routeId: '6', date: '2026-12-01', fromIndex: 0, time: '07:00', count: 2 })).toBeNull();
  });
});
