import { useState, useEffect, useCallback, useId, isValidElement, cloneElement } from 'react'
import StaffPortalLayout from './StaffPortalLayout'
import OperatorDashboardPage from './Operator/OperatorDashboardPage'
import StaffDirectory from './Operator/StaffDirectory'
import NotificationGroupList from './NotificationGroupList'
import { groupNotifications } from '../../utils/notificationGroups'
import FleetsPage from './Operator/FleetsPage'
import RoutesPage from './Operator/RoutesPage'
import StaffCalendar from './StaffCalendar'
import { ModalShell } from '../ui/Modal'
import OperatorReportsPage from './OperatorReportsPage'
import OperatorService from '../../api/StaffService/OperatorService'
import useDateDrivers from '../../api/hooks/Staff/useDateDrivers'
import { getBookingWindow } from '../../services/bookingService'
import { bookingWindowWarning } from '../../utils/bookingQuery'
import { getBusinessToday } from '../../utils/dates'
import { useOperatorDashboardData, useNotificationBell, useTripRequests, useTripsTab } from '../../api/hooks/Staff/useOperatorDashboard'
import useOperatorAlerts from '../../api/hooks/Staff/useOperatorAlerts'
import { AlertSoundToggle, CrewAlertList, CrewAlertModal } from './Operator/OperatorAlerts'
import { showToast } from '../../utils/toastStore'
import { alertBusText } from '../../utils/crewAlerts'
import { CancelTripModal } from './TripCancellationsPanel'
import LegTimeSuggestion from './LegTimeSuggestion'
import { addRoundTrip, evenLegs, fillLaterLegs, isFullTime, legDirectionLabel, removeRoundTrip } from '../../utils/legPlanning'
import useAutoLegTimes from '../../api/hooks/Staff/useAutoLegTimes'
import ScheduleRangePreview from './Schedule/ScheduleRangePreview'
import CrewShiftTimes from './Operator/CrewShiftTimes'
import { isRangeSchedule, rangeDayCount } from '../../utils/scheduleRange'
import { crewOptionLabel, isPickable, needsCrew, sortForPicker } from '../../utils/crewPicker'
import InfoTip from '../ui/InfoTip'
import { CompanyAdminContext } from './Operator/companyAdmin'
import { roleLabel } from '../../utils/staffForm'
import ProfilePage from '../Account/ProfilePage'
import SchedulePage from './Schedule/SchedulePage'
import ShiftBlocksView from './Schedule/ShiftBlocksView'
import FinancePage from './Finance/FinancePage'
import { OpPageHeader } from './Operator/OperatorUI'
import ViewTabs from '../ui/ViewTabs'
import useTextMessages from '../../api/hooks/useTextMessages'
import { OPERATOR_ROLE, navForRole, viewsForRole } from '../../utils/operatorNav'
import {
  LayoutDashboard, Bus, MapPin, PieChart, Users, Settings, Wallet, CalendarDays,
  Eye,
  X, Loader2, AlertTriangle, Bell,
} from 'lucide-react'
import { SkeletonList, SkeletonPage } from '../ui/Skeleton'
import useBusAvailability from '../../api/hooks/Staff/useBusAvailability'
import { availabilityTime, busOptionLabel, sortBusesForPicker } from '../../utils/busPicker'
const fmt = (v) => {
  if (v == null) return '-'
  const n = Number(v)
  return Number.isNaN(n) ? String(v) : `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2 })}`
}
const fmtDate = (v) => {
  if (!v) return '-'
  const d = new Date(String(v).includes('T') ? v : v + 'T00:00')
  if (Number.isNaN(d.getTime())) return v
  return d.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })
}

const NAV_ICONS = {
  dashboard: LayoutDashboard, staffs: Users, fleets: Bus, routes: MapPin, schedule: CalendarDays, finance: Wallet, reports: PieChart, account: Settings,
}
const NAV = navForRole(OPERATOR_ROLE).map((item) => ({ ...item, icon: NAV_ICONS[item.key] }))

const getStaffFullName = (row) => row?.name || row?.user?.name || row?.user?.username || row?.username || '-'
const getStaffCompanyUserId = (row) => row?.company_user_id || row?.user_id || row?.id

// Batch 60 item 4: `wide` lays a form out across a PC screen (Schedule Service).
function Modal({ title, onClose, children, wide = false }) {
  return (
    <ModalShell label={title} onClose={onClose}>
      <div className={`w-full ${wide ? 'max-w-5xl' : 'max-w-lg'} max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl`}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </ModalShell>
  )
}

const OPERATOR_NOTIFICATION_FIELDS = { id: (n) => n.id, text: (n) => n.message }

// 2026-10-27: in the sidebar beside the profile (dark background), so its button is styled for it.
// 2026-11-24 (user): the crew alerts live here too (an open one counts on the bell and opens in its pop-up), and a
// notification that arrives while the page is open shows as a toast.
function NotificationBell({ crewAlerts = null, onOpenAlert = () => {} }) {
  const {
    open, setOpen,
    notifications,
    unreadCount,
    loadingNotifications,
    handleMarkRead,
    handleMarkGroupRead,
    handleMarkAllRead,
  } = useNotificationBell({
    onNew: (arrived) => arrived.slice(-3).forEach((n) => {
      showToast({ key: `op-notification-${n.id}`, title: 'New notification', body: n.message || '', actionLabel: 'Open', onAction: () => setOpen(true) })
    }),
  })
  const openAlerts = crewAlerts?.open?.length ?? 0
  const badge = unreadCount + openAlerts

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/10 text-slate-200 transition hover:bg-white/20 hover:text-white"
        aria-label={openAlerts > 0 ? `Notifications, ${openAlerts} open crew alert${openAlerts === 1 ? '' : 's'}` : unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        data-testid="operator-bell"
      >
        <Bell className="h-4.5 w-4.5" />
        {badge > 0 && (
          <span className={`absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-bold text-white ${openAlerts > 0 ? 'animate-pulse bg-rose-600' : 'bg-red-500'}`}>
            {badge > 9 ? '9+' : badge}
          </span>
        )}
      </button>

      {open && (
        <Modal title="Notifications" onClose={() => setOpen(false)}>
          {crewAlerts && (
            <div className="mb-4 space-y-2 border-b border-slate-100 pb-4">
              <CrewAlertList alerts={crewAlerts} onOpen={(alertId) => { setOpen(false); onOpenAlert(alertId) }} />
              <AlertSoundToggle alerts={crewAlerts} />
            </div>
          )}
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs text-slate-500">{unreadCount} unread</span>
            <button type="button" onClick={handleMarkAllRead} className="text-xs font-semibold text-teal-600 hover:underline" disabled={unreadCount === 0}>
              Mark all as read
            </button>
          </div>
          <div className="max-h-96 space-y-2 overflow-y-auto">
            {loadingNotifications && notifications.length === 0 ? (
              <SkeletonList label="Loading..." rows={3} />
            ) : notifications.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">No notifications yet.</p>
            ) : (
              // 2026-10-27: notifications of the same kind are one group (utils/notificationGroups).
              <NotificationGroupList
                groups={groupNotifications(notifications, OPERATOR_NOTIFICATION_FIELDS)}
                fields={OPERATOR_NOTIFICATION_FIELDS}
                onMarkRead={(ids) => (ids.length === 1 ? handleMarkRead(ids[0]) : handleMarkGroupRead(ids))}
              />
            )}
          </div>
        </Modal>
      )}
    </>
  )
}

// 2026-10-28: the label is linked to its input (htmlFor/id), so screen readers announce it and it can be found by name.
// A single custom child (a select) gets the same id unless it already has one.
function Field({ label, type = 'text', value, onChange, required, placeholder, hint, info = '', min, children }) {
  const autoId = useId()
  const single = isValidElement(children) ? children : null
  const fieldId = single?.props?.id ?? autoId
  return (
    <div>
      <div className="mb-1 flex items-center gap-1">
        <label htmlFor={children && !single ? undefined : fieldId} className="block text-sm font-medium text-slate-700">{label}{required && <span className="text-red-500 ml-1">*</span>}</label>
        {info && <InfoTip label={`About ${String(label).toLowerCase()}`} text={info} />}
      </div>
      {single ? cloneElement(single, { id: fieldId }) : children ?? (
        <input id={fieldId} type={type} value={value} onChange={onChange} required={required} placeholder={placeholder} min={min}
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-teal-500" />
      )}
      {hint && <p role="status" className="mt-1 text-xs text-amber-700">{hint}</p>}
    </div>
  )
}

const REQUEST_REASON_LABELS = { sick: 'Sick', vehicle_issue: 'Vehicle issue', schedule_conflict: 'Schedule conflict', other: 'Others' }

function TripRequestsPanel({ onDecided, showEmpty = false }) {
  const { requests, busyId, error, loading, decide } = useTripRequests(onDecided)
  if (!showEmpty && requests.length === 0 && !error) return null

  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
      <h2 className="font-display text-sm font-bold text-amber-800">For Approval ({requests.length})</h2>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      {loading && requests.length === 0 ? <SkeletonList label="Loading approval requests..." rows={2} className="mt-3" />
        : requests.length === 0 ? <p className="mt-3 text-sm text-slate-600">No pending approval requests.</p>
          : <ul className="mt-3 space-y-2">
        {requests.map((r) => {
          const route = r.trip?.fleet_route?.route
          const staffName = r.staff?.user?.name || r.staff?.name || 'Staff'
          const reason = r.reason_text || REQUEST_REASON_LABELS[r.reason_code] || 'No reason given'
          return (
            <li key={r.id} className="flex flex-col gap-2 rounded-xl border border-amber-100 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm">
                <p className="font-semibold text-slate-900">{staffName} <span className="font-normal text-slate-500">({roleLabel(r.role)})</span></p>
                <p className="text-xs text-slate-600">{route?.origin || '-'} to {route?.destination || '-'} · {r.trip?.trip_date}</p>
                {r.shift_block_id && (
                  <p className="text-xs font-semibold text-amber-800" data-testid="request-block-label">Shift block #{r.shift_block_id}: all {r.legs_count} legs. Approving releases {staffName} from the whole block.</p>
                )}
                <p className="text-xs text-slate-500">Reason: {reason}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={busyId === r.id} onClick={() => decide(r.id, 'approve')} className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50">Approve</button>
                <button type="button" disabled={busyId === r.id} onClick={() => decide(r.id, 'reject')} className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">Reject</button>
              </div>
            </li>
          )
        })}
          </ul>}
    </section>
  )
}

// Batch 30: the create form behind the one "+ Schedule" button of the Schedule page (it was inside the Trips view). It
// is the same form and the same handler (useTripsTab); only its place changed, so it opens from any Schedule view.
function ScheduleServiceModal({ state, drivers, conductors }) {
  const { showModal, form, setForm, saving, msg, scheduleRoutes, handleSchedule, rangePreview, rangeResult, confirmRange, closeScheduleModal } = state
  const rangeMode = isRangeSchedule(form)
  const rangeDays = rangeDayCount(form.trip_date, form.to_date)
  const today = getBusinessToday()
  const [bookingWindow, setBookingWindow] = useState(null)
  const { drivers: dateDrivers, conductors: dateConductors, loading: loadingDateDrivers, error: dateDriversError } = useDateDrivers(showModal && form.trip_date ? form.trip_date : '', drivers, conductors)
  const planLegs = useAutoLegTimes()
  useEffect(() => {
    if (!showModal) return undefined
    let cancelled = false
    getBookingWindow().then((w) => { if (!cancelled) setBookingWindow(w) }).catch(() => { if (!cancelled) setBookingWindow(null) })
    return () => { cancelled = true }
  }, [showModal])

  // 2026-11-21 (user, Dynamic Route Scheduling): the bus is chosen with the route, from the buses free at that time.
  const busCheck = useBusAvailability({
    routeId: showModal ? form.route_id : '',
    date: form.trip_date,
    time: availabilityTime(form),
    serviceType: form.service_type,
  })
  useEffect(() => {
    if (form.fleet_id && busCheck.ready && !busCheck.loading && !busCheck.buses.some((bus) => String(bus.fleet_id) === String(form.fleet_id) && bus.available)) {
      setForm((previous) => ({ ...previous, fleet_id: '' }))
    }
  }, [busCheck, form.fleet_id, setForm])

  useEffect(() => {
    if (form.driver_id && !dateDrivers.some((driver) => String(getStaffCompanyUserId(driver)) === String(form.driver_id) && !driver.busy_reason)) {
      setForm((previous) => ({ ...previous, driver_id: '' }))
    }
  }, [dateDrivers, form.driver_id, setForm])
  useEffect(() => {
    if (form.conductor_id && !dateConductors.some((person) => String(getStaffCompanyUserId(person)) === String(form.conductor_id) && !person.busy_reason)) {
      setForm((previous) => ({ ...previous, conductor_id: '' }))
    }
  }, [dateConductors, form.conductor_id, setForm])

  const defaultLegTimesByBlock = {
    morning: ['06:00', '08:30', '11:00', '13:30'],
    afternoon: ['12:00', '14:30', '17:00', '19:30'],
  }

  const legsOf = (values) => (Array.isArray(values.leg_departure_times) ? values.leg_departure_times : defaultLegTimesByBlock[values.block_type] || defaultLegTimesByBlock.morning)

  // 2026-11-29 (user): the legs after a changed one fill in by themselves from the route's travel time and the
  // turnaround, rounded up to the half hour (7:00 -> 8:30 on a one-hour route). Every time can still be changed.
  const refillAfter = async (fromIndex, times, changes = {}) => {
    const values = { ...form, ...changes }
    if (!values.route_id || !values.trip_date || !isFullTime(times[fromIndex]) || fromIndex >= times.length - 1) return
    const legs = await planLegs({ routeId: values.route_id, date: values.trip_date, serviceType: values.service_type, fromIndex, time: times[fromIndex], count: times.length - fromIndex })
    if (!legs) return
    setForm((prev) => {
      const current = legsOf(prev)
      return current[fromIndex] === times[fromIndex] ? { ...prev, leg_departure_times: fillLaterLegs(current, fromIndex, legs) } : prev
    })
  }

  const updateLegTime = (index, value) => {
    const times = legsOf(form).map((time, i) => (i === index ? value : time))
    setForm((prev) => ({ ...prev, leg_departure_times: legsOf(prev).map((time, i) => (i === index ? value : time)) }))
    void refillAfter(index, times)
  }

  // A change to what the travel time depends on (route, day, service) times the legs again from the first.
  const changeAndRetime = (changes) => {
    setForm((prev) => ({ ...prev, ...changes }))
    void refillAfter(0, legsOf({ ...form, ...changes }), changes)
  }

  if (!showModal) return null

  if (rangeResult) {
    return (
      <Modal title="Schedule Service" onClose={closeScheduleModal}>
        <ScheduleRangePreview result={rangeResult} onDone={closeScheduleModal} />
      </Modal>
    )
  }

  // 2026-11-21 (user, Dynamic Route Scheduling): every schedule is a multi-leg block that goes out and comes back.
  const legTimes = Array.isArray(form.leg_departure_times) ? form.leg_departure_times : defaultLegTimesByBlock[form.block_type] || defaultLegTimesByBlock.morning
  const chosenRoute = (scheduleRoutes || []).find((route) => String(route.route_id) === String(form.route_id)) || null
  const ends = chosenRoute ? [chosenRoute.origin || 'First stop', chosenRoute.destination || 'Last stop'] : null
  const nonStop = form.service_type === 'express'
  const fieldClass = 'w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-teal-500'

  return (    <Modal title="Schedule Service" onClose={closeScheduleModal} wide>
      <form className="space-y-5" onSubmit={handleSchedule}>
        <fieldset>
          <legend className="text-xs font-semibold text-slate-600">Service type</legend>
          <div className="mt-2 flex flex-wrap gap-3" data-testid="service-type">
            {[['regular', 'Regular', 'Stops at every stop'], ['express', 'Non-stop', 'First and last stop only']].map(([value, label, hint]) => (
              <label key={value} className={`flex min-w-48 flex-1 cursor-pointer items-start gap-2 rounded-xl border px-3 py-2.5 text-sm ${form.service_type === value ? 'border-teal-500 bg-teal-50' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>
                <input type="radio" name="service_type" value={value} checked={(form.service_type || 'regular') === value} onChange={() => changeAndRetime({ service_type: value })} className="mt-0.5 accent-teal-600" />
                <span><span className="block font-semibold text-slate-900">{label}</span><span className="block text-xs text-slate-500">{hint}</span></span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Field label="Route" required info="Every schedule runs out and back on this route, so it starts and ends at the first stop.">
            <select aria-label="Route" value={form.route_id} onChange={e => changeAndRetime({ route_id: e.target.value })} required className={fieldClass} data-testid="schedule-route">
              <option value="">Select a route...</option>
              {(scheduleRoutes || []).map(route => (
                <option key={route.route_id} value={route.route_id}>{route.route_name}</option>
              ))}
            </select>
            {ends && (
              <p className="mt-1 text-xs text-slate-600" data-testid="schedule-route-ends">
                <span className="font-semibold text-slate-800">{ends[0]} &rarr; {ends[1]}</span>{nonStop ? ' · No stops in between' : ''}
              </p>
            )}
          </Field>
          {/* Phase B (§4.13): the same block on every day From..To; a To date equal to From (or empty) is one day. */}
          {/* 2026-11-24 (user): past days cannot be picked (the server refuses them too). */}
          <Field label="From" type="date" value={form.trip_date} min={today} onChange={e => changeAndRetime({ trip_date: e.target.value })} required hint={form.trip_date && form.trip_date < today ? 'The date cannot be in the past.' : bookingWindowWarning(form.trip_date, bookingWindow)} />
          <Field label="To (optional)">
            <input
              type="date"
              aria-label="To"
              value={form.to_date || ''}
              min={form.trip_date && form.trip_date > today ? form.trip_date : today}
              onChange={e => setForm(p => ({ ...p, to_date: e.target.value }))}
              className={fieldClass}
            />
            {rangeDays > 1 && <p className="mt-1 text-xs text-slate-500">{rangeDays} days. You will see each day before anything is saved.</p>}
          </Field>
          <Field label="Bus" required info="Only a bus that is inside its operating hours, free at the first trip's time and has a fare for this service can be chosen. The others are listed with the reason.">
            <select aria-label="Bus" value={form.fleet_id} onChange={e => setForm(p => ({ ...p, fleet_id: e.target.value }))} required disabled={!busCheck.ready || busCheck.loading} className={`${fieldClass} disabled:opacity-60`} data-testid="schedule-bus">
              <option value="">{busCheck.ready ? (busCheck.loading ? 'Checking which buses are free...' : 'Select a bus...') : 'Choose the route and date first'}</option>
              {sortBusesForPicker(busCheck.buses).map(bus => (
                <option key={bus.fleet_id} value={bus.fleet_id} disabled={!bus.available}>{busOptionLabel(bus)}</option>
              ))}
            </select>
            {busCheck.ready && !busCheck.loading && !busCheck.error && busCheck.buses.length > 0 && !busCheck.buses.some((bus) => bus.available) && (
              <p role="alert" className="mt-1 text-xs text-rose-700" data-testid="schedule-no-bus">No bus is free for this route at the first leg&apos;s time. Try another time.</p>
            )}
            {busCheck.error && <p role="alert" className="mt-1 text-xs text-rose-700">{busCheck.error}</p>}
          </Field>
        </div>

        <div className="grid gap-x-6 gap-y-4 lg:grid-cols-2">
          <div className="min-w-0 space-y-4">
            <Field label="Shift" required>
              <select
                value={form.block_type}
                onChange={e => changeAndRetime({
                  block_type: e.target.value,
                  leg_departure_times: defaultLegTimesByBlock[e.target.value] || defaultLegTimesByBlock.morning,
                })}
                className={fieldClass}
              >
                <option value="morning">Morning shift</option>
                <option value="afternoon">Afternoon shift</option>
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-2" data-testid="schedule-legs">
              {legTimes.map((time, index) => (
                <Field
                  key={`leg-time-${index}`}
                  label={`Leg ${index + 1} · ${legDirectionLabel(index)}`}
                  type="time"
                  value={time}
                  onChange={(e) => updateLegTime(index, e.target.value)}
                  required
                  hint={ends ? (index % 2 === 0 ? `${ends[0]} → ${ends[1]}` : `${ends[1]} → ${ends[0]}`) : undefined}
                />
              ))}
            </div>
            <p className="text-xs text-slate-500" data-testid="legs-auto-note">Change a leg and the legs after it fill in by themselves from the route&apos;s travel time and the turnaround, on the half hour. You can still change any time.</p>
            {/* 2026-11-21 (user): legs come in pairs, out and back, so the bus ends where it started. */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const before = legsOf(form)
                  const times = addRoundTrip(before)
                  setForm((prev) => ({ ...prev, leg_departure_times: addRoundTrip(legsOf(prev)) }))
                  void refillAfter(before.length - 1, times)
                }}
                className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-100"
              >
                Add a round trip
              </button>
              <button
                type="button"
                disabled={legTimes.length <= 2}
                onClick={() => setForm((prev) => ({ ...prev, leg_departure_times: removeRoundTrip(Array.isArray(prev.leg_departure_times) ? prev.leg_departure_times : defaultLegTimesByBlock[prev.block_type] || defaultLegTimesByBlock.morning) }))}
                className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-100 disabled:opacity-50"
              >
                Remove the last round trip
              </button>
            </div>
            <LegTimeSuggestion
              routeId={form.route_id}
              date={form.trip_date}
              firstTime={legTimes[0]}
              serviceType={form.service_type || 'regular'}
              onApply={(times) => setForm((prev) => ({ ...prev, leg_departure_times: evenLegs(times) }))}
            />
          </div>
          <div className="min-w-0 space-y-4">
            {/* 2026-11-23 (advisor): the crew may be chosen now or assigned later (schedules are made a month ahead,
                crews by the day). Not available crew are listed but cannot be picked. */}
            <Field label="Driver" info="Choose the crew now, or leave it for later and use Assign crew on the schedule. A trip cannot start boarding until it has both.">
              <select aria-label="Driver" value={form.driver_id} onChange={e => setForm(p => ({ ...p, driver_id: e.target.value }))} disabled={loadingDateDrivers || Boolean(dateDriversError)} className={`${fieldClass} disabled:opacity-60`}>
                <option value="">Assign later</option>
                {sortForPicker(dateDrivers).map(d => (
                  <option key={getStaffCompanyUserId(d)} value={getStaffCompanyUserId(d)} disabled={!isPickable(d)}>
                    {crewOptionLabel(d)}
                  </option>
                ))}
              </select>
            </Field>
            {loadingDateDrivers && <p role="status" className="text-xs text-slate-500">Checking driver availability...</p>}
            {dateDriversError && <p role="alert" className="text-xs text-rose-700">{dateDriversError}</p>}
            <Field label="Chauffeur">
              <select aria-label="Chauffeur" value={form.conductor_id} onChange={e => setForm(p => ({ ...p, conductor_id: e.target.value }))} disabled={loadingDateDrivers || Boolean(dateDriversError)} className={`${fieldClass} disabled:opacity-60`}>
                <option value="">Assign later</option>
                {sortForPicker(dateConductors).map(c => (
                  <option key={getStaffCompanyUserId(c)} value={getStaffCompanyUserId(c)} disabled={!isPickable(c)}>
                    {crewOptionLabel(c)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>

        <div className="space-y-4">
        {msg && <p className="text-sm text-red-600">{msg}</p>}
        {rangeMode && <ScheduleRangePreview preview={rangePreview} saving={saving} onConfirm={confirmRange} />}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={closeScheduleModal} className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">Cancel</button>
          <button type="submit" disabled={saving || loadingDateDrivers || Boolean(dateDriversError)} className="flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}{rangeMode ? (rangePreview ? 'Preview again' : 'Preview days') : 'Schedule'}
          </button>
        </div>
        </div>
      </form>
    </Modal>
  )
}
// 2026-11-27 (user): the Trips view is gone; Schedule > Blocks is where the crew is assigned and each trip is run.
// A trip whose date has passed without ever being closed out (completed or cancelled). Not a status; only a flag.
function isOverdueUnclosed(trip) {
  const tripDateStr = String(trip?.trip_date || '').match(/^(\d{4}-\d{2}-\d{2})/)?.[1]
  if (!tripDateStr) return false
  return tripDateStr < getBusinessToday() && !['completed', 'cancelled'].includes(trip?.status)
}

const LEG_BTN = 'rounded px-2 py-1 text-xs font-semibold disabled:opacity-50'

/** The buttons of one trip of a block (Board, Depart, Complete, Cancel, Details), shown in the block's pop-up. */
function TripLegActions({ trip, tripsState, onCancel }) {
  const { actionInFlight, handleAction, setConfirmComplete, setSelectedTrip } = tripsState
  const busy = actionInFlight === trip.trip_id
  const spinner = <Loader2 className="h-3 w-3 animate-spin" />
  return (
    <div className="flex flex-wrap gap-1" data-testid="trip-leg-actions">
      {['scheduled', 'delayed'].includes(trip.status) && !needsCrew(trip) && <button type="button" onClick={() => handleAction(trip.trip_id, 'boarding')} disabled={busy} className={`${LEG_BTN} bg-blue-100 text-blue-700 hover:bg-blue-200`}>{busy ? spinner : 'Board'}</button>}
      {trip.status === 'boarding' && <button type="button" onClick={() => handleAction(trip.trip_id, 'depart')} disabled={busy} className={`${LEG_BTN} bg-amber-100 text-amber-700 hover:bg-amber-200`}>{busy ? spinner : 'Depart'}</button>}
      {['departed', 'in-progress'].includes(trip.status) && <button type="button" onClick={() => setConfirmComplete(trip)} disabled={busy} className={`${LEG_BTN} bg-emerald-100 text-emerald-700 hover:bg-emerald-200`}>Complete</button>}
      {['scheduled', 'delayed', 'boarding', 'departed', 'in-progress'].includes(trip.status) && <button type="button" onClick={() => onCancel(trip)} className={`${LEG_BTN} bg-red-50 text-red-700 hover:bg-red-100`}>Cancel</button>}
      {isOverdueUnclosed(trip) && <button type="button" onClick={() => setSelectedTrip(trip)} className={`${LEG_BTN} bg-red-100 text-red-700 hover:bg-red-200`}>Update Status</button>}
      <button type="button" onClick={() => setSelectedTrip(trip)} aria-label={`Trip #${trip.trip_id} details`} className={`${LEG_BTN} bg-slate-100 text-slate-600 hover:bg-slate-200`}><Eye className="h-3.5 w-3.5" /></button>
    </div>
  )
}

/** The trip dialogs (cancel, complete, details), rendered once on the Schedule page. */
function TripDialogs({ tripsState, cancelTarget, onCloseCancel, onCancelled }) {
  const {
    selectedTrip, setSelectedTrip,
    gpsHistory, gpsLoading, gpsMessage,
    confirmComplete, setConfirmComplete,
    statusOverrideSaving, statusOverrideMsg,
    handleConfirmedComplete, handleStatusOverride, loadTripGpsHistory,
  } = tripsState
  return (
    <>
      {cancelTarget && (
        <CancelTripModal trip={cancelTarget} service={OperatorService} onClose={onCloseCancel} onDone={onCancelled} />
      )}

      {confirmComplete && (
        <Modal title="Complete Trip?" onClose={() => setConfirmComplete(null)}>
          <div className="space-y-4">
            <p className="text-sm text-slate-600">This will finalize the trip and record all earnings. <strong>This cannot be undone.</strong></p>
            <dl className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-sm">
              <div><dt className="text-xs text-slate-400">Trip ID</dt><dd className="font-semibold text-slate-900">#{confirmComplete.trip_id}</dd></div>
              <div><dt className="text-xs text-slate-400">Route</dt><dd className="font-semibold text-slate-900">{confirmComplete.fleet_route?.route?.route_name || '-'}</dd></div>
              <div><dt className="text-xs text-slate-400">Fleet</dt><dd className="font-semibold text-slate-900">{confirmComplete.fleet_route?.fleet?.plate_number || '-'}</dd></div>
              <div><dt className="text-xs text-slate-400">Date</dt><dd className="font-semibold text-slate-900">{fmtDate(confirmComplete.trip_date)}</dd></div>
            </dl>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmComplete(null)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50">Cancel</button>
              <button type="button" onClick={handleConfirmedComplete} className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">Yes, Complete Trip</button>
            </div>
          </div>
        </Modal>
      )}

      {selectedTrip && (
        <Modal title={`Trip #${selectedTrip.trip_id} Details`} onClose={() => setSelectedTrip(null)}>
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              {[['Date', fmtDate(selectedTrip.trip_date)],['Status', selectedTrip.status],['Route', selectedTrip.fleet_route?.route?.route_name],['Fleet', selectedTrip.fleet_route?.fleet?.plate_number],['Driver', getStaffFullName(selectedTrip.driver) || selectedTrip.driver?.user?.email || 'Unassigned'],['Chauffeur', getStaffFullName(selectedTrip.conductor) || selectedTrip.conductor?.user?.email || 'Unassigned'],['Revenue', fmt(selectedTrip.total_revenue)]].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</dt>
                  <dd className="mt-0.5 font-semibold text-slate-900">{value || '-'}</dd>
                </div>
              ))}
            </dl>

            {isOverdueUnclosed(selectedTrip) && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Overdue — this trip's scheduled date has passed and it was never marked completed or cancelled.
              </div>
            )}

            {(['departed', 'in-progress'].includes(selectedTrip.status) || isOverdueUnclosed(selectedTrip)) && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-sm font-semibold text-amber-900">Update Status</p>
                <p className="mt-1 text-xs text-amber-700">
                  {['departed', 'in-progress'].includes(selectedTrip.status)
                    ? 'Use this if the driver forgot to complete the trip on their end.'
                    : "This trip's scheduled date has passed without departing. Operators can only close out a trip that already departed \u2014 if it never departed, ask an Admin to resolve it."}
                </p>
                <button
                  type="button"
                  onClick={() => handleStatusOverride(selectedTrip.trip_id, 'completed')}
                  disabled={statusOverrideSaving}
                  className="mt-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                >
                  {statusOverrideSaving ? 'Updating...' : 'Complete anyway'}
                </button>
                {statusOverrideMsg && <p className="mt-2 text-xs font-medium text-amber-800">{statusOverrideMsg}</p>}
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">GPS History</p>
                <button
                  type="button"
                  onClick={() => { void loadTripGpsHistory(selectedTrip.trip_id) }}
                  disabled={gpsLoading}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                >
                  {gpsLoading ? 'Loading...' : 'Load GPS Trail'}
                </button>
              </div>

              {gpsMessage && <p className="mb-2 text-xs text-slate-500">{gpsMessage}</p>}

              {gpsHistory.length > 0 && (
                <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50">
                      <tr className="border-b border-slate-200">
                        <th className="px-2 py-1.5 text-left text-slate-500">Time</th>
                        <th className="px-2 py-1.5 text-left text-slate-500">Latitude</th>
                        <th className="px-2 py-1.5 text-left text-slate-500">Longitude</th>
                        <th className="px-2 py-1.5 text-left text-slate-500">Speed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gpsHistory.slice(0, 50).map((point, index) => (
                        <tr key={`gps-${point.history_id ?? index}`} className="border-b border-slate-100">
                          <td className="px-2 py-1.5 text-slate-700">{fmtDate(point.recorded_at)}</td>
                          <td className="px-2 py-1.5 text-slate-700">{point.latitude ?? '-'}</td>
                          <td className="px-2 py-1.5 text-slate-700">{point.longitude ?? '-'}</td>
                          <td className="px-2 py-1.5 text-slate-700">{point.speed_kmh ?? '-'} km/h</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

// Batch 30: the Schedule page. One page for what used to be three sidebar items (Trips, Calendar, Shift Blocks).
// 2026-11-27 (user): the views are Calendar, Blocks (Schedule/ShiftBlocksView.jsx) and Requests; the Trips view was
// removed, and each trip of a block is run from the block's pop-up. The one "+ Schedule" button opens the create form
// from any view. A schedule created from one view refreshes the others.
function ScheduleTab({ trips, drivers, conductors, onRefresh, view, onViewChange, calendarFocus, createOnOpen = false, onCreateHandled = () => {}, openTripId = null, onOpenTripHandled = () => {} }) {
  const [reloadToken, setReloadToken] = useState(0)
  const refreshAll = useCallback(() => {
    onRefresh()
    setReloadToken((token) => token + 1)
  }, [onRefresh])
  const tripsState = useTripsTab({ trips, onRefresh: refreshAll })
  const views = viewsForRole('schedule', OPERATOR_ROLE)
  const [cancelTarget, setCancelTarget] = useState(null)
  const [cancelNotice, setCancelNotice] = useState('')
  // Batch 60 item 4: the dashboard's "Schedule a trip" quick action opens the Schedule Service form here.
  const { setShowModal, setMsg } = tripsState
  useEffect(() => {
    if (!createOnOpen) return
    setShowModal(true)
    setMsg('')
    onCreateHandled()
  }, [createOnOpen, onCreateHandled, setShowModal, setMsg])
  // Batch 46 and 60: a trip chosen in the calendar pop-up, or in a dashboard alert, opens Blocks with the pop-up of
  // the block that holds the trip. This page is always opened fresh from the dashboard, so the trip is the starting value.
  const [focusTripId, setFocusTripId] = useState(() => (openTripId ? Number(openTripId) : null))
  useEffect(() => {
    if (openTripId) onOpenTripHandled()
  }, [openTripId, onOpenTripHandled])
  const openTripFromCalendar = (item) => {
    setFocusTripId(Number(item.trip_id))
    onViewChange('blocks')
  }
  const renderLegActions = (trip) => <TripLegActions trip={trip} tripsState={tripsState} onCancel={(t) => { setCancelNotice(''); setCancelTarget(t) }} />

  return (
    <>
      <SchedulePage
        views={views}
        view={view}
        onViewChange={onViewChange}
        onCreate={() => { tripsState.setShowModal(true); tripsState.setMsg('') }}
      >
        {(active) => (
          <>
            {tripsState.msg && <p className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm text-teal-800">{tripsState.msg}</p>}
            {cancelNotice && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{cancelNotice}</p>}
            {active === 'calendar' && <StaffCalendar key={calendarFocus || 'today'} service={OperatorService} initialDate={calendarFocus} refreshKey={reloadToken} onOpenTrip={openTripFromCalendar} />}
            {active === 'blocks' && <ShiftBlocksView reloadToken={reloadToken} conductors={conductors} drivers={drivers} onChanged={refreshAll} renderLegActions={renderLegActions} focusTripId={focusTripId} onFocusHandled={() => setFocusTripId(null)} />}
            {active === 'requests' && <TripRequestsPanel onDecided={refreshAll} showEmpty />}
            {/* 2026-11-14 (user): the cancelled-trip tickets needing a person moved to Finance > Refunds. */}
          </>
        )}
      </SchedulePage>
      <ScheduleServiceModal state={tripsState} drivers={drivers} conductors={conductors} />
      <TripDialogs
        tripsState={tripsState}
        cancelTarget={cancelTarget}
        onCloseCancel={() => setCancelTarget(null)}
        onCancelled={(text) => { setCancelNotice(text); refreshAll() }}
      />
    </>
  )
}

function ReportsTab({ fleets }) {
  return <OperatorReportsPage fleets={fleets} />
}

export default function OperatorDashboard() {
  // The day the Calendar page opens on when reached from the dashboard widget (null = today).
  const [calendarFocus, setCalendarFocus] = useState(null)
  // Batch 60 item 4: set by the dashboard's "Schedule a trip"; the Schedule page opens its form and clears it.
  const [createOnOpen, setCreateOnOpen] = useState(false)
  const clearCreateOnOpen = useCallback(() => setCreateOnOpen(false), [])
  // Batch 60: an alert opens a bus's Track popup on Fleets, or a trip on Schedule > Blocks (2026-11-27).
  const [trackRequest, setTrackRequest] = useState(null)
  const clearTrackRequest = useCallback(() => setTrackRequest(null), [])
  const [openTripId, setOpenTripId] = useState(null)
  const clearOpenTripId = useCallback(() => setOpenTripId(null), [])
  const {
    activeTab, setActiveTab,
    view, setView,
    loading,
    profile,
    trips,
    drivers,
    conductors,
    fleets,
    routes,
    stops,
    loadFull,
    handleLogout,
  } = useOperatorDashboardData()
  // 2026-11-24 (user): a new crew alert is a red toast that stays until dismissed; Open (on the toast or in the
  // notification panel) shows the alert's pop-up with its actions. The alarm sound is unchanged.
  const [openAlertId, setOpenAlertId] = useState(null)
  const crewAlerts = useOperatorAlerts(undefined, {
    onNewOpen: (opened) => opened.forEach((alert) => {
      showToast({
        key: `crew-alert-${alert.alert_id}`,
        tone: 'danger',
        sticky: true,
        title: `Emergency: ${alert.type_label}`,
        body: `${alertBusText(alert)} · Trip #${alert.trip_id}`,
        actionLabel: 'Open',
        onAction: () => setOpenAlertId(alert.alert_id),
      })
    }),
  })
  const textMessages = useTextMessages(OperatorService, profile) // Batch 67

  if (loading) {
    return (
      <SkeletonPage variant="portal" label="Loading dashboard..." />
    )
  }

  return (
    // 2026-11-06: screens hide changes a dispatcher (not a company admin) may not make; the server refuses them anyway.
    <CompanyAdminContext.Provider value={Boolean(profile?.is_company_admin)}>
    <StaffPortalLayout
      brandLabel="Operator Portal"
      brandIcon={Bus}
      navItems={NAV}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      profile={profile ? { name: profile?.name || profile?.user?.name || profile?.user?.username || profile?.user?.email || 'Operator', company: profile?.company ?? null } : null}
      profileRoleLabel="Operator"
      profileInitialFallback="O"
      onLogout={handleLogout}
      profileAction={<NotificationBell crewAlerts={crewAlerts} onOpenAlert={setOpenAlertId} />}
      mainClassName="bg-slate-50"
    >
        {/* w-0 min-w-full: a wide table inside a page must scroll in its card, not widen the whole portal column. */}
        <div className="w-0 min-w-full">
        {/* Batch 58 / 2026-11-24 (user): a crew alert opens in its pop-up (from its toast or the notification panel). */}
        <CrewAlertModal alertId={openAlertId} alerts={crewAlerts} onClose={() => setOpenAlertId(null)} onTrackBus={(request) => { setTrackRequest(request); setActiveTab('fleets') }} />
        {activeTab === 'dashboard'  && (
          <OperatorDashboardPage
            trips={trips}
            drivers={drivers}
            conductors={conductors}
            fleets={fleets}
            operatorName={profile?.name || profile?.user?.name || ''}
            topSlot={<TripRequestsPanel onDecided={loadFull} />}
            onRefresh={loadFull}
            onOpenCalendar={(date) => { setCalendarFocus(date); setActiveTab('schedule', 'calendar') }}
            onOpenSchedule={() => setActiveTab('schedule')}
            onCreateSchedule={() => { setCreateOnOpen(true); setActiveTab('schedule') }}
            onOpenApprovals={() => setActiveTab('schedule', 'requests')}
            onOpenStaffs={() => setActiveTab('staffs')}
            onOpenFleets={() => setActiveTab('fleets')}
            onTrackTrip={(tripId) => { setTrackRequest({ tripId }); setActiveTab('fleets') }}
            onOpenTrip={(tripId) => { setOpenTripId(tripId); setActiveTab('schedule', 'blocks') }}
          />
        )}
        {activeTab === 'schedule'   && (
          <ScheduleTab
            trips={trips}
            drivers={drivers}
            conductors={conductors}
            onRefresh={loadFull}
            view={view}
            onViewChange={setView}
            calendarFocus={calendarFocus}
            createOnOpen={createOnOpen}
            onCreateHandled={clearCreateOnOpen}
            openTripId={openTripId}
            onOpenTripHandled={clearOpenTripId}
          />
        )}
        {activeTab === 'staffs'     && (
          <div className="space-y-6">
            <OpPageHeader title="Staff" subtitle="Your Drivers and Chauffeurs, and when their shifts started and ended" />
            {/* Batch 61 (advisor): the directory and the crew time in/out are two tabs, not one long page. */}
            <ViewTabs label="Staff views" tabs={viewsForRole('staffs', OPERATOR_ROLE)} value={view || 'directory'} onChange={setView} />
            {/* Batch 46: the directory pages and counts on the server; a change also refreshes the scheduling pickers. */}
            {(view || 'directory') === 'directory' && <StaffDirectory fleetCount={fleets.length} onChanged={loadFull} />}
            {view === 'shifts' && <CrewShiftTimes staff={[...drivers, ...conductors]} />}
          </div>
        )}
        {activeTab === 'fleets'     && <FleetsPage fleets={fleets} routes={routes} trips={trips} onRefresh={loadFull} companyName={profile?.company?.company_name ?? null} trackRequest={trackRequest} onTrackHandled={clearTrackRequest} view={view || 'fleets'} onViewChange={setView} />}
        {activeTab === 'routes'     && <RoutesPage routes={routes} stops={stops} trips={trips} fleets={fleets} onRefresh={loadFull} onOpenSchedule={() => setActiveTab('schedule')} onOpenFleets={() => setActiveTab('fleets')} view={view || 'routes'} onViewChange={setView} />}
        {activeTab === 'finance'    && <FinancePage views={viewsForRole('finance', OPERATOR_ROLE)} view={view} onViewChange={setView} />}
        {activeTab === 'reports'    && <ReportsTab fleets={fleets} />}
        {activeTab === 'account'    && (
          <div className="space-y-6">
            <OpPageHeader title="Account" subtitle="Your profile, sign-in security and password" />
            <ProfilePage role="operator" profile={profile} loading={loading} textMessages={textMessages} onSignOut={handleLogout} />
          </div>
        )}
        </div>
    </StaffPortalLayout>
    </CompanyAdminContext.Provider>
  )
}




