import { useCallback, useRef } from 'react';
import OperatorService from '../../StaffService/OperatorService';

/**
 * 2026-11-29 (user): the Schedule form fills the legs after the one the Operator changed, from the server's planner
 * (the route's travel time + the turnaround, rounded up to the half hour). Returns plan(options) -> the planned legs,
 * or null when a newer request was made meanwhile (the newest change wins) or the plan could not be made.
 */
export default function useAutoLegTimes() {
  const latest = useRef(0);

  return useCallback(async ({ routeId, date, serviceType, fromIndex, time, count }) => {
    const ticket = latest.current + 1;
    latest.current = ticket;
    try {
      const res = await OperatorService.planShiftBlockLegs({
        route_id: routeId,
        scheduled_date: date,
        first_departure_time: time,
        service_type: serviceType || 'regular',
        start_leg: fromIndex + 1,
        leg_count: count,
      });
      if (ticket !== latest.current) return null;
      return Array.isArray(res?.data?.legs) ? res.data.legs : null;
    } catch {
      return null; // the Operator keeps the times as they are and can type them
    }
  }, []);
}
