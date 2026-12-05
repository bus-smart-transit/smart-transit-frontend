import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { formatRangeDay, rangeSpan, scheduleButtonLabel } from '../../../utils/scheduleRange'

// Phase B (§4.13): what each day of a From..To schedule will be (preview) or was (result), as the server decided it.
// Nothing is created until the Operator presses the confirm button.
// 2026-12-05 (user: a month took the whole screen): one summary line with the date span, the days as small chips that
// wrap (teal: scheduled, red: skipped), and the skipped days listed with their reason under them.

function DayChips({ days, created }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Days" data-testid="range-days">
      {days.map((day) => {
        const ok = day.ok === true
        const status = ok ? (created ? 'scheduled' : 'will be scheduled') : 'skipped'
        return (
          <li
            key={day.date}
            data-testid="range-day"
            data-ok={ok ? 'true' : 'false'}
            title={ok ? undefined : day.reason}
            aria-label={`${formatRangeDay(day.date)}, ${status}`}
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${ok ? 'bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-200' : 'bg-rose-50 text-rose-700 line-through ring-1 ring-inset ring-rose-200'}`}
          >
            {ok
              ? <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              : <XCircle className="h-3 w-3 shrink-0" aria-hidden="true" />}
            {formatRangeDay(day.date)}
          </li>
        )
      })}
    </ul>
  )
}

/** The skipped days with their reason, the part the Operator has to read. */
function SkippedDays({ days }) {
  const skipped = days.filter((day) => day.ok !== true)
  if (skipped.length === 0) return null
  return (
    <ul className="space-y-1 rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-800" data-testid="range-skipped">
      {skipped.map((day) => (
        <li key={day.date} data-testid="range-skipped-day">
          <span className="font-semibold">{formatRangeDay(day.date)}</span> skipped: {day.reason}
        </li>
      ))}
    </ul>
  )
}

function Summary({ text, days }) {
  const span = rangeSpan(days)
  return (
    <p className="text-sm font-semibold text-slate-900">
      {text}
      {span && <span className="font-normal text-slate-600" data-testid="range-span"> · {span}</span>}
    </p>
  )
}

export default function ScheduleRangePreview({ preview, result, saving, onConfirm, onDone }) {
  if (result) {
    const days = result.days ?? []
    return (
      <section className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3" aria-live="polite" data-testid="range-result">
        <Summary text={result.message || `${result.create_count} days scheduled`} days={days} />
        <DayChips days={days} created />
        <SkippedDays days={days} />
        <div className="flex justify-end pt-1">
          <button type="button" onClick={onDone} className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700">Done</button>
        </div>
      </section>
    )
  }

  if (!preview) return null

  const days = preview.days ?? []
  const createCount = Number(preview.create_count) || 0
  return (
    <section className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3" aria-live="polite" data-testid="range-preview">
      <Summary text={`${createCount} of ${days.length} days can be scheduled`} days={days} />
      <DayChips days={days} />
      <SkippedDays days={days} />
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <p className="text-xs text-slate-500">Nothing is saved until you confirm.</p>
        <button
          type="button"
          onClick={onConfirm}
          disabled={saving || createCount === 0}
          className="flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {createCount === 0 ? 'No days to schedule' : scheduleButtonLabel(createCount)}
        </button>
      </div>
    </section>
  )
}
