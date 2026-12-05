// Phase B (smarttransit_prompt.md §4.13): scheduling the same shift block on every day From..To. The server decides
// which days are created (POST operator/shift-blocks/range); these helpers only shape the form and the preview.

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_LEG_TIMES = ['06:00', '08:30', '11:00', '13:30'];

/** Number of calendar days From..To, both included; 0 when either is missing or To is before From. */
export function rangeDayCount(from, to) {
  if (!from || !to) return 0;
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;
  return Math.round((end - start) / DAY_MS) + 1;
}

/** A multi-leg form with a To date after its From date: it goes through preview and confirm. */
export function isRangeSchedule(form) {
  return form?.trip_type === 'round_trip' && rangeDayCount(form?.trip_date, form?.to_date) > 1;
}

/** The request body for both range calls (From is the form's trip_date). */
export function rangePayload(form) {
  return {
    fleet_id: Number(form.fleet_id), // 2026-11-21 (user): the bus and route chosen for this schedule
    route_id: Number(form.route_id),
    // 2026-12-05 (user: an 8-day range gave a server error): no crew chosen yet is null, never 0.
    driver_id: form.driver_id ? Number(form.driver_id) : null,
    conductor_id: form.conductor_id ? Number(form.conductor_id) : null,
    block_type: form.block_type,
    from_date: form.trip_date,
    to_date: form.to_date,
    service_type: form.service_type || 'regular',
    leg_departure_times: Array.isArray(form.leg_departure_times) ? form.leg_departure_times : DEFAULT_LEG_TIMES,
  };
}

/** Identifies what a preview was made for; when the form no longer matches it, the preview is out of date. */
export function rangeKey(form) {
  return JSON.stringify(rangePayload(form));
}

/** "Wed, Oct 7" for a Y-m-d date, read as a calendar day (no timezone shift). */
export function formatRangeDay(date) {
  const parsed = Date.parse(`${date}T00:00:00Z`);
  if (!Number.isFinite(parsed)) return String(date ?? '');
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(parsed));
}

/** 2026-12-05 (user): the range in one phrase, "Sat, Dec 5 to Thu, Dec 31" ('' when there are no days). */
export function rangeSpan(days) {
  const list = Array.isArray(days) ? days : [];
  if (list.length === 0) return '';
  const first = formatRangeDay(list[0].date);
  const last = formatRangeDay(list[list.length - 1].date);
  return list.length === 1 ? first : `${first} to ${last}`;
}

/** The confirm button's words for a preview: "Schedule 1 day", "Schedule 4 days". */
export function scheduleButtonLabel(createCount) {
  return createCount === 1 ? 'Schedule 1 day' : `Schedule ${createCount} days`;
}
