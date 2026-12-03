import { describe, expect, it } from 'vitest';
import { fillLaterLegs, isFullTime } from '../legPlanning';

// 2026-11-29 (user): the legs after the one the Operator changed take the planner's times; the others stay.
describe('fillLaterLegs', () => {
  const planned = (times) => times.map((t, i) => ({ leg_index: i + 1, suggested_departure: t, spills_into_next_day: false }));

  it('fills the legs after the changed one and leaves the earlier ones', () => {
    expect(fillLaterLegs(['06:00', '07:00', '08:00', '09:00'], 1, planned(['07:00', '08:30', '10:00']))).toEqual(['06:00', '07:00', '08:30', '10:00']);
    expect(fillLaterLegs(['07:00', '', '', ''], 0, planned(['07:00', '08:30', '10:00', '11:30']))).toEqual(['07:00', '08:30', '10:00', '11:30']);
  });

  it('keeps a leg the planner could not time (unknown travel time or after midnight)', () => {
    const legs = [{ suggested_departure: '22:00' }, { suggested_departure: '23:30' }, { suggested_departure: '01:00', spills_into_next_day: true }];
    expect(fillLaterLegs(['22:00', '', '05:00'], 0, legs)).toEqual(['22:00', '23:30', '05:00']);
    expect(fillLaterLegs(['06:00', '08:00'], 0, [{ suggested_departure: '06:00' }])).toEqual(['06:00', '08:00']);
  });

  it('knows a full time', () => {
    expect(isFullTime('07:30')).toBe(true);
    expect(isFullTime('')).toBe(false);
    expect(isFullTime('7:3')).toBe(false);
  });
});
