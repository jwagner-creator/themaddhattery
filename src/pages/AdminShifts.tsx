import React, { useEffect, useState, useCallback } from 'react';
import AdminNav from '@/components/AdminNav';
import { supabase } from '@/lib/supabase';

const ADMIN_PASSWORD = 'hatbar26';
const AUTH_KEY = 'maddhattery_admin_auth';

// ─── Types ─────────────────────────────────────────────────────────────────
interface RosterMember {
  id: string;
  name: string;
  role: string | null;
  default_rate: number;
  location: string | null;
  email: string | null;
  phone: string | null;
}

interface ShiftStaff {
  name: string;
  role: string;
  rate: number;
  hours: number;
  confirmed: boolean;
}

interface Event {
  id: string;           // booking id
  checklist_id: string | null; // event_checklist.id — used for updates
  client_name: string;          // resolved from booking.name / booking.company
  event_date: string | null;    // YYYY-MM-DD start date
  event_end_date: string | null; // YYYY-MM-DD end date (multi-day); stored in checklist
  event_start_time: string | null;
  event_location: string | null;
  guests: number | null;
  hours: number | null;
  status: string;
  staff: ShiftStaff[];
}

// ─── Helpers ────────────────────────────────────────────────────────────────
const fmtMoney = (n: number) => `$${Math.round(n)}`;

function monthDays(year: number, month: number) {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const startDow = first.getDay();
  const days: (Date | null)[] = Array(startDow).fill(null);
  for (let d = 1; d <= last.getDate(); d++) days.push(new Date(year, month, d));
  while (days.length % 7 !== 0) days.push(null);
  return days;
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

const STATUS_DOT: Record<string, string> = {
  booked: 'bg-blue-400', ready: 'bg-green-400', completed: 'bg-gray-400',
  review: 'bg-yellow-400', proposal_sent: 'bg-orange-400',
  consultation_scheduled: 'bg-sky-400', follow_up_sent: 'bg-pink-400',
};

const STATUS_LABEL: Record<string, string> = {
  review: 'Review', consultation_scheduled: 'Consultation',
  proposal_sent: 'Proposal sent', follow_up_sent: 'Follow-up sent',
  booked: 'Booked', ready: 'Ready', completed: 'Completed', cancelled: 'Cancelled',
};

function fmtTime(t: string | null) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')}${h >= 12 ? 'pm' : 'am'}`;
}

function toISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function dateRange(start: string, end: string | null): string[] {
  const dates: string[] = [];
  const s = new Date(start + 'T00:00:00');
  const e = end ? new Date(end + 'T00:00:00') : s;
  const cur = new Date(s);
  while (cur <= e) {
    dates.push(toISO(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

// ─── Component ──────────────────────────────────────────────────────────────
const AdminShifts: React.FC = () => {
  const [authed, setAuthed] = useState(() => sessionStorage.getItem(AUTH_KEY) === 'true');
  const [pwInput, setPwInput] = useState('');
  const [pwError, setPwError] = useState('');

  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');

  const [events, setEvents] = useState<Event[]>([]);
  const [roster, setRoster] = useState<RosterMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [saving, setSaving] = useState(false);
  const [showRosterPicker, setShowRosterPicker] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // For scheduling an unscheduled event
  const [schedulingId, setSchedulingId] = useState<string | null>(null);
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleEndDate, setScheduleEndDate] = useState('');
  const [scheduleSaving, setScheduleSaving] = useState(false);

  const flash = (type: 'ok' | 'err', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  // ─── Load data ─────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    setLoading(true);
    const [bookingsRes, checklistRes, rosterRes] = await Promise.all([
      supabase.from('bookings').select('*').not('status', 'eq', 'cancelled').order('event_date'),
      supabase.from('event_checklist').select('id, booking_id, staff, shift_end_date, on_calendar'),
      supabase.from('staff').select('*').eq('active', true).order('name'),
    ]);

    const bookings: any[] = bookingsRes.data || [];
    const checklists: any[] = checklistRes.data || [];
    const rosterData: any[] = rosterRes.data || [];

    const checklistMap: Record<string, { id: string; staff: ShiftStaff[]; shift_end_date?: string | null; on_calendar?: boolean }> = {};
    checklists.forEach(c => {
      checklistMap[c.booking_id] = {
        id: c.id,
        staff: Array.isArray(c.staff) ? c.staff : [],
        shift_end_date: c.shift_end_date || null,
        on_calendar: c.on_calendar === true,
      };
    });

    // Only include events marked for the shift calendar
    const evts: Event[] = bookings.filter(b => checklistMap[b.id]?.on_calendar === true).map(b => ({
      id: b.id,
      checklist_id: checklistMap[b.id]?.id || null,
      // name field is the contact name in bookings; fall back to company
      client_name: b.name || b.company || b.client_name || 'No name set',
      event_date: b.event_date || null,
      event_end_date: checklistMap[b.id]?.shift_end_date || null,
      event_start_time: b.event_start_time || null,
      event_location: b.event_location || b.location || null,
      guests: b.guests || null,
      hours: b.hours || null,
      status: b.status || 'review',
      staff: checklistMap[b.id]?.staff || [],
    }));

    setEvents(evts);
    setRoster(rosterData as RosterMember[]);
    setLoading(false);
  }, []);

  useEffect(() => { if (authed) loadData(); }, [authed, loadData]);

  // ─── Save staff + multi-day end date ───────────────────────────────────
  const saveStaff = async (evt: Event) => {
    setSaving(true);
    let error: any = null;
    if (evt.checklist_id) {
      // Preferred: update by checklist UUID (same as Event Manager)
      ({ error } = await supabase
        .from('event_checklist')
        .update({ staff: evt.staff, shift_end_date: evt.event_end_date || null })
        .eq('id', evt.checklist_id));
    } else {
      ({ error } = await supabase
        .from('event_checklist')
        .update({ staff: evt.staff, shift_end_date: evt.event_end_date || null })
        .eq('booking_id', evt.id));
    }
    setSaving(false);
    if (error) {
      console.error('saveStaff error:', JSON.stringify(error));
      flash('err', `Could not save: ${error.message || error.code || 'unknown error'}`);
      return;
    }
    setEvents(prev => prev.map(e => e.id === evt.id ? evt : e));
    setSelectedEvent(evt);
    flash('ok', 'Saved!');
  };

  // ─── Schedule an unscheduled event ─────────────────────────────────────
  const scheduleEvent = async (evtId: string) => {
    if (!scheduleDate) { flash('err', 'Pick a start date.'); return; }
    setScheduleSaving(true);
    const { error } = await supabase.from('bookings').update({ event_date: scheduleDate }).eq('id', evtId);
    if (!error && scheduleEndDate) {
      await supabase.from('event_checklist')
        .update({ shift_end_date: scheduleEndDate })
        .eq('booking_id', evtId);
    }
    setScheduleSaving(false);
    if (error) { flash('err', 'Could not save date.'); return; }
    setEvents(prev => prev.map(e => e.id === evtId
      ? { ...e, event_date: scheduleDate, event_end_date: scheduleEndDate || null }
      : e
    ));
    setSchedulingId(null);
    setScheduleDate('');
    setScheduleEndDate('');
    flash('ok', 'Event added to calendar!');
  };

  // ─── Calendar helpers ───────────────────────────────────────────────────
  const eventsOnDate = (d: Date) => {
    const iso = toISO(d);
    return events.filter(e => {
      if (!e.event_date) return false;
      const range = dateRange(e.event_date, e.event_end_date);
      return range.includes(iso);
    });
  };

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  };

  const scheduledEvents = events.filter(e => e.event_date);
  const unscheduledEvents = events.filter(e => !e.event_date);

  const listEvents = scheduledEvents.filter(e => {
    const d = new Date(e.event_date! + 'T00:00:00');
    return d.getFullYear() === viewYear && d.getMonth() === viewMonth;
  });

  const setStaff = (staff: ShiftStaff[]) => {
    if (!selectedEvent) return;
    setSelectedEvent({ ...selectedEvent, staff });
  };

  // ─── Auth gate ──────────────────────────────────────────────────────────
  if (!authed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6efe4] p-4">
        <form onSubmit={e => {
          e.preventDefault();
          if (pwInput === ADMIN_PASSWORD) { sessionStorage.setItem(AUTH_KEY, 'true'); setAuthed(true); }
          else setPwError('Incorrect password.');
        }} className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-[#e0d4c0] p-8">
          <p className="text-xs uppercase tracking-[0.25em] text-[#b8915a] mb-2">the maddhattery</p>
          <h1 className="font-serif text-2xl text-[#2a2018] mb-6">Admin Login</h1>
          <input type="password" autoFocus value={pwInput} onChange={e => setPwInput(e.target.value)}
            placeholder="Enter admin password"
            className="w-full rounded-lg border border-[#d8cbb4] px-4 py-3 outline-none focus:border-[#c9a36a] mb-3" />
          {pwError && <p className="text-sm text-red-600 mb-3">{pwError}</p>}
          <button type="submit" className="w-full rounded-full bg-[#2a2018] hover:bg-[#3a2e22] text-[#f3ead9] font-semibold py-3">Sign in</button>
        </form>
      </div>
    );
  }

  const days = monthDays(viewYear, viewMonth);

  return (
    <div className="min-h-screen bg-[#f6efe4]">
      <AdminNav title="Shift Scheduling" onSignOut={() => { sessionStorage.removeItem(AUTH_KEY); setAuthed(false); }} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {message && (
          <div className={`mb-5 rounded-xl px-4 py-3 text-sm ${message.type === 'ok' ? 'bg-green-50 text-green-800 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
            {message.text}
          </div>
        )}

        {/* ── UNSCHEDULED EVENTS BANNER ── */}
        {unscheduledEvents.length > 0 && (
          <div className="mb-6 bg-white rounded-2xl border border-[#e0d4c0] overflow-hidden">
            <div className="bg-[#f3ead9] px-5 py-3 flex items-center justify-between">
              <p className="font-semibold text-[#2a2018] text-sm">
                📋 {unscheduledEvents.length} event{unscheduledEvents.length !== 1 ? 's' : ''} need a date
              </p>
              <p className="text-xs text-[#7a6e5c]">Pick a date to show on calendar</p>
            </div>
            <div className="divide-y divide-[#f0e8d8]">
              {unscheduledEvents.map(evt => (
                <div key={evt.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${STATUS_DOT[evt.status] ?? 'bg-gray-300'}`} />
                        <p className="font-semibold text-[#2a2018]">{evt.client_name}</p>
                        <span className="text-xs bg-[#f3ead9] text-[#5b5043] rounded-full px-2 py-0.5">
                          {STATUS_LABEL[evt.status] ?? evt.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-3 text-xs text-[#7a6e5c]">
                        {evt.event_location && <span>📍 {evt.event_location}</span>}
                        {evt.guests && <span>👥 {evt.guests} guests</span>}
                        {evt.hours && <span>⏱ {evt.hours} hrs</span>}
                      </div>
                    </div>

                    {schedulingId === evt.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <div>
                          <label className="block text-xs text-[#7a6e5c] mb-1">Start date *</label>
                          <input type="date" value={scheduleDate} onChange={e => setScheduleDate(e.target.value)}
                            className="rounded-lg border border-[#d8cbb4] px-3 py-1.5 text-sm outline-none focus:border-[#c9a36a]" />
                        </div>
                        <div>
                          <label className="block text-xs text-[#7a6e5c] mb-1">End date (if multi-day)</label>
                          <input type="date" value={scheduleEndDate} min={scheduleDate}
                            onChange={e => setScheduleEndDate(e.target.value)}
                            className="rounded-lg border border-[#d8cbb4] px-3 py-1.5 text-sm outline-none focus:border-[#c9a36a]" />
                        </div>
                        <div className="flex gap-2 mt-4">
                          <button onClick={() => scheduleEvent(evt.id)} disabled={scheduleSaving}
                            className="rounded-full bg-[#c9a36a] text-[#2a2018] font-semibold text-sm px-4 py-2 hover:bg-[#b8915a] disabled:opacity-50">
                            {scheduleSaving ? 'Saving…' : 'Add to calendar'}
                          </button>
                          <button onClick={() => { setSchedulingId(null); setScheduleDate(''); setScheduleEndDate(''); }}
                            className="rounded-full border border-[#d8cbb4] text-[#5b5043] text-sm px-4 py-2 hover:bg-[#f6efe4]">
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-2 items-start">
                        <button onClick={() => { setSchedulingId(evt.id); setScheduleDate(''); setScheduleEndDate(''); }}
                          className="rounded-full bg-[#2a2018] hover:bg-[#3a2e22] text-[#f3ead9] text-sm px-4 py-2 font-medium">
                          + Add to calendar
                        </button>
                        <button onClick={() => setSelectedEvent({ ...evt })}
                          className="rounded-full border border-[#d8cbb4] text-[#5b5043] text-sm px-4 py-2 hover:bg-[#f6efe4]">
                          Assign staff
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── VIEW CONTROLS ── */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <div className="flex items-center gap-2 bg-white rounded-full border border-[#e0d4c0] px-1 py-1">
            <button onClick={prevMonth} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#f6efe4] text-[#5b5043]">‹</button>
            <span className="font-semibold text-[#2a2018] text-sm min-w-[140px] text-center">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>
            <button onClick={nextMonth} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-[#f6efe4] text-[#5b5043]">›</button>
          </div>
          <button onClick={() => { setViewYear(today.getFullYear()); setViewMonth(today.getMonth()); }}
            className="rounded-full border border-[#d8cbb4] text-[#5b5043] text-sm px-4 py-2 hover:bg-[#f3ead9]">
            Today
          </button>
          <div className="ml-auto flex rounded-full border border-[#d8cbb4] overflow-hidden">
            {(['calendar', 'list'] as const).map(mode => (
              <button key={mode} onClick={() => setViewMode(mode)}
                className={`px-4 py-2 text-sm ${viewMode === mode ? 'bg-[#2a2018] text-[#f3ead9]' : 'text-[#5b5043] hover:bg-[#f3ead9]'}`}>
                {mode === 'calendar' ? '📅 Calendar' : '☰ List'}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="text-[#5b5043]">Loading…</p>
        ) : viewMode === 'calendar' ? (

          /* ── CALENDAR VIEW ── */
          <div className="bg-white rounded-2xl border border-[#e0d4c0] overflow-hidden">
            <div className="grid grid-cols-7 bg-[#2a2018]">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                <div key={d} className="text-center text-xs font-semibold text-[#c9a36a] py-2">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 divide-x divide-y divide-[#e0d4c0]">
              {days.map((day, i) => {
                if (!day) return <div key={i} className="bg-[#f9f5ef] min-h-[90px]" />;
                const isToday = day.toDateString() === today.toDateString();
                const dayEvents = eventsOnDate(day);
                const dayISO = toISO(day);
                return (
                  <div key={i} className={`min-h-[90px] p-1.5 ${isToday ? 'bg-[#fdf6e8]' : ''}`}>
                    <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs mb-1 ${isToday ? 'bg-[#c9a36a] text-[#2a2018] font-bold' : 'text-[#9a8d78]'}`}>
                      {day.getDate()}
                    </span>
                    <div className="space-y-0.5">
                      {dayEvents.map(evt => {
                        // Show "day N of M" for multi-day events
                        const range = evt.event_end_date ? dateRange(evt.event_date!, evt.event_end_date) : null;
                        const dayNum = range ? range.indexOf(dayISO) + 1 : null;
                        const isFirst = !range || dayNum === 1;
                        return (
                          <button key={evt.id}
                            onClick={() => setSelectedEvent({ ...evt })}
                            className={`w-full text-left rounded-lg px-1.5 py-1 hover:opacity-90 transition-opacity ${isFirst ? '' : 'opacity-80'}`}
                            style={{ background: '#2a2018' }}>
                            <div className="flex items-center gap-1">
                              <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${STATUS_DOT[evt.status] ?? 'bg-gray-300'}`} />
                              <span className="text-[10px] text-[#f3ead9] font-medium truncate">{evt.client_name}</span>
                            </div>
                            {isFirst && evt.event_start_time && (
                              <div className="text-[9px] text-[#c9a36a] ml-2.5">{fmtTime(evt.event_start_time)}</div>
                            )}
                            {range && <div className="text-[9px] text-[#9a8d78] ml-2.5">Day {dayNum}/{range.length}</div>}
                            {evt.staff.length > 0 && (
                              <div className="text-[9px] text-[#9a8d78] ml-2.5">
                                {evt.staff.filter(s => s.confirmed).length}/{evt.staff.length} staff
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        ) : (

          /* ── LIST VIEW ── */
          <div className="space-y-3">
            {listEvents.length === 0 ? (
              <div className="bg-white rounded-xl border border-[#e0d4c0] p-10 text-center text-[#7a6e5c]">
                No events scheduled in {MONTH_NAMES[viewMonth]} {viewYear}.
              </div>
            ) : listEvents.map(evt => {
              const confirmed = evt.staff.filter(s => s.confirmed).length;
              const range = evt.event_end_date ? dateRange(evt.event_date!, evt.event_end_date) : null;
              return (
                <div key={evt.id}
                  className="bg-white rounded-xl border border-[#e0d4c0] p-5 cursor-pointer hover:border-[#c9a36a] transition-colors"
                  onClick={() => setSelectedEvent({ ...evt })}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${STATUS_DOT[evt.status] ?? 'bg-gray-300'}`} />
                        <p className="font-semibold text-[#2a2018]">{evt.client_name}</p>
                        <span className="text-xs bg-[#f3ead9] text-[#5b5043] rounded-full px-2 py-0.5">{STATUS_LABEL[evt.status] ?? evt.status}</span>
                      </div>
                      <div className="flex flex-wrap gap-3 text-sm text-[#7a6e5c]">
                        {evt.event_date && (
                          <span>📅 {new Date(evt.event_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                            {range ? ` – ${new Date(evt.event_end_date! + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} (${range.length} days)` : ''}
                            {evt.event_start_time ? ` · ${fmtTime(evt.event_start_time)}` : ''}
                          </span>
                        )}
                        {evt.event_location && <span>📍 {evt.event_location}</span>}
                        {evt.guests && <span>👥 {evt.guests}</span>}
                        {evt.hours && <span>⏱ {evt.hours} hrs</span>}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      {evt.staff.length > 0 ? (
                        <><p className="text-sm font-semibold text-[#2a2018]">{evt.staff.length} staff</p>
                          <p className="text-xs text-[#7a6e5c]">{confirmed} confirmed</p></>
                      ) : (
                        <p className="text-sm text-[#c9a36a] font-medium">Assign staff →</p>
                      )}
                    </div>
                  </div>
                  {evt.staff.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {evt.staff.map((s, i) => (
                        <span key={i} className={`text-xs rounded-full px-3 py-1 ${s.confirmed ? 'bg-green-100 text-green-800' : 'bg-[#f6efe4] text-[#5b5043]'}`}>
                          {s.name}{s.confirmed ? ' ✓' : ''}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* ── SIDE PANEL ── */}
      {selectedEvent && (
        <div className="fixed inset-0 z-40 flex">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSelectedEvent(null)} />
          <div className="relative ml-auto w-full max-w-lg bg-white shadow-2xl flex flex-col h-full overflow-y-auto">
            {/* Header */}
            <div className="bg-[#2a2018] text-[#f3ead9] px-6 py-5 flex-shrink-0">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-[#c9a36a] uppercase tracking-wider mb-0.5">Staff assignment</p>
                  <h2 className="font-serif text-xl">{selectedEvent.client_name}</h2>
                  <div className="mt-1 text-sm text-[#c9a36a] flex flex-wrap gap-3">
                    {selectedEvent.event_date && (
                      <span>
                        {new Date(selectedEvent.event_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                        {selectedEvent.event_end_date && (
                          ` – ${new Date(selectedEvent.event_end_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`
                        )}
                        {selectedEvent.event_start_time ? ` · ${fmtTime(selectedEvent.event_start_time)}` : ''}
                      </span>
                    )}
                    {selectedEvent.hours && <span>{selectedEvent.hours} hrs</span>}
                    {selectedEvent.guests && <span>{selectedEvent.guests} guests</span>}
                  </div>
                  {selectedEvent.event_location && (
                    <p className="text-sm text-[#9a8d78] mt-0.5">📍 {selectedEvent.event_location}</p>
                  )}
                </div>
                <button onClick={() => setSelectedEvent(null)} className="text-[#9a8d78] hover:text-[#f3ead9] text-2xl leading-none mt-1">×</button>
              </div>
            </div>

            {/* Multi-day date fields */}
            <div className="px-6 pt-5 pb-2 border-b border-[#f0e8d8] space-y-3">
              <p className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold">Event dates</p>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="block text-xs text-[#7a6e5c] mb-1">Start date</label>
                  <input type="date" value={selectedEvent.event_date || ''}
                    onChange={async e => {
                      const val = e.target.value;
                      setSelectedEvent(s => s ? { ...s, event_date: val } : s);
                      await supabase.from('bookings').update({ event_date: val }).eq('id', selectedEvent.id);
                    }}
                    className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                </div>
                <div className="flex-1">
                  <label className="block text-xs text-[#7a6e5c] mb-1">End date <span className="text-[#c9a36a]">(multi-day)</span></label>
                  <input type="date" value={selectedEvent.event_end_date || ''}
                    min={selectedEvent.event_date || undefined}
                    onChange={e => setSelectedEvent(s => s ? { ...s, event_end_date: e.target.value || null } : s)}
                    className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                </div>
              </div>
            </div>

            {/* Staff body */}
            <div className="flex-1 p-6 space-y-4">
              <div className="flex gap-2">
                <button onClick={() => setShowRosterPicker(true)}
                  className="flex-1 rounded-full bg-[#c9a36a] hover:bg-[#b8915a] text-[#2a2018] font-semibold text-sm py-2.5">
                  + From roster
                </button>
                <button onClick={() => setStaff([...selectedEvent.staff, { name: '', role: '', rate: 0, hours: selectedEvent.hours || 3, confirmed: false }])}
                  className="flex-1 rounded-full border border-[#d8cbb4] text-[#5b5043] text-sm py-2.5 hover:bg-[#f6efe4]">
                  + Add manually
                </button>
              </div>

              {selectedEvent.staff.length === 0 ? (
                <div className="bg-[#f6efe4] rounded-xl p-8 text-center text-[#7a6e5c] text-sm">
                  No staff assigned yet.<br />
                  <span className="text-[#c9a36a] font-medium">Click "+ From roster" to get started.</span>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-[1fr_80px_60px_80px_28px_28px] gap-2 text-xs text-[#9a8d78] font-semibold px-1">
                    <span>Name / Role</span><span className="text-right">$/hr</span><span className="text-center">Hrs</span><span className="text-right">Total</span><span className="text-center">✓</span><span />
                  </div>
                  {selectedEvent.staff.map((m, i) => (
                    <div key={i} className={`rounded-xl border p-3 ${m.confirmed ? 'bg-green-50 border-green-200' : 'bg-white border-[#e0d4c0]'}`}>
                      <div className="grid grid-cols-[1fr_80px_60px_80px_28px_28px] gap-2 items-center">
                        <div>
                          <input value={m.name}
                            onChange={e => { const s = [...selectedEvent.staff]; s[i] = { ...s[i], name: e.target.value }; setStaff(s); }}
                            placeholder="Name"
                            className="w-full text-sm font-medium text-[#2a2018] bg-transparent outline-none border-b border-transparent focus:border-[#c9a36a]" />
                          <input value={m.role}
                            onChange={e => { const s = [...selectedEvent.staff]; s[i] = { ...s[i], role: e.target.value }; setStaff(s); }}
                            placeholder="Role"
                            className="w-full text-xs text-[#7a6e5c] bg-transparent outline-none border-b border-transparent focus:border-[#c9a36a] mt-0.5" />
                        </div>
                        <div className="relative">
                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[#9a8d78] text-xs">$</span>
                          <input type="number" step="1" value={m.rate || ''}
                            onChange={e => { const s = [...selectedEvent.staff]; s[i] = { ...s[i], rate: parseFloat(e.target.value) || 0 }; setStaff(s); }}
                            placeholder="0"
                            className="w-full rounded-lg border border-[#d8cbb4] pl-5 pr-1 py-1.5 text-xs text-right outline-none focus:border-[#c9a36a]" />
                        </div>
                        <input type="number" min={1} max={48} value={m.hours || selectedEvent.hours || 3}
                          onChange={e => { const s = [...selectedEvent.staff]; s[i] = { ...s[i], hours: parseInt(e.target.value) || 3 }; setStaff(s); }}
                          className="rounded-lg border border-[#d8cbb4] px-1 py-1.5 text-xs text-center outline-none focus:border-[#c9a36a]" />
                        <div className="text-xs font-semibold text-[#2a2018] text-right">
                          {fmtMoney(m.rate * (m.hours || selectedEvent.hours || 3))}
                        </div>
                        <label className="flex justify-center">
                          <input type="checkbox" checked={m.confirmed}
                            onChange={e => { const s = [...selectedEvent.staff]; s[i] = { ...s[i], confirmed: e.target.checked }; setStaff(s); }}
                            className="w-4 h-4 cursor-pointer" />
                        </label>
                        <button onClick={() => setStaff(selectedEvent.staff.filter((_, idx) => idx !== i))}
                          className="text-red-400 hover:text-red-600 text-lg leading-none">×</button>
                      </div>
                    </div>
                  ))}
                  <div className="flex justify-between items-center pt-2 border-t border-[#e0d4c0] px-1">
                    <span className="text-xs text-[#9a8d78]">
                      {selectedEvent.staff.filter(s => s.confirmed).length}/{selectedEvent.staff.length} confirmed
                    </span>
                    <span className="text-sm font-bold text-[#2a2018]">
                      Total: {fmtMoney(selectedEvent.staff.reduce((sum, s) => sum + s.rate * (s.hours || selectedEvent.hours || 3), 0))}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex-shrink-0 px-6 py-4 border-t border-[#e0d4c0] flex gap-3">
              <button onClick={() => saveStaff(selectedEvent)} disabled={saving}
                className="flex-1 rounded-full bg-[#2a2018] hover:bg-[#3a2e22] text-[#f3ead9] font-semibold py-3 text-sm disabled:opacity-50">
                {saving ? 'Saving…' : 'Save'}
              </button>
              <button onClick={() => setSelectedEvent(null)}
                className="rounded-full border border-[#d8cbb4] text-[#5b5043] px-6 py-3 text-sm hover:bg-[#f6efe4]">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── ROSTER PICKER ── */}
      {showRosterPicker && selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setShowRosterPicker(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-[#e0d4c0] px-6 py-4 rounded-t-2xl">
              <h3 className="font-serif text-xl text-[#2a2018]">Select from roster</h3>
            </div>
            <div className="p-4 space-y-2">
              {roster.filter(r => !selectedEvent.staff.some(s => s.name === r.name)).length === 0 ? (
                <p className="text-sm text-[#7a6e5c] p-4">All roster members are already assigned.</p>
              ) : roster.filter(r => !selectedEvent.staff.some(s => s.name === r.name)).map(r => (
                <div key={r.id} className="flex items-center justify-between p-3 rounded-xl border border-[#e0d4c0] hover:bg-[#f6efe4]">
                  <div>
                    <p className="font-medium text-[#2a2018]">{r.name}</p>
                    <p className="text-xs text-[#7a6e5c]">
                      {r.role && `${r.role} · `}{r.location && `${r.location} · `}
                      {r.default_rate > 0 ? `$${r.default_rate}/hr` : 'Rate TBD'}
                    </p>
                  </div>
                  <button onClick={() => {
                    setStaff([...selectedEvent.staff, { name: r.name, role: r.role || '', rate: r.default_rate, hours: selectedEvent.hours || 3, confirmed: false }]);
                    setShowRosterPicker(false);
                  }} className="rounded-full bg-[#c9a36a] text-[#2a2018] text-sm px-4 py-1.5 font-medium hover:bg-[#b8915a] ml-3 flex-shrink-0">
                    Add
                  </button>
                </div>
              ))}
            </div>
            <div className="sticky bottom-0 bg-white border-t border-[#e0d4c0] px-6 py-3 rounded-b-2xl">
              <button onClick={() => setShowRosterPicker(false)}
                className="w-full rounded-full border border-[#d8cbb4] text-[#5b5043] py-2.5 text-sm hover:bg-[#f6efe4]">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminShifts;
