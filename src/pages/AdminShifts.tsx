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
  id: string;
  client_name: string;
  event_date: string | null;
  event_time: string | null;
  location: string | null;
  guests: number | null;
  hours: number | null;
  status: string;
  staff: ShiftStaff[];
  checklist_id: string | null;
}

// ─── Helpers ────────────────────────────────────────────────────────────────
const fmt = (n: number) => `$${n.toFixed(0)}`;

function monthDays(year: number, month: number) {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const startDow = first.getDay(); // 0=Sun
  const days: (Date | null)[] = Array(startDow).fill(null);
  for (let d = 1; d <= last.getDate(); d++) days.push(new Date(year, month, d));
  while (days.length % 7 !== 0) days.push(null);
  return days;
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];

function statusDot(status: string) {
  const map: Record<string, string> = {
    booked: 'bg-blue-400',
    ready: 'bg-green-400',
    completed: 'bg-gray-400',
    review: 'bg-yellow-400',
    proposal_sent: 'bg-orange-400',
  };
  return map[status] ?? 'bg-gray-300';
}

function statusLabel(status: string) {
  const map: Record<string, string> = {
    review: 'Review',
    consultation_scheduled: 'Consultation',
    proposal_sent: 'Proposal sent',
    follow_up_sent: 'Follow-up sent',
    booked: 'Booked',
    ready: 'Ready',
    completed: 'Completed',
    cancelled: 'Cancelled',
  };
  return map[status] ?? status;
}

function fmtTime(t: string | null) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'pm' : 'am';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')}${ampm}`;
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

  const flash = (type: 'ok' | 'err', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  // ─── Load data ─────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    setLoading(true);

    const [bookingsRes, checklistRes, rosterRes] = await Promise.all([
      supabase.from('bookings').select('*').not('status', 'eq', 'cancelled').order('event_date'),
      supabase.from('event_checklist').select('booking_id, staff'),
      supabase.from('staff').select('*').eq('active', true).order('name'),
    ]);

    const bookings = bookingsRes.data || [];
    const checklists = checklistRes.data || [];
    const rosterData = rosterRes.data || [];

    // Build a map of booking_id → checklist
    const checklistMap: Record<string, { id?: string; staff: ShiftStaff[] }> = {};
    checklists.forEach((c: any) => {
      checklistMap[c.booking_id] = {
        staff: Array.isArray(c.staff) ? c.staff : [],
      };
    });

    const evts: Event[] = bookings.map((b: any) => ({
      id: b.id,
      client_name: b.client_name || 'Unknown client',
      event_date: b.event_date || null,
      event_time: b.event_time || null,
      location: b.location || null,
      guests: b.guests || null,
      hours: b.hours || null,
      status: b.status || 'review',
      staff: checklistMap[b.id]?.staff || [],
      checklist_id: null,
    }));

    setEvents(evts);
    setRoster(rosterData as RosterMember[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (authed) loadData();
  }, [authed, loadData]);

  // ─── Save staff to checklist ────────────────────────────────────────────
  const saveStaff = async (evt: Event) => {
    setSaving(true);
    // Upsert event_checklist row
    const { error } = await supabase
      .from('event_checklist')
      .upsert({ booking_id: evt.id, staff: evt.staff }, { onConflict: 'booking_id' });
    setSaving(false);

    if (error) { flash('err', 'Could not save staff assignments.'); return; }

    // Update local state
    setEvents(prev => prev.map(e => e.id === evt.id ? evt : e));
    setSelectedEvent(evt);
    flash('ok', 'Staff saved!');
  };

  // ─── Derived: events on a given date ───────────────────────────────────
  const eventsOnDate = (d: Date) => {
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return events.filter(e => e.event_date === iso);
  };

  // ─── Month navigation ───────────────────────────────────────────────────
  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  };

  // ─── Filter events for list view (whole month) ──────────────────────────
  const listEvents = events.filter(e => {
    if (!e.event_date) return false;
    const d = new Date(e.event_date + 'T00:00:00');
    return d.getFullYear() === viewYear && d.getMonth() === viewMonth;
  });

  // ─── Modify selected event's staff ─────────────────────────────────────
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
          <button type="submit" className="w-full rounded-full bg-[#2a2018] hover:bg-[#3a2e22] text-[#f3ead9] font-semibold py-3">
            Sign in
          </button>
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

        {/* Header row */}
        <div className="flex flex-wrap items-center gap-3 mb-6">
          {/* Month nav */}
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
                className={`px-4 py-2 text-sm capitalize ${viewMode === mode ? 'bg-[#2a2018] text-[#f3ead9]' : 'text-[#5b5043] hover:bg-[#f3ead9]'}`}>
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
            {/* Day-of-week headers */}
            <div className="grid grid-cols-7 bg-[#2a2018]">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                <div key={d} className="text-center text-xs font-semibold text-[#c9a36a] py-2">{d}</div>
              ))}
            </div>

            {/* Calendar grid */}
            <div className="grid grid-cols-7 divide-x divide-y divide-[#e0d4c0]">
              {days.map((day, i) => {
                if (!day) return <div key={i} className="bg-[#f9f5ef] min-h-[90px]" />;
                const isToday = day.toDateString() === today.toDateString();
                const dayEvents = eventsOnDate(day);
                return (
                  <div key={i} className={`min-h-[90px] p-1.5 ${isToday ? 'bg-[#fdf6e8]' : ''}`}>
                    <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs mb-1 ${isToday ? 'bg-[#c9a36a] text-[#2a2018] font-bold' : 'text-[#9a8d78]'}`}>
                      {day.getDate()}
                    </span>
                    <div className="space-y-0.5">
                      {dayEvents.map(evt => (
                        <button key={evt.id}
                          onClick={() => setSelectedEvent({ ...evt })}
                          className="w-full text-left rounded-lg px-1.5 py-1 hover:opacity-90 transition-opacity"
                          style={{ background: '#2a2018' }}>
                          <div className="flex items-center gap-1">
                            <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${statusDot(evt.status)}`} />
                            <span className="text-[10px] text-[#f3ead9] font-medium truncate">{evt.client_name}</span>
                          </div>
                          {evt.event_time && (
                            <div className="text-[9px] text-[#c9a36a] ml-2.5">{fmtTime(evt.event_time)}</div>
                          )}
                          {evt.staff.length > 0 && (
                            <div className="text-[9px] text-[#9a8d78] ml-2.5">
                              {evt.staff.filter(s => s.confirmed).length}/{evt.staff.length} staff
                            </div>
                          )}
                        </button>
                      ))}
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
                No events in {MONTH_NAMES[viewMonth]} {viewYear}.
              </div>
            ) : listEvents.map(evt => {
              const confirmed = evt.staff.filter(s => s.confirmed).length;
              return (
                <div key={evt.id}
                  className="bg-white rounded-xl border border-[#e0d4c0] p-5 cursor-pointer hover:border-[#c9a36a] transition-colors"
                  onClick={() => setSelectedEvent({ ...evt })}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${statusDot(evt.status)}`} />
                        <p className="font-semibold text-[#2a2018]">{evt.client_name}</p>
                        <span className="text-xs bg-[#f3ead9] text-[#5b5043] rounded-full px-2 py-0.5">{statusLabel(evt.status)}</span>
                      </div>
                      <div className="flex flex-wrap gap-3 text-sm text-[#7a6e5c]">
                        {evt.event_date && (
                          <span>📅 {new Date(evt.event_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                            {evt.event_time ? ` · ${fmtTime(evt.event_time)}` : ''}
                          </span>
                        )}
                        {evt.location && <span>📍 {evt.location}</span>}
                        {evt.guests && <span>👥 {evt.guests} guests</span>}
                        {evt.hours && <span>⏱ {evt.hours} hrs</span>}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      {evt.staff.length > 0 ? (
                        <>
                          <p className="text-sm font-semibold text-[#2a2018]">{evt.staff.length} staff</p>
                          <p className="text-xs text-[#7a6e5c]">{confirmed} confirmed</p>
                        </>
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

      {/* ── SIDE PANEL: staff assignment ── */}
      {selectedEvent && (
        <div className="fixed inset-0 z-40 flex">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSelectedEvent(null)} />
          <div className="relative ml-auto w-full max-w-lg bg-white shadow-2xl flex flex-col h-full overflow-y-auto">
            {/* Panel header */}
            <div className="bg-[#2a2018] text-[#f3ead9] px-6 py-5 flex-shrink-0">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs text-[#c9a36a] uppercase tracking-wider mb-0.5">Staff assignment</p>
                  <h2 className="font-serif text-xl">{selectedEvent.client_name}</h2>
                  <div className="mt-1 text-sm text-[#c9a36a] flex flex-wrap gap-3">
                    {selectedEvent.event_date && (
                      <span>
                        {new Date(selectedEvent.event_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                        {selectedEvent.event_time ? ` · ${fmtTime(selectedEvent.event_time)}` : ''}
                      </span>
                    )}
                    {selectedEvent.hours && <span>{selectedEvent.hours} hrs</span>}
                    {selectedEvent.guests && <span>{selectedEvent.guests} guests</span>}
                  </div>
                  {selectedEvent.location && (
                    <p className="text-sm text-[#9a8d78] mt-0.5">📍 {selectedEvent.location}</p>
                  )}
                </div>
                <button onClick={() => setSelectedEvent(null)} className="text-[#9a8d78] hover:text-[#f3ead9] text-2xl leading-none mt-1">×</button>
              </div>
            </div>

            {/* Panel body */}
            <div className="flex-1 p-6 space-y-4">
              {/* Add buttons */}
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

              {/* Staff list */}
              {selectedEvent.staff.length === 0 ? (
                <div className="bg-[#f6efe4] rounded-xl p-8 text-center text-[#7a6e5c] text-sm">
                  No staff assigned yet.<br />
                  <span className="text-[#c9a36a] font-medium">Click "+ From roster" to get started.</span>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-[1fr_80px_60px_80px_28px_28px] gap-2 text-xs text-[#9a8d78] font-semibold px-1">
                    <span>Name / Role</span><span className="text-right">Rate/hr</span><span className="text-center">Hrs</span><span className="text-right">Total</span><span className="text-center">✓</span><span />
                  </div>
                  {selectedEvent.staff.map((m, i) => {
                    const total = m.rate * (m.hours || selectedEvent.hours || 3);
                    return (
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
                          <input type="number" min={1} max={24} value={m.hours || selectedEvent.hours || 3}
                            onChange={e => { const s = [...selectedEvent.staff]; s[i] = { ...s[i], hours: parseInt(e.target.value) || 3 }; setStaff(s); }}
                            className="rounded-lg border border-[#d8cbb4] px-1 py-1.5 text-xs text-center outline-none focus:border-[#c9a36a]" />
                          <div className="text-xs font-semibold text-[#2a2018] text-right">{fmt(total)}</div>
                          <label className="flex justify-center">
                            <input type="checkbox" checked={m.confirmed}
                              onChange={e => { const s = [...selectedEvent.staff]; s[i] = { ...s[i], confirmed: e.target.checked }; setStaff(s); }}
                              className="w-4 h-4 cursor-pointer" />
                          </label>
                          <button onClick={() => setStaff(selectedEvent.staff.filter((_, idx) => idx !== i))}
                            className="text-red-400 hover:text-red-600 text-lg leading-none">×</button>
                        </div>
                      </div>
                    );
                  })}

                  {/* Totals */}
                  <div className="flex justify-between items-center pt-2 border-t border-[#e0d4c0] px-1">
                    <span className="text-xs text-[#9a8d78]">
                      {selectedEvent.staff.filter(s => s.confirmed).length}/{selectedEvent.staff.length} confirmed
                    </span>
                    <span className="text-sm font-bold text-[#2a2018]">
                      Total: {fmt(selectedEvent.staff.reduce((sum, s) => sum + s.rate * (s.hours || selectedEvent.hours || 3), 0))}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Panel footer: save button */}
            <div className="flex-shrink-0 px-6 py-4 border-t border-[#e0d4c0] flex gap-3">
              <button onClick={() => saveStaff(selectedEvent)} disabled={saving}
                className="flex-1 rounded-full bg-[#2a2018] hover:bg-[#3a2e22] text-[#f3ead9] font-semibold py-3 text-sm disabled:opacity-50">
                {saving ? 'Saving…' : 'Save assignments'}
              </button>
              <button onClick={() => setSelectedEvent(null)}
                className="rounded-full border border-[#d8cbb4] text-[#5b5043] px-6 py-3 text-sm hover:bg-[#f6efe4]">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── ROSTER PICKER MODAL ── */}
      {showRosterPicker && selectedEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setShowRosterPicker(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[80vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-[#e0d4c0] px-6 py-4 rounded-t-2xl">
              <h3 className="font-serif text-xl text-[#2a2018]">Select from roster</h3>
              <p className="text-xs text-[#9a8d78] mt-0.5">{roster.filter(r => !selectedEvent.staff.some(s => s.name === r.name)).length} available</p>
            </div>
            <div className="p-4 space-y-2">
              {roster.length === 0 ? (
                <p className="text-sm text-[#7a6e5c] p-4">No active staff in roster. Add staff at <strong>/maddhattery-admin/staff</strong></p>
              ) : roster.filter(r => !selectedEvent.staff.some(s => s.name === r.name)).length === 0 ? (
                <p className="text-sm text-[#7a6e5c] p-4">All roster members are already assigned to this event.</p>
              ) : (
                roster
                  .filter(r => !selectedEvent.staff.some(s => s.name === r.name))
                  .map(r => (
                    <div key={r.id} className="flex items-center justify-between p-3 rounded-xl border border-[#e0d4c0] hover:bg-[#f6efe4]">
                      <div>
                        <p className="font-medium text-[#2a2018]">{r.name}</p>
                        <p className="text-xs text-[#7a6e5c]">
                          {r.role && `${r.role} · `}
                          {r.location && `${r.location} · `}
                          {r.default_rate > 0 ? `$${r.default_rate}/hr` : 'Rate TBD'}
                        </p>
                      </div>
                      <button onClick={() => {
                        setStaff([...selectedEvent.staff, {
                          name: r.name,
                          role: r.role || '',
                          rate: r.default_rate,
                          hours: selectedEvent.hours || 3,
                          confirmed: false,
                        }]);
                        setShowRosterPicker(false);
                      }} className="rounded-full bg-[#c9a36a] text-[#2a2018] text-sm px-4 py-1.5 font-medium hover:bg-[#b8915a] flex-shrink-0 ml-3">
                        Add
                      </button>
                    </div>
                  ))
              )}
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
