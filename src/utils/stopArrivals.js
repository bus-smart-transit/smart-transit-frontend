// Batch 77 (user, 2026-11-17): words and colours for the "Next arrivals" card of a stop pin on Track Bus. The server's
// StopArrivalsService gives each bus's minutes, live flag and delay; this only chooses how to show them.
import { clock12 } from './clock';

/** The ETA band of one arrival: Delayed, Arriving (5 min or less), Approaching (6 to 15), Expected later (16+). */
export function etaBand(arrival) {
  if (arrival?.delayed) {
    const late = Number(arrival?.late_by_minutes);
    return { key: 'delayed', label: Number.isFinite(late) && late > 0 ? `Delayed +${late} min` : 'Delayed', tone: 'bg-red-100 text-red-800' };
  }
  const minutes = Number(arrival?.eta_minutes);
  if (!Number.isFinite(minutes)) return { key: 'unknown', label: 'Not provided', tone: 'bg-slate-100 text-slate-600' };
  if (minutes <= 5) return { key: 'arriving', label: 'Arriving', tone: 'bg-emerald-100 text-emerald-800' };
  if (minutes <= 15) return { key: 'approaching', label: 'Approaching', tone: 'bg-amber-100 text-amber-800' };
  return { key: 'later', label: 'Expected later', tone: 'bg-slate-100 text-slate-700' };
}

/** "3 min", or "Now" when the bus is at the stop. */
export function etaText(arrival) {
  const minutes = Number(arrival?.eta_minutes);
  if (!Number.isFinite(minutes)) return 'Not provided';
  return minutes <= 0 ? 'Now' : `${minutes} min`;
}

/** "{bus company} – {body no}", falling back to the server's bus label, then "Not provided". */
export function busLine(arrival) {
  const company = String(arrival?.bus_company || '').trim();
  const body = String(arrival?.body_no || '').trim();
  if (company && body) return `${company} – ${body}`;
  return company || body || String(arrival?.bus_label || '').trim() || 'Not provided';
}

/**
 * Batch 79 (user, 2026-11-18): the card names the bus by its body number on its own line, with the company under it, so a
 * long company name never hides the body number. Falls back to the server's bus label, then "Not provided".
 */
export function busParts(arrival) {
  const company = String(arrival?.bus_company || '').trim();
  const body = String(arrival?.body_no || '').trim();
  if (body) return { title: body, subtitle: company || null };
  return { title: company || String(arrival?.bus_label || '').trim() || 'Not provided', subtitle: null };
}

/** Batch 79 (user): "Expected 12:39 PM · ETA 12:45 PM" (the timetable time at the stop, then the estimate). */
export function expectedAndEta(arrival) {
  const expected = clock12(arrival?.scheduled_time);
  const eta = clock12(arrival?.eta_time);
  return [expected && `Expected ${expected}`, eta && `ETA ${eta}`].filter(Boolean).join(' · ') || 'Not provided';
}

/** "Last updated just now" / "Last updated 2 min ago", from the server's time of the answer. */
export function updatedText(updatedAt, now = Date.now()) {
  const at = Date.parse(updatedAt || '');
  if (!Number.isFinite(at)) return '';
  const minutes = Math.floor(Math.max(0, now - at) / 60000);
  return minutes < 1 ? 'Last updated just now' : `Last updated ${minutes} min ago`;
}

/**
 * 2026-11-20 (user: two buses from the same terminal, one hid the other): the arrivals grouped by where the buses go,
 * soonest group first and soonest bus first in each ("To {destination}" for each).
 */
/** 2026-12-03 (user): the two sides of the stop card, in this order. */
export const DIRECTIONS = [
  { key: 'outbound', label: 'Outbound' },
  { key: 'inbound', label: 'Inbound' },
];

/**
 * 2026-12-03 (user): the arrivals split into outbound and inbound buses, keeping their order (soonest first). A bus the
 * server sent no direction for counts as outbound (a one-way trip runs out).
 */
export function splitByDirection(arrivals) {
  const split = { outbound: [], inbound: [] };
  for (const arrival of Array.isArray(arrivals) ? arrivals : []) {
    split[arrival?.direction === 'inbound' ? 'inbound' : 'outbound'].push(arrival);
  }
  return split;
}

/** The side the card opens on: the one with the soonest bus (outbound when there are none). */
export function firstDirection(arrivals) {
  const first = (Array.isArray(arrivals) ? arrivals : [])[0];
  return first?.direction === 'inbound' ? 'inbound' : 'outbound';
}

/** The other side after a swipe: left shows the next side, right the previous one; null when there is none. */
export function swipedDirection(current, dx, threshold = 50) {
  if (Math.abs(dx) < threshold) return null;
  const index = DIRECTIONS.findIndex((d) => d.key === current);
  const next = DIRECTIONS[index + (dx < 0 ? 1 : -1)];
  return next ? next.key : null;
}

export function groupByDestination(arrivals) {
  const groups = new Map();
  for (const arrival of Array.isArray(arrivals) ? arrivals : []) {
    const destination = arrival?.destination || 'Not provided';
    if (!groups.has(destination)) groups.set(destination, []);
    groups.get(destination).push(arrival);
  }
  return [...groups.entries()].map(([destination, list]) => ({ destination, arrivals: list }));
}
