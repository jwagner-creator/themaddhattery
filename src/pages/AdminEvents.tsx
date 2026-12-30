import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { HAT_BASES } from '@/data/hatDesign';
import AdminNav from '@/components/AdminNav';

const ADMIN_PASSWORD = 'hatbar26';
const AUTH_KEY = 'maddhattery_admin_auth';


const STATUS_OPTIONS = [
  { id: 'review', label: 'Review', color: 'bg-gray-100 text-gray-700' },
  { id: 'consultation_scheduled', label: 'Consultation', color: 'bg-blue-100 text-blue-700' },
  { id: 'proposal_sent', label: 'Proposal Sent', color: 'bg-yellow-100 text-yellow-700' },
  { id: 'follow_up_sent', label: 'Follow-up Sent', color: 'bg-orange-100 text-orange-700' },
  { id: 'booked', label: 'Booked', color: 'bg-green-100 text-green-700' },
  { id: 'ready', label: 'Ready for Event', color: 'bg-purple-100 text-purple-700' },
  { id: 'completed', label: 'Completed', color: 'bg-[#c9a36a]/20 text-[#b8915a]' },
  { id: 'cancelled', label: 'Cancelled', color: 'bg-red-100 text-red-600' },
];

const HAT_BAR_PACKAGES = [
  {
    id: 'basic',
    label: 'Basic Hat Bar',
    defaultItems: [
      { item: 'Solid fabric bands', unit: 'per guest', qty: 1, cost: 0, ordered: false, notes: 'Need to cut and prep' },
      { item: 'Layering bands', unit: 'per guest', qty: 1, cost: 0, ordered: false, notes: 'Need to cut and prep' },
      { item: 'Fabric bundles', unit: 'sets', qty: 0, cost: 0, ordered: false, notes: 'Need to prep' },
      { item: 'Playing cards', unit: 'per guest', qty: 1, cost: 0, ordered: false, notes: '' },
      { item: 'Hat pins', unit: 'per guest', qty: 1, cost: 0, ordered: false, notes: '' },
      { item: 'Basic faux leather hat bands', unit: 'each', qty: 0, cost: 3.50, ordered: false, notes: '$3-4 each' },
      { item: 'Custom branding iron', unit: 'each', qty: 0, cost: 125, ordered: false, notes: 'Starting at $125 — price varies by logo size and detail' },
      { item: 'Retail display table', unit: 'each', qty: 0, cost: 0, ordered: false, notes: 'Retail merchandise table setup' },
      { item: 'Retail merchandise', unit: 'items', qty: 0, cost: 0, ordered: false, notes: 'List retail items to bring' },
    ]
  },
  {
    id: 'premium',
    label: 'Premium Hat Bar',
    defaultItems: [
      { item: 'Feather bands', unit: 'per guest', qty: 1, cost: 0, ordered: false, notes: '' },
      { item: 'Beaded bands', unit: 'per guest', qty: 1, cost: 0, ordered: false, notes: '' },
      { item: 'Leather bands', unit: 'per guest', qty: 1, cost: 0, ordered: false, notes: '' },
      { item: 'Premium hat pins', unit: 'per guest', qty: 2, cost: 0, ordered: false, notes: '' },
      { item: 'Playing cards', unit: 'per guest', qty: 1, cost: 0, ordered: false, notes: '' },
      { item: 'Fabric bundles', unit: 'sets', qty: 0, cost: 0, ordered: false, notes: 'Need to prep' },
    ]
  },
];

const fmtDate = (d: string | null) =>
  d ? new Date(d + (d.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';

const fmt = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 });
const parseMoney = (s: string | null | number): number => {
  if (!s) return 0;
  if (typeof s === 'number') return s;
  return parseFloat(String(s).replace(/[$,]/g, '')) || 0;
};

interface Booking {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  event_type: string | null;
  event_date: string | null;
  event_start_time?: string | null;
  event_end_time?: string | null;
  event_location: string | null;
  hat_style: string | null;
  hat_price_per_guest: number | null;
  hat_wholesale_cost: number | null;
  guests: number | null;
  hours: number | null;
  service_addons: string | null;
  custom_addons: string | null;
  estimated_total: string | null;
  final_total: string | null;
  amount_paid: number | null;
  deposit_received: boolean | null;
  status: string | null;
  event_planner: string | null;
  checklist_status: string | null;
  created_at: string;
}

interface RosterMember { id: string; name: string; role: string | null; default_rate: number; email: string | null; phone: string | null; location: string | null; }
interface StaffMember { name: string; role: string; rate: number; hours: number; confirmed: boolean; }
interface HatBarItem { item: string; unit: string; qty: number; cost: number; ordered: boolean; notes: string; }
interface MerchandiseItem { item: string; qty: number; cost: number; ordered: boolean; notes: string; }
interface ShippingItem { item: string; cost: number; carrier: string; tracking: string; }
interface OtherExpense { label: string; amount: number; notes: string; }

interface Task {
  id: string;
  label: string;
  category: string;
  due_date: string;
  completed: boolean;
  completed_date: string;
  assigned_to: string;
  auto_generated: boolean;
}

interface Checklist {
  id?: string;
  booking_id: string;
  status: string;
  agreement_signed: boolean;
  agreement_signed_date: string;
  agreement_file_url: string;
  venue_type: string;
  trailer_needed: boolean;
  trailer_confirmed: boolean;
  venue_notes: string;
  staff: StaffMember[];
  hats_ordered: boolean;
  hats_order_date: string;
  hats_needed_by: string;
  hats_cost: number;
  hat_sizes: Record<string, number>;
  xl_xxl_included: boolean;
  hat_bar_package: string;
  hat_bar_items: HatBarItem[];
  merchandise_items: MerchandiseItem[];
  merchandise_total: number;
  shipping_items: ShippingItem[];
  shipping_total: number;
  hotel_needed: boolean;
  hotel_name: string;
  hotel_nights: number;
  hotel_rooms: number;
  hotel_cost_per_night: number;
  hotel_booked: boolean;
  travel_cost: number;
  mileage: number;
  mileage_rate: number;
  other_expenses: OtherExpense[];
  on_calendar: boolean;
  shift_end_date: string | null;
  proposal_sent: boolean;
  proposal_sent_date: string;
  proposal_amount: string;
  proposal_notes: string;
  proposal_file_url: string;
  tasks: Task[];
  follow_up_date: string;
  follow_up_notes: string;
  deposit_received: boolean;
  final_payment_received: boolean;
  testimonial_requested: boolean;
  testimonial_received: boolean;
  task_notes: string;
  total_revenue: number;
  total_costs: number;
  net_profit: number;
}

const defaultChecklist = (bookingId: string): Checklist => ({
  booking_id: bookingId,
  status: 'quote_request',
  agreement_signed: false,
  agreement_signed_date: '',
  agreement_file_url: '',
  venue_type: 'indoor',
  trailer_needed: false,
  trailer_confirmed: false,
  venue_notes: '',
  staff: [],
  hats_ordered: false,
  hats_order_date: '',
  hats_needed_by: '',
  hats_cost: 0,
  hat_sizes: { 'O/S': 0, XS: 0, S: 0, M: 0, L: 0, XL: 0, XXL: 0 },
  xl_xxl_included: false,
  hat_bar_package: 'basic',
  hat_bar_items: HAT_BAR_PACKAGES[0].defaultItems,
  merchandise_items: [],
  merchandise_total: 0,
  shipping_items: [],
  shipping_total: 0,
  hotel_needed: false,
  hotel_name: '',
  hotel_nights: 0,
  hotel_rooms: 0,
  hotel_cost_per_night: 0,
  hotel_booked: false,
  travel_cost: 0,
  mileage: 0,
  mileage_rate: 0.67,
  other_expenses: [],
  on_calendar: false,
  shift_end_date: null,
  proposal_sent: false,
  proposal_sent_date: '',
  proposal_amount: '',
  proposal_notes: '',
  proposal_file_url: '',
  tasks: [],
  follow_up_date: '',
  follow_up_notes: '',
  deposit_received: false,
  final_payment_received: false,
  testimonial_requested: false,
  testimonial_received: false,
  task_notes: '',
  total_revenue: 0,
  total_costs: 0,
  net_profit: 0,
});


// Generate tasks based on status and event date
function generateTasks(booking: Booking, checklist: Checklist, currentStatus: string): Task[] {
  const existing = checklist.tasks || [];
  const eventDate = booking.event_date ? new Date(booking.event_date + 'T00:00:00') : null;
  
  const makeDate = (daysBefore: number): string => {
    if (!eventDate) return '';
    const d = new Date(eventDate);
    d.setDate(d.getDate() - daysBefore);
    return d.toISOString().split('T')[0];
  };

  const futureDate = (days: number): string => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  };

  const allTasks: Omit<Task, 'id'>[] = [];

  // ── QUOTE REQUEST stage ──────────────────────────────
  if (currentStatus === 'quote_request') {
    allTasks.push(
      { label: 'Schedule consultation with client', category: 'consultation', due_date: futureDate(3), completed: false, completed_date: '', assigned_to: '', auto_generated: true },
      { label: 'Send initial quote to client', category: 'quote', due_date: futureDate(1), completed: checklist.proposal_sent, completed_date: checklist.proposal_sent_date || '', assigned_to: '', auto_generated: true },
    );
  }

  // ── CONSULTATION SCHEDULED stage ────────────────────
  if (currentStatus === 'consultation_scheduled') {
    allTasks.push(
      { label: 'Complete consultation with client', category: 'consultation', due_date: futureDate(2), completed: false, completed_date: '', assigned_to: '', auto_generated: true },
      { label: 'Send updated proposal after consultation', category: 'proposal', due_date: futureDate(3), completed: checklist.proposal_sent, completed_date: checklist.proposal_sent_date || '', assigned_to: '', auto_generated: true },
    );
  }

  // ── PROPOSAL SENT stage ──────────────────────────────
  if (currentStatus === 'proposal_sent') {
    allTasks.push(
      { label: 'Follow up on proposal (3 days)', category: 'follow_up', due_date: checklist.follow_up_date || futureDate(3), completed: false, completed_date: '', assigned_to: '', auto_generated: true },
      { label: 'Get service agreement signed', category: 'agreement', due_date: futureDate(5), completed: checklist.agreement_signed, completed_date: checklist.agreement_signed_date || '', assigned_to: '', auto_generated: true },
      { label: 'Collect deposit payment', category: 'payment', due_date: futureDate(5), completed: checklist.deposit_received, completed_date: '', assigned_to: '', auto_generated: true },
    );
  }

  // ── BOOKED stage ─────────────────────────────────────
  if (currentStatus === 'booked') {
    allTasks.push(
      { label: 'Order hats (4-5 week lead time) ⚠ Order by: ' + (makeDate(35) || 'set event date'), category: 'hats', due_date: makeDate(35), completed: checklist.hats_ordered, completed_date: checklist.hats_order_date || '', assigned_to: '', auto_generated: true },
      { label: 'Confirm XL and XXL sizes included in order', category: 'hats', due_date: makeDate(35), completed: checklist.xl_xxl_included, completed_date: '', assigned_to: '', auto_generated: true },
      { label: 'Order hat bar merchandise and supplies', category: 'merchandise', due_date: makeDate(21), completed: checklist.merchandise_items.length > 0 && checklist.merchandise_items.every(i => i.ordered), completed_date: '', assigned_to: '', auto_generated: true },
      { label: 'Book staff members', category: 'staff', due_date: makeDate(21), completed: checklist.staff.length > 0, completed_date: '', assigned_to: '', auto_generated: true },
      { label: 'Confirm venue details (indoor/outdoor/trailer)', category: 'venue', due_date: makeDate(14), completed: checklist.trailer_needed ? checklist.trailer_confirmed : !!checklist.venue_type, completed_date: '', assigned_to: '', auto_generated: true },
      { label: 'Book hotel if needed', category: 'hotel', due_date: makeDate(14), completed: checklist.hotel_needed ? checklist.hotel_booked : true, completed_date: '', assigned_to: '', auto_generated: true },
    );
  }

  // ── IN PREP stage ────────────────────────────────────
  if (currentStatus === 'ready') {
    allTasks.push(
      { label: 'Confirm hat order received', category: 'hats', due_date: makeDate(14), completed: checklist.hats_ordered, completed_date: '', assigned_to: '', auto_generated: true },
      { label: 'Confirm XL and XXL sizes included', category: 'hats', due_date: makeDate(14), completed: checklist.xl_xxl_included, completed_date: '', assigned_to: '', auto_generated: true },
      { label: 'Prep hat bar items (cut bands, prep fabric bundles)', category: 'prep', due_date: makeDate(5), completed: checklist.hat_bar_items.length > 0 && checklist.hat_bar_items.every(i => i.ordered), completed_date: '', assigned_to: '', auto_generated: true },
      { label: 'Confirm all staff booked and confirmed', category: 'staff', due_date: makeDate(5), completed: checklist.staff.length > 0 && checklist.staff.every(s => s.confirmed), completed_date: '', assigned_to: '', auto_generated: true },
      { label: 'Confirm merchandise and supplies received', category: 'merchandise', due_date: makeDate(5), completed: checklist.merchandise_items.length > 0 && checklist.merchandise_items.every(i => i.ordered), completed_date: '', assigned_to: '', auto_generated: true },
      { label: 'Confirm trailer/venue logistics', category: 'venue', due_date: makeDate(3), completed: checklist.trailer_needed ? checklist.trailer_confirmed : true, completed_date: '', assigned_to: '', auto_generated: true },
      { label: 'Final pack and prep for event', category: 'prep', due_date: makeDate(1), completed: false, completed_date: '', assigned_to: '', auto_generated: true },
    );
  }

  // ── COMPLETED stage ──────────────────────────────────
  if (currentStatus === 'completed') {
    allTasks.push(
      { label: 'Collect final payment', category: 'payment', due_date: makeDate(-1), completed: checklist.final_payment_received, completed_date: '', assigned_to: '', auto_generated: true },
      { label: 'Send thank you note to client', category: 'follow_up', due_date: makeDate(-2), completed: false, completed_date: '', assigned_to: '', auto_generated: true },
      { label: 'Request testimonial from client', category: 'testimonial', due_date: makeDate(-3), completed: checklist.testimonial_requested, completed_date: '', assigned_to: '', auto_generated: true },
      { label: 'Add event photos to testimonials gallery', category: 'testimonial', due_date: makeDate(-7), completed: checklist.testimonial_received, completed_date: '', assigned_to: '', auto_generated: true },
    );
  }

  // Preserve manually added tasks
  const manualTasks = existing.filter(t => !t.auto_generated);
  const autoTasks = allTasks.map((t, i) => ({ ...t, id: `auto-${i}-${t.category}-${currentStatus}` }));

  return [...autoTasks, ...manualTasks];
}

// Normalize legacy 'quote_request' status to 'review' (the visible stage name)
function normalizeStatus(s: string | null | undefined): string {
  if (!s || s === 'quote_request') return 'review';
  return s;
}

// Auto-determine status based on checklist state
function autoStatus(checklist: Checklist, currentStatus: string): string {
  if (currentStatus === 'cancelled') return 'cancelled';
  // Only auto-progress forward, never backward
  if (checklist.final_payment_received) return 'completed';
  if (checklist.hats_ordered && ['booked','ready','completed'].includes(currentStatus)) return 'ready';
  if (checklist.agreement_signed && checklist.deposit_received && ['review','consultation_scheduled','proposal_sent','follow_up_sent','booked'].includes(currentStatus)) return 'booked';
  // Never override manual stage selection for intermediate stages
  return currentStatus;
}

// ── Event Detail Modal ──────────────────────────────────────────────────────

const EventModal: React.FC<{
  booking: Booking;
  onClose: () => void;
  onSaved: (b: Booking, c: Checklist) => void;
  onDeleted: (id: string) => void;
  flash: (type: 'ok' | 'err', text: string) => void;
}> = ({ booking, onClose, onSaved, onDeleted, flash }) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const deleteEvent = async () => {
    setDeleting(true);
    const { error: cErr } = await supabase.from('event_checklist').delete().eq('booking_id', booking.id);
    if (cErr) { setDeleting(false); flash('err', 'Could not delete checklist: ' + cErr.message); return; }
    const { data, error } = await supabase.from('bookings').delete().eq('id', booking.id).select('id');
    setDeleting(false);
    if (error) { flash('err', 'Could not delete event: ' + error.message); return; }
    if (!data || data.length === 0) { flash('err', 'Delete was blocked by database permissions (see SQL policy).'); return; }
    flash('ok', 'Event deleted.');
    onDeleted(booking.id);
  };
    const [tab, setTab] = useState<'overview' | 'financials' | 'staff' | 'hats' | 'logistics' | 'checklist' | 'tasks' | 'emails'>('overview');
  const [checklist, setChecklist] = useState<Checklist>(defaultChecklist(booking.id));
  const [checklistId, setChecklistId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingAgreement, setUploadingAgreement] = useState(false);
  const [bookingEdits, setBookingEdits] = useState({
    name: booking.name || '',
    email: booking.email || '',
    phone: booking.phone || '',
    company: booking.company || '',
    event_planner: (booking as any).event_planner || '',
    event_location: booking.event_location || '',
    event_date: booking.event_date || '',
    event_start_time: booking.event_start_time || '',
    event_end_time: booking.event_end_time || '',
    guests: booking.guests || 0,
    hours: booking.hours || 3,
    hat_style: booking.hat_style || '',
    hat_price_per_guest: booking.hat_price_per_guest || 0,
    hat_wholesale_cost: (booking as any).hat_wholesale_cost || 0,
    amount_paid: booking.amount_paid || 0,
    final_total: booking.final_total || '',
    final_total_num: parseMoney(booking.final_total || booking.estimated_total),
    service_addons: booking.service_addons || '',
    custom_addons: booking.custom_addons || '',
  });
  const [roster, setRoster] = useState<RosterMember[]>([]);
  const [showRoster, setShowRoster] = useState(false);
  const [status, setStatus] = useState(normalizeStatus(booking.checklist_status));
  const [dbAddons, setDbAddons] = useState<any[]>([]);

  // Parse stored addon strings into selected ID arrays
  const parseAddonIds = (stored: string, list: any[]) => {
    if (!stored) return [];
    const parts = stored.split(',').map(s => s.trim()).filter(Boolean);
    return list.filter(a => parts.some(s => s === a.id || s.toLowerCase().includes(a.label?.toLowerCase()) || a.label?.toLowerCase().includes(s.toLowerCase()))).map(a => a.id);
  };
  const serviceAddonsList = dbAddons.filter(a => a.type === 'service' && a.active !== false);
  const customAddonsList = dbAddons.filter(a => a.type === 'custom' && a.active !== false);
  const [selectedServiceAddons, setSelectedServiceAddons] = useState<string[]>([]);
  const [selectedCustomAddons, setSelectedCustomAddons] = useState<string[]>([]);
  const [addonPriceOverrides, setAddonPriceOverrides] = useState<Record<string, string>>({});
  const [extraAddons, setExtraAddons] = useState<{ label: string; price: string }[]>([{ label: '', price: '' }]);
  // legacy plain-text field kept for backward compat (read-only display if set, cleared on save)
  const [otherAddons] = useState('');

  useEffect(() => {
    supabase.from('staff').select('*').eq('active', true).order('name').then(({ data }) => {
      if (data) setRoster(data as RosterMember[]);
    });
    supabase.from('quote_addons').select('*').order('type').order('sort_order').then(({ data }) => {
      if (data) {
        setDbAddons(data);
        const svc = data.filter((a: any) => a.type === 'service' && a.active !== false);
        const cust = data.filter((a: any) => a.type === 'custom' && a.active !== false);
        setSelectedServiceAddons(parseAddonIds(booking.service_addons || '', svc));
        setSelectedCustomAddons(parseAddonIds(booking.custom_addons || '', cust));
        // pre-load price overrides from stored custom_line_items
        const stored = (booking as any).custom_line_items || [];
        if (stored.length > 0) {
          setExtraAddons([...stored.map((i: any) => ({ label: i.label || '', price: String(i.price || '') })), { label: '', price: '' }]);
        }
      }
    });
  }, []);

  useEffect(() => {
    supabase.from('event_checklist').select('*').eq('booking_id', booking.id).single().then(({ data }) => {
      if (data) {
        const loaded = data as Checklist;
        setChecklist(loaded);
        setChecklistId(data.id);
        const s = normalizeStatus(data.status);
        setStatus(s);
      } else {
        // New checklist - generate initial tasks
        const initialTasks = generateTasks(booking, defaultChecklist(booking.id), 'review');
        setChecklist(c => ({ ...c, tasks: initialTasks }));
      }
    });
  }, [booking.id]);

  const set = (patch: Partial<Checklist>) => {
    setChecklist(c => {
      const updated = { ...c, ...patch };
      // Regenerate tasks based on current manual status
      const newTasks = generateTasks(booking, updated, status);
      return { ...updated, tasks: newTasks };
    });
  };

  // Only auto-advance status on key milestone checkboxes
  const setWithAutoStatus = (patch: Partial<Checklist>) => {
    setChecklist(c => {
      const updated = { ...c, ...patch };
      const newStatus = autoStatus(updated, status);
      if (newStatus !== status) setStatus(newStatus);
      const newTasks = generateTasks(booking, updated, newStatus);
      return { ...updated, tasks: newTasks };
    });
  };

  // ── Cost calculations ──────────────────────────────────────────────────
  const staffTotal = useMemo(() =>
    checklist.staff.reduce((s, m) => s + m.rate * ((m as any).hours || booking.hours || 3), 0),
    [checklist.staff, booking.hours]
  );

  const hatBarTotal = useMemo(() =>
    checklist.hat_bar_items.reduce((s, i) => s + i.cost * i.qty, 0),
    [checklist.hat_bar_items]
  );

  const mercTotal = useMemo(() =>
    checklist.merchandise_items.reduce((s, i) => s + i.cost * i.qty, 0),
    [checklist.merchandise_items]
  );

  const shipTotal = useMemo(() =>
    checklist.shipping_items.reduce((s, i) => s + i.cost, 0),
    [checklist.shipping_items]
  );

  const hotelTotal = useMemo(() =>
    checklist.hotel_needed ? checklist.hotel_nights * checklist.hotel_rooms * checklist.hotel_cost_per_night : 0,
    [checklist.hotel_needed, checklist.hotel_nights, checklist.hotel_rooms, checklist.hotel_cost_per_night]
  );

  const mileageTotal = useMemo(() =>
    checklist.mileage * checklist.mileage_rate,
    [checklist.mileage, checklist.mileage_rate]
  );

  const otherTotal = useMemo(() =>
    checklist.other_expenses.reduce((s, e) => s + e.amount, 0),
    [checklist.other_expenses]
  );

  const autoHatRevenue = (bookingEdits.hat_price_per_guest || booking.hat_price_per_guest || 0) * (bookingEdits.guests || booking.guests || 0);
  const autoHatCost = ((bookingEdits as any).hat_wholesale_cost ?? booking.hat_wholesale_cost ?? 0) * (bookingEdits.guests || booking.guests || 0);
  const hatCost = autoHatCost > 0 ? autoHatCost : checklist.hats_cost;
  const totalCosts = staffTotal + hatCost + hatBarTotal + mercTotal + shipTotal + hotelTotal + mileageTotal + checklist.travel_cost + otherTotal;
  const finalTotal = parseMoney((bookingEdits as any).final_total || booking.final_total || booking.estimated_total);
  const revenue = finalTotal;
  const netProfit = revenue - totalCosts;
    
  const save = async () => {
    setSaving(true);
    const patch = {
      booking_id: booking.id,
      status,
      agreement_signed: checklist.agreement_signed,
      agreement_signed_date: checklist.agreement_signed_date || null,
      agreement_file_url: checklist.agreement_file_url || null,
      venue_type: checklist.venue_type,
      trailer_needed: checklist.trailer_needed,
      trailer_confirmed: checklist.trailer_confirmed,
      venue_notes: checklist.venue_notes || null,
      staff: checklist.staff,
      hats_ordered: checklist.hats_ordered,
      hats_order_date: checklist.hats_order_date || null,
      hats_needed_by: checklist.hats_needed_by || null,
      hats_cost: checklist.hats_cost,
      hat_sizes: checklist.hat_sizes,
      xl_xxl_included: checklist.xl_xxl_included,
      hat_bar_package: checklist.hat_bar_package,
      hat_bar_items: checklist.hat_bar_items,
      merchandise_items: checklist.merchandise_items,
      merchandise_total: checklist.merchandise_total,
      shipping_items: checklist.shipping_items,
      shipping_total: checklist.shipping_total,
      hotel_needed: checklist.hotel_needed,
      hotel_name: checklist.hotel_name || null,
      hotel_nights: checklist.hotel_nights,
      hotel_rooms: checklist.hotel_rooms,
      hotel_cost_per_night: checklist.hotel_cost_per_night,
      hotel_booked: checklist.hotel_booked,
      travel_cost: checklist.travel_cost,
      mileage: checklist.mileage,
      mileage_rate: checklist.mileage_rate,
      other_expenses: checklist.other_expenses,
      proposal_sent: checklist.proposal_sent,
      proposal_sent_date: checklist.proposal_sent_date || null,
            proposal_notes: checklist.proposal_notes || null,
      proposal_file_url: checklist.proposal_file_url || null,
      tasks: checklist.tasks || [],
      follow_up_date: checklist.follow_up_date || null,
      follow_up_notes: checklist.follow_up_notes || null,
      deposit_received: checklist.deposit_received,
      final_payment_received: checklist.final_payment_received,
      testimonial_requested: checklist.testimonial_requested,
      testimonial_received: checklist.testimonial_received,
      emails_sent: (checklist as any).emails_sent || [],
      task_notes: checklist.task_notes || null,
      on_calendar: checklist.on_calendar ?? false,
      shift_end_date: checklist.shift_end_date || null,
      total_revenue: revenue,
      total_costs: totalCosts,
      net_profit: netProfit,
      updated_at: new Date().toISOString(),
    };

    let saveError = null;
    if (checklistId) {
      const { error } = await supabase.from('event_checklist').update(patch).eq('id', checklistId);
      saveError = error;
    } else {
      const { data, error } = await supabase.from('event_checklist').insert(patch).select().single();
      if (data) setChecklistId(data.id);
      saveError = error;
    }

    // Update booking status and editable fields
    const { error: bookingError } = await supabase.from('bookings').update({
      checklist_status: status,
      name: bookingEdits.name,
      email: bookingEdits.email,
      phone: bookingEdits.phone,
      company: bookingEdits.company,
      event_planner: (bookingEdits as any).event_planner,
      event_location: bookingEdits.event_location,
      event_date: bookingEdits.event_date || null,
      event_start_time: (bookingEdits as any).event_start_time || null,
      event_end_time: (bookingEdits as any).event_end_time || null,
      guests: bookingEdits.guests,
      hours: bookingEdits.hours,
      hat_style: bookingEdits.hat_style,
      hat_price_per_guest: bookingEdits.hat_price_per_guest,
      hat_wholesale_cost: (bookingEdits as any).hat_wholesale_cost ?? booking.hat_wholesale_cost ?? 0,
      amount_paid: (bookingEdits as any).amount_paid ?? booking.amount_paid ?? 0,
      final_total: (bookingEdits as any).final_total || booking.final_total || null,
      service_addons: selectedServiceAddons.length > 0
        ? selectedServiceAddons.map(id => {
            const a = serviceAddonsList.find(x => x.id === id);
            const price = addonPriceOverrides[id];
            return price ? `${a?.label || id} ($${price})` : (a?.label || id);
          }).join(', ')
        : null,
      custom_addons: selectedCustomAddons.length > 0
        ? selectedCustomAddons.map(id => {
            const a = customAddonsList.find(x => x.id === id);
            const price = addonPriceOverrides[id];
            return price ? `${a?.label || id} ($${price}/guest)` : (a?.label || id);
          }).join(', ')
        : null,
      custom_line_items: extraAddons.filter(i => i.label.trim()).map(i => ({ label: i.label.trim(), price: parseFloat(i.price) || 0 })),
    }).eq('id', booking.id);

    setSaving(false);
    if (saveError) { flash('err', 'Could not save checklist: ' + saveError.message); return; }
    if (bookingError) { flash('err', 'Could not save status: ' + bookingError.message); return; }
    setChecklist(patch);
    onSaved({
      ...booking,
      name: bookingEdits.name,
      email: bookingEdits.email,
      phone: bookingEdits.phone,
      company: bookingEdits.company,
      event_location: bookingEdits.event_location,
      event_date: bookingEdits.event_date || null,
      event_start_time: (bookingEdits as any).event_start_time || null,
      event_end_time: (bookingEdits as any).event_end_time || null,
      guests: bookingEdits.guests,
      hours: bookingEdits.hours,
      hat_style: bookingEdits.hat_style,
      hat_price_per_guest: bookingEdits.hat_price_per_guest,
      amount_paid: (bookingEdits as any).amount_paid ?? booking.amount_paid ?? 0,
      final_total: (bookingEdits as any).final_total || booking.final_total || null,
      service_addons: selectedServiceAddons.length > 0
        ? selectedServiceAddons.map(id => {
            const a = serviceAddonsList.find(x => x.id === id);
            const price = addonPriceOverrides[id];
            return price ? `${a?.label || id} ($${price})` : (a?.label || id);
          }).join(', ')
        : null,
      custom_addons: selectedCustomAddons.length > 0
        ? selectedCustomAddons.map(id => {
            const a = customAddonsList.find(x => x.id === id);
            const price = addonPriceOverrides[id];
            return price ? `${a?.label || id} ($${price}/guest)` : (a?.label || id);
          }).join(', ')
        : null,
      checklist_status: status,
    }, patch);
    flash('ok', 'Saved!');
  };

  // ── Generate proposal PDF ──────────────────────────────────────────────
  const generateProposal = () => {
    const clientName = bookingEdits.name || booking.name;
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Proposal — ${clientName}</title>
    <style>
      body { font-family: Georgia, serif; max-width: 700px; margin: 40px auto; color: #2a2018; padding: 20px; }
      h1 { font-size: 28px; margin: 0 0 4px; }
      .gold { color: #c9a36a; }
      table { width: 100%; border-collapse: collapse; margin: 20px 0; }
      thead tr { background: #2a2018; color: #f3ead9; }
      thead td { padding: 10px 12px; font-size: 13px; }
      tbody tr { border-bottom: 1px solid #e0d4c0; }
      tbody td { padding: 10px 12px; font-size: 14px; }
      .r { text-align: right; }
      .total-row td { font-size: 18px; font-weight: bold; border-top: 2px solid #2a2018; }
      .section { background: #f6efe4; border-radius: 12px; padding: 20px; margin: 20px 0; }
      @media print { body { margin: 0; } }
    </style></head><body>
    <h1>the maddhattery</h1>
    <p style="color:#7a6e5c;margin:0 0 8px">by VinHaus Boutique & Hat Bar · hello@thevinhaus.com</p>
    <h2 class="gold">Event Proposal</h2>
    <p>Prepared for: <strong>${clientName}</strong>${booking.company ? ` · ${booking.company}` : ''}</p>
    <p>Date: ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</p>

    <div class="section">
      <p><strong>Event:</strong> ${booking.event_type || '—'}</p>
      <p><strong>Date:</strong> ${fmtDate(booking.event_date)}</p>
      <p><strong>Location:</strong> ${booking.event_location || '—'}</p>
      <p><strong>Guests:</strong> ${booking.guests || '—'}</p>
      <p><strong>Hours of service:</strong> ${booking.hours || 3} hours</p>
    </div>


    <table>
      <thead><tr><td>Description</td><td class="r">Amount</td></tr></thead>
      <tbody>
        ${booking.hat_price_per_guest && booking.guests ? `<tr><td>${booking.hat_style || 'Hat'} × ${booking.guests} guests</td><td class="r">${fmt(booking.hat_price_per_guest * booking.guests)}</td></tr>` : ''}
        <tr><td>Hat bar service & styling team</td><td class="r">${fmt(parseMoney(booking.estimated_total))}</td></tr>
        ${booking.service_addons ? `<tr><td>Service add-ons: ${booking.service_addons}</td><td class="r"></td></tr>` : ''}
        ${booking.custom_addons ? `<tr><td>Custom add-ons: ${booking.custom_addons}</td><td class="r"></td></tr>` : ''}
      </tbody>
      <tfoot>
        <tr class="total-row"><td>Estimated total</td><td class="r">${booking.estimated_total || '—'}</td></tr>
        <tr><td>50% deposit to book</td><td class="r">${booking.estimated_total ? fmt(parseMoney(booking.estimated_total) / 2) : '—'}</td></tr>
      </tfoot>
    </table>

    <div class="section">
      <p><strong>Next steps:</strong></p>
      <ol>
        <li>Review and sign the service agreement</li>
        <li>Submit 50% deposit to confirm your date</li>
        <li>Final balance due day of event</li>
      </ol>
    </div>
    </body></html>`;

    // Use a blob URL so popup blockers don't intercept it,
    // then trigger print once the tab loads.
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const w = window.open(url, '_blank');
    if (!w) {
      alert('Popups are blocked. Please allow popups for this site, then try again.');
      URL.revokeObjectURL(url);
      return;
    }
    w.addEventListener('load', () => {
      w.print();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    });
  };

  const tabClass = (t: string) => `px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${tab === t ? 'bg-white text-[#2a2018] border-t border-l border-r border-[#e0d4c0]' : 'text-[#7a6e5c] hover:text-[#2a2018]'}`;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-5xl my-8">

        {/* Header */}
        <div className="sticky top-0 bg-[#2a2018] text-[#f3ead9] rounded-t-2xl px-6 py-4 flex items-center justify-between z-10">
          <div>
            <p className="font-serif text-xl">{booking.name}</p>
            <p className="text-sm text-[#c9a36a]">{booking.event_type} · {fmtDate(booking.event_date)} · {booking.guests} guests</p>
          </div>
          <div className="flex items-center gap-3">
            <select value={status} onChange={e => setStatus(e.target.value)}
              className="rounded-full bg-[#3a2e22] border border-[#5b5043] text-[#f3ead9] text-sm px-4 py-2 outline-none">
              {STATUS_OPTIONS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <button onClick={onClose} className="text-[#cbbfa9] hover:text-white text-2xl leading-none">×</button>
          </div>
        </div>

        {/* Net profit banner */}
        <div className={`px-6 py-3 flex items-center justify-between text-sm ${netProfit >= 0 ? 'bg-green-50 border-b border-green-100' : 'bg-red-50 border-b border-red-100'}`}>
          <div className="flex gap-6">
            <span className="text-[#5b5043]">Revenue: <strong className="text-[#2a2018]">{fmt(revenue)}</strong></span>
            <span className="text-[#5b5043]">Total costs: <strong className="text-[#2a2018]">{fmt(totalCosts)}</strong></span>
          </div>
          <span className={`font-bold text-lg ${netProfit >= 0 ? 'text-green-700' : 'text-red-600'}`}>
            Net profit: {fmt(netProfit)}
          </span>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-6 pt-4 bg-[#f6efe4] border-b border-[#e0d4c0]">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'financials', label: 'Financials' },
            { id: 'staff', label: 'Staff' },
            { id: 'hats', label: 'Hats & Hat Bar' },
            { id: 'logistics', label: 'Logistics' },
            { id: 'checklist', label: 'Checklist' },
            { id: 'tasks', label: 'Tasks' },
                  { id: 'emails', label: 'Email tracker' },
          ].map(t => (
            <button key={t.id} onClick={() => setTab(t.id as typeof tab)} className={tabClass(t.id)}>{t.label}</button>
          ))}
        </div>

        {/* Tab content */}
        <div className="p-6 min-h-[400px]">

          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="grid sm:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h3 className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold mb-3">Client information</h3>
                <div className="grid sm:grid-cols-2 gap-3 mb-4">
                  {[
                    ['Client name', 'name'],
                    ['Company', 'company'],
                    ['Phone', 'phone'],
                    ['Email', 'email'],
                    ['Event planner / contact', 'event_planner'],
                  ].map(([label, field]) => (
                    <div key={field}>
                      <label className="block text-xs text-[#7a6e5c] mb-1">{label}</label>
                      <input value={(bookingEdits as any)[field] || ''}
                        onChange={e => setBookingEdits(v => ({ ...v, [field]: e.target.value }))}
                        placeholder={label as string}
                        className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                    </div>
                  ))}
                  <div>
                    <label className="block text-xs text-[#7a6e5c] mb-1">Event start time</label>
                    <input type="time" value={(bookingEdits as any).event_start_time || ''}
                      onChange={e => setBookingEdits(v => ({ ...v, event_start_time: e.target.value }))}
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  </div>
                  <div>
                    <label className="block text-xs text-[#7a6e5c] mb-1">Event end time</label>
                    <input type="time" value={(bookingEdits as any).event_end_time || ''}
                      onChange={e => setBookingEdits(v => ({ ...v, event_end_time: e.target.value }))}
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  </div>
                </div>
                <h3 className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold mb-3">Event details</h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#7a6e5c] mb-1">Event start date</label>
                    <input type="date" value={bookingEdits.event_date}
                      onChange={e => setBookingEdits(v => ({ ...v, event_date: e.target.value }))}
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  </div>
                  <div>
                    <label className="block text-xs text-[#7a6e5c] mb-1">Event end date <span className="text-[#b0a090]">(multi-day)</span></label>
                    <input type="date" value={checklist.shift_end_date || ''}
                      onChange={e => setChecklist(c => ({ ...c, shift_end_date: e.target.value || null }))}
                      min={bookingEdits.event_date || undefined}
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  </div>
                  <div>
                    <label className="block text-xs text-[#7a6e5c] mb-1">Event location</label>
                    <input value={bookingEdits.event_location}
                      onChange={e => setBookingEdits(v => ({ ...v, event_location: e.target.value }))}
                      placeholder="Venue, city"
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-[#7a6e5c] mb-1">Shift schedule</label>
                    <button
                      type="button"
                      onClick={() => setChecklist(c => ({ ...c, on_calendar: !c.on_calendar }))}
                      className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium border transition-colors ${
                        checklist.on_calendar
                          ? 'bg-[#2a2018] text-[#f3ead9] border-[#2a2018]'
                          : 'bg-white text-[#5b5043] border-[#d8cbb4] hover:bg-[#f6efe4]'
                      }`}
                    >
                      <span>{checklist.on_calendar ? '📅' : '➕'}</span>
                      {checklist.on_calendar ? 'On shift calendar' : 'Add to shift calendar'}
                    </button>
                    {checklist.on_calendar && (
                      <p className="text-xs text-[#9a8d78] mt-1">This event appears in Shift Scheduling. Save to apply.</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs text-[#7a6e5c] mb-1">Guests</label>
                    <input type="number" value={bookingEdits.guests}
                      onChange={e => setBookingEdits(v => ({ ...v, guests: parseInt(e.target.value) || 0 }))}
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  </div>
                  <div>
                    <label className="block text-xs text-[#7a6e5c] mb-1">Hours</label>
                    <select value={bookingEdits.hours}
                      onChange={e => setBookingEdits(v => ({ ...v, hours: parseInt(e.target.value) }))}
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]">
                      {[2,3,4,5,6,7,8].map(h => <option key={h} value={h}>{h} hours</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#7a6e5c] mb-1">Hat style</label>
                    <select value={bookingEdits.hat_style ?? ''}
                      onChange={e => setBookingEdits(v => ({ ...v, hat_style: e.target.value }))}
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]">
                      <option value="">— Select hat style —</option>
                      {HAT_BASES.map(base => (
                        <option key={base.id} value={base.name}>{base.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-[#7a6e5c] mb-1">Hat price/guest ($)</label>
                    <input type="number" step="0.01" value={bookingEdits.hat_price_per_guest}
                      onChange={e => setBookingEdits(v => ({ ...v, hat_price_per_guest: parseFloat(e.target.value) || 0 }))}
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  </div>
                  {serviceAddonsList.length > 0 && (
                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between mb-2">
                        <label className="block text-xs text-[#7a6e5c]">Service add-ons</label>
                        <span className="text-xs text-[#9a8d78]">Price</span>
                      </div>
                      <div className="space-y-1.5">
                        {serviceAddonsList.map(a => {
                          const checked = selectedServiceAddons.includes(a.id);
                          const defaultPrice = a.flat_price > 0 ? a.flat_price : a.price_per_guest > 0 ? a.price_per_guest : 0;
                          const priceLabel = a.per_staff ? '/staff' : a.per_brander ? '/brander' : a.price_per_guest > 0 ? '/guest' : '';
                          return (
                            <div key={a.id} className="flex items-center gap-3">
                              <label className="flex items-center gap-2 cursor-pointer text-sm flex-1 min-w-0">
                                <input type="checkbox" checked={checked}
                                  onChange={() => setSelectedServiceAddons(prev => prev.includes(a.id) ? prev.filter(x => x !== a.id) : [...prev, a.id])} />
                                <span className={`truncate ${checked ? 'text-[#2a2018]' : 'text-[#9a8d78]'}`}>{a.label}</span>
                              </label>
                              <div className="flex items-center gap-1 shrink-0">
                                <span className="text-xs text-[#9a8d78]">$</span>
                                <input type="number" step="0.01" min="0"
                                  value={addonPriceOverrides[a.id] ?? String(defaultPrice)}
                                  onChange={e => setAddonPriceOverrides(p => ({ ...p, [a.id]: e.target.value }))}
                                  className={`w-20 rounded border px-2 py-1 text-sm outline-none focus:border-[#c9a36a] ${checked ? 'border-[#d8cbb4] bg-white' : 'border-[#ede6d9] bg-[#faf6ef] text-[#9a8d78]'}`} />
                                {priceLabel && <span className="text-xs text-[#9a8d78]">{priceLabel}</span>}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  {customAddonsList.length > 0 && (
                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between mb-2">
                        <label className="block text-xs text-[#7a6e5c]">Custom add-ons (per guest)</label>
                        <span className="text-xs text-[#9a8d78]">Price/guest</span>
                      </div>
                      <div className="space-y-1.5">
                        {customAddonsList.map(a => {
                          const checked = selectedCustomAddons.includes(a.id);
                          return (
                            <div key={a.id} className="flex items-center gap-3">
                              <label className="flex items-center gap-2 cursor-pointer text-sm flex-1 min-w-0">
                                <input type="checkbox" checked={checked}
                                  onChange={() => setSelectedCustomAddons(prev => prev.includes(a.id) ? prev.filter(x => x !== a.id) : [...prev, a.id])} />
                                <span className={`truncate ${checked ? 'text-[#2a2018]' : 'text-[#9a8d78]'}`}>{a.label}</span>
                              </label>
                              <div className="flex items-center gap-1 shrink-0">
                                <span className="text-xs text-[#9a8d78]">$</span>
                                <input type="number" step="0.01" min="0"
                                  value={addonPriceOverrides[a.id] ?? String(a.price_per_guest || 0)}
                                  onChange={e => setAddonPriceOverrides(p => ({ ...p, [a.id]: e.target.value }))}
                                  className={`w-20 rounded border px-2 py-1 text-sm outline-none focus:border-[#c9a36a] ${checked ? 'border-[#d8cbb4] bg-white' : 'border-[#ede6d9] bg-[#faf6ef] text-[#9a8d78]'}`} />
                                <span className="text-xs text-[#9a8d78]">/guest</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-[#7a6e5c] mb-2">Additional add-ons</label>
                    <div className="space-y-1.5">
                      {extraAddons.map((item, i) => (
                        <div key={i} className="flex gap-2 items-center">
                          <input value={item.label}
                            onChange={e => { const next = [...extraAddons]; next[i] = { ...next[i], label: e.target.value }; if (i === extraAddons.length - 1 && e.target.value) next.push({ label: '', price: '' }); setExtraAddons(next); }}
                            placeholder="Add-on description"
                            className="flex-1 rounded-lg border border-[#d8cbb4] px-3 py-1.5 text-sm outline-none focus:border-[#c9a36a]" />
                          <span className="text-xs text-[#9a8d78]">$</span>
                          <input type="number" step="0.01" min="0" value={item.price}
                            onChange={e => { const next = [...extraAddons]; next[i] = { ...next[i], price: e.target.value }; setExtraAddons(next); }}
                            placeholder="0.00"
                            className="w-24 rounded-lg border border-[#d8cbb4] px-3 py-1.5 text-sm outline-none focus:border-[#c9a36a]" />
                          {extraAddons.length > 1 && (
                            <button type="button" onClick={() => setExtraAddons(prev => prev.filter((_, j) => j !== i))}
                              className="text-[#9a8d78] hover:text-red-500 text-sm px-1">✕</button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-[#7a6e5c] mb-1">Internal notes (not shown on proposal)</label>
                    <textarea value={checklist.proposal_notes || ''}
                      onChange={e => set({ proposal_notes: e.target.value })}
                      placeholder="Internal notes — not visible to the client…"
                      rows={3}
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a] resize-none" />
                  </div>
                </div>

                <h3 className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold">Agreement</h3>
                <div className="space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input type="checkbox" checked={checklist.agreement_signed}
                      onChange={e => setWithAutoStatus({ agreement_signed: e.target.checked })} />
                    Service agreement signed
                  </label>
                  {checklist.agreement_signed && (
                    <input type="date" value={checklist.agreement_signed_date}
                      onChange={e => set({ agreement_signed_date: e.target.value })}
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  )}
                  <div className="flex gap-2 items-center">
                    {checklist.agreement_file_url ? (
                      <div className="flex-1 flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                        <a href={checklist.agreement_file_url} target="_blank" rel="noopener noreferrer"
                          className="text-sm text-green-700 font-medium hover:underline flex-1 truncate">
                          View signed agreement →
                        </a>
                        <button onClick={() => set({ agreement_file_url: '' })}
                          className="text-red-400 hover:text-red-600 text-lg leading-none ml-1">×</button>
                      </div>
                    ) : (
                      <div className="flex-1">
                        <label className={`flex items-center gap-2 rounded-lg border border-dashed border-[#d8cbb4] px-3 py-2.5 cursor-pointer hover:border-[#c9a36a] hover:bg-[#fdf6ec] transition-colors ${uploadingAgreement ? 'opacity-50 cursor-wait' : ''}`}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9a8d78" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                          <span className="text-sm text-[#7a6e5c]">
                            {uploadingAgreement ? 'Uploading…' : 'Upload signed agreement (PDF, JPG, PNG)'}
                          </span>
                          <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden"
                            disabled={uploadingAgreement}
                            onChange={async e => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              setUploadingAgreement(true);
                              const ext = file.name.split('.').pop() || 'pdf';
                              const path = `agreements/${booking.id}-${Date.now()}.${ext}`;
                              const { error } = await supabase.storage.from('hat-bar-images').upload(path, file, { cacheControl: '3600', upsert: true });
                              if (error) { flash('err', 'Upload failed. Try again.'); setUploadingAgreement(false); return; }
                              const url = supabase.storage.from('hat-bar-images').getPublicUrl(path).data.publicUrl;
                              set({ agreement_file_url: url });
                              setUploadingAgreement(false);
                              flash('ok', 'Agreement uploaded! Click Save to store.');
                            }} />
                        </label>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold">Payment status</h3>
                <div className="bg-[#f6efe4] rounded-xl p-4 space-y-2 mb-4">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-[#7a6e5c]">Final total</span>
                    <div className="relative">
                      <span className="absolute left-2 top-2 text-[#9a8d78] text-sm">$</span>
                      <input type="number" step="0.01"
                        value={(bookingEdits as any).final_total_num ?? parseMoney(booking.final_total || booking.estimated_total)}
                        onChange={e => setBookingEdits(v => ({ ...v, final_total_num: parseFloat(e.target.value) || 0, final_total: '$' + (parseFloat(e.target.value) || 0).toFixed(2) }))}
                        className="w-36 rounded border border-[#d8cbb4] pl-5 pr-2 py-1 text-sm text-right outline-none focus:border-[#c9a36a]" />
                    </div>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-[#7a6e5c]">Deposit (50%)</span>
                    <span className="font-semibold text-[#2a2018]">{fmt(revenue / 2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-[#7a6e5c]">Amount paid</span>
                    <div className="relative">
                      <span className="absolute left-2 top-2 text-[#9a8d78] text-sm">$</span>
                      <input type="number" step="0.01"
                        value={(bookingEdits as any).amount_paid ?? booking.amount_paid ?? 0}
                        onChange={e => setBookingEdits(v => ({ ...v, amount_paid: parseFloat(e.target.value) || 0 }))}
                        className="w-32 rounded border border-[#d8cbb4] pl-5 pr-2 py-1 text-sm text-right outline-none focus:border-[#c9a36a]" />
                    </div>
                  </div>
                  <div className="flex justify-between text-sm border-t border-[#e0d4c0] pt-2">
                    <span className="text-[#7a6e5c]">Balance due</span>
                    <span className={`font-bold text-lg ${revenue - ((bookingEdits as any).amount_paid ?? booking.amount_paid ?? 0) <= 0 ? 'text-green-700' : 'text-[#c9a36a]'}`}>
                      {revenue - ((bookingEdits as any).amount_paid ?? booking.amount_paid ?? 0) <= 0 ? '✓ Paid in full' : fmt(revenue - ((bookingEdits as any).amount_paid ?? booking.amount_paid ?? 0))}
                    </span>
                  </div>
                  <label className="flex items-center gap-2 text-sm cursor-pointer pt-1">
                    <input type="checkbox" checked={checklist.deposit_received}
                      onChange={e => setWithAutoStatus({ deposit_received: e.target.checked })} />
                    Deposit received ✓
                  </label>
                </div>

                <h3 className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold">Proposal</h3>
                <div className="space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input type="checkbox" checked={checklist.proposal_sent}
                      onChange={e => set({ proposal_sent: e.target.checked })} />
                    Proposal sent
                  </label>
                  {checklist.proposal_sent && (
                    <input type="date" value={checklist.proposal_sent_date}
                      onChange={e => set({ proposal_sent_date: e.target.value })}
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  )}
                  <input value={checklist.proposal_amount}
                    onChange={e => set({ proposal_amount: e.target.value })}
                    placeholder="Proposal amount (e.g. $5,500)"
                    className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  <textarea value={checklist.proposal_notes}
                    onChange={e => set({ proposal_notes: e.target.value })}
                    placeholder="Proposal notes — what's included, special terms…"
                    rows={4}
                    className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a] resize-none" />
                  {checklist.proposal_file_url ? (
                    <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                      <a href={checklist.proposal_file_url} target="_blank" rel="noopener noreferrer"
                        className="text-sm text-green-700 font-medium hover:underline flex-1 truncate">
                        View uploaded proposal →
                      </a>
                      <button onClick={() => set({ proposal_file_url: '' })}
                        className="text-red-400 hover:text-red-600 text-lg leading-none">×</button>
                    </div>
                  ) : (
                    <label className="flex items-center gap-2 rounded-lg border border-dashed border-[#d8cbb4] px-3 py-2.5 cursor-pointer hover:border-[#c9a36a] hover:bg-[#fdf6ec] transition-colors">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9a8d78" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                      <span className="text-sm text-[#7a6e5c]">Upload proposal PDF</span>
                      <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden"
                        onChange={async e => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const ext = file.name.split('.').pop() || 'pdf';
                          const path = `proposals/${booking.id}-${Date.now()}.${ext}`;
                          const { error } = await supabase.storage.from('hat-bar-images').upload(path, file, { cacheControl: '3600', upsert: true });
                          if (error) { flash('err', 'Upload failed.'); return; }
                          const url = supabase.storage.from('hat-bar-images').getPublicUrl(path).data.publicUrl;
                          set({ proposal_file_url: url });
                          flash('ok', 'Proposal uploaded! Click Save to store.');
                        }} />
                    </label>
                  )}
                  <button onClick={generateProposal}
                    className="w-full rounded-full bg-[#2a2018] hover:bg-[#3a2e22] text-[#f3ead9] font-semibold py-2.5 text-sm">
                    Generate proposal PDF
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* FINANCIALS */}
          {tab === 'financials' && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="bg-[#f6efe4] rounded-xl p-4">
                  <p className="text-xs text-[#9a8d78] uppercase tracking-wider">Revenue</p>
                  <p className="font-serif text-2xl text-[#2a2018]">{fmt(revenue)}</p>
                </div>
                <div className="bg-[#f6efe4] rounded-xl p-4">
                  <p className="text-xs text-[#9a8d78] uppercase tracking-wider">Total costs</p>
                  <p className="font-serif text-2xl text-[#2a2018]">{fmt(totalCosts)}</p>
                </div>
                <div className={`rounded-xl p-4 ${netProfit >= 0 ? 'bg-green-50' : 'bg-red-50'}`}>
                  <p className="text-xs text-[#9a8d78] uppercase tracking-wider">Net profit</p>
                  <p className={`font-serif text-2xl ${netProfit >= 0 ? 'text-green-700' : 'text-red-600'}`}>{fmt(netProfit)}</p>
                </div>
              </div>

              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#f3ead9] text-[#5b5043] text-left">
                    <th className="px-4 py-2">Cost item</th>
                    <th className="px-4 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-[#e0d4c0]">
                    <td className="px-4 py-2">Staff ({checklist.staff.length} people × {booking.hours || 3} hrs)</td>
                    <td className="px-4 py-2 text-right">{fmt(staffTotal)}</td>
                  </tr>
                  <tr className="border-b border-[#e0d4c0]">
                    <td className="px-4 py-2">
                      Hat revenue
                      <span className="text-xs text-[#9a8d78] ml-1">(${booking.hat_price_per_guest || 0}/guest × {booking.guests || 0})</span>
                    </td>
                    <td className="px-4 py-2 text-right font-medium text-green-700">{fmt(autoHatRevenue)}</td>
                  </tr>
                  <tr className="border-b border-[#e0d4c0]">
                    <td className="px-4 py-2">
                      Hat cost (wholesale)
                      {autoHatCost > 0 && (
                        <span className="text-xs text-[#9a8d78] ml-1">(${booking.hat_wholesale_cost}/hat × {booking.guests || 0})</span>
                      )}
                    </td>
                    <td className="px-4 py-2 text-right font-medium">
                      {autoHatCost > 0 ? fmt(autoHatCost) : (
                        <span className="text-xs text-[#9a8d78]">Set wholesale cost in Hats tab →</span>
                      )}
                    </td>
                  </tr>
                  {autoHatRevenue > 0 && autoHatCost > 0 && (
                    <tr className="border-b border-[#e0d4c0] bg-[#f6efe4]">
                      <td className="px-4 py-2 text-[#7a6e5c]">Hat margin</td>
                      <td className="px-4 py-2 text-right font-medium text-[#c9a36a]">{fmt(autoHatRevenue - autoHatCost)}</td>
                    </tr>
                  )}
                  <tr className="border-b border-[#e0d4c0]">
                    <td className="px-4 py-2">Hat bar items</td>
                    <td className="px-4 py-2 text-right">{fmt(hatBarTotal)}</td>
                  </tr>
                  <tr className="border-b border-[#e0d4c0]">
                    <td className="px-4 py-2">Merchandise</td>
                    <td className="px-4 py-2 text-right">{fmt(mercTotal)}</td>
                  </tr>
                  <tr className="border-b border-[#e0d4c0]">
                    <td className="px-4 py-2">Shipping</td>
                    <td className="px-4 py-2 text-right">{fmt(shipTotal)}</td>
                  </tr>
                  <tr className="border-b border-[#e0d4c0]">
                    <td className="px-4 py-2">Hotel</td>
                    <td className="px-4 py-2 text-right">{fmt(hotelTotal)}</td>
                  </tr>
                  <tr className="border-b border-[#e0d4c0]">
                    <td className="px-4 py-2">
                      Mileage ({checklist.mileage} mi × ${checklist.mileage_rate}/mi)
                    </td>
                    <td className="px-4 py-2 text-right">{fmt(mileageTotal)}</td>
                  </tr>
                  <tr className="border-b border-[#e0d4c0]">
                    <td className="px-4 py-2">Travel <span className="text-xs text-[#9a8d78]">(enter in Logistics tab)</span></td>
                    <td className="px-4 py-2 text-right font-medium">{checklist.travel_cost > 0 ? fmt(checklist.travel_cost) : <span className="text-[#9a8d78] text-xs">Enter in Logistics tab →</span>}</td>
                  </tr>
                  <tr className="border-b border-[#e0d4c0]">
                    <td className="px-4 py-2">Other expenses</td>
                    <td className="px-4 py-2 text-right">{fmt(otherTotal)}</td>
                  </tr>
                  <tr className="bg-[#f3ead9] font-bold">
                    <td className="px-4 py-3">Total costs</td>
                    <td className="px-4 py-3 text-right">{fmt(totalCosts)}</td>
                  </tr>
                  <tr className="bg-green-50">
                    <td className="px-4 py-3 font-bold text-green-800">Net profit</td>
                    <td className={`px-4 py-3 text-right font-bold text-lg ${netProfit >= 0 ? 'text-green-700' : 'text-red-600'}`}>{fmt(netProfit)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}

          {/* STAFF */}
          {tab === 'staff' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium text-[#2a2018]">Staff for {booking.hours || 3} hours</h3>
                  <p className="text-sm text-[#7a6e5c]">Total staff cost: <strong>{fmt(staffTotal)}</strong></p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => setShowRoster(true)}
                    className="rounded-full bg-[#c9a36a] hover:bg-[#b8915a] text-[#2a2018] text-sm px-4 py-2 font-semibold">
                    + From roster
                  </button>
                  <button onClick={() => set({ staff: [...checklist.staff, { name: '', role: '', rate: 0, hours: booking.hours || 3, confirmed: false }] })}
                    className="rounded-full border border-[#d8cbb4] text-[#5b5043] text-sm px-4 py-2 hover:bg-[#f6efe4]">
                    + Add manually
                  </button>
                </div>
              </div>

              {/* Roster picker modal */}
              {showRoster && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                  <div className="absolute inset-0 bg-black/60" onClick={() => setShowRoster(false)} />
                  <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[80vh] overflow-y-auto p-6">
                    <h3 className="font-serif text-xl text-[#2a2018] mb-4">Select from roster</h3>
                    {roster.length === 0 ? (
                      <p className="text-[#7a6e5c] text-sm">No staff in roster. Add staff at <strong>/maddhattery-admin/staff</strong></p>
                    ) : (
                      <div className="space-y-2">
                        {roster.filter(r => !checklist.staff.some(s => s.name === r.name)).map(r => (
                          <div key={r.id} className="flex items-center justify-between p-3 rounded-xl border border-[#e0d4c0] hover:bg-[#f6efe4]">
                            <div>
                              <p className="font-medium text-[#2a2018]">{r.name}</p>
                              <p className="text-xs text-[#7a6e5c]">
                                {r.role && `${r.role} · `}{r.location && `${r.location} · `}
                                {r.default_rate > 0 ? `$${r.default_rate}/hr` : 'Rate TBD'}
                              </p>
                            </div>
                            <button onClick={() => {
                              set({ staff: [...checklist.staff, { name: r.name, role: r.role || '', rate: r.default_rate, hours: booking.hours || 3, confirmed: false }] });
                              setShowRoster(false);
                            }} className="rounded-full bg-[#c9a36a] text-[#2a2018] text-sm px-4 py-1.5 font-medium hover:bg-[#b8915a]">
                              Add
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <button onClick={() => setShowRoster(false)}
                      className="mt-4 w-full rounded-full border border-[#d8cbb4] text-[#5b5043] py-2.5 text-sm hover:bg-[#f6efe4]">
                      Close
                    </button>
                  </div>
                </div>
              )}

              {checklist.staff.length === 0 ? (
                <div className="bg-[#f6efe4] rounded-xl p-8 text-center text-[#7a6e5c]">No staff added yet. Click <strong>+ From roster</strong> to get started!</div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-[1fr_1fr_100px_80px_80px_32px_32px] gap-2 text-xs text-[#9a8d78] font-semibold px-1">
                    <span>Name</span><span>Role</span><span>Rate/hr</span><span>Hours</span><span>Total</span><span>✓</span><span></span>
                  </div>
                  {checklist.staff.map((m, i) => (
                    <div key={i} className={`grid grid-cols-[1fr_1fr_100px_80px_80px_32px_32px] gap-2 items-center p-2 rounded-lg ${m.confirmed ? 'bg-green-50' : 'bg-white border border-[#e0d4c0]'}`}>
                      <input value={m.name} onChange={e => { const s = [...checklist.staff]; s[i] = { ...s[i], name: e.target.value }; set({ staff: s }); }}
                        placeholder="Name"
                        className="rounded border border-[#d8cbb4] px-2 py-1.5 text-sm outline-none focus:border-[#c9a36a]" />
                      <input value={m.role} onChange={e => { const s = [...checklist.staff]; s[i] = { ...s[i], role: e.target.value }; set({ staff: s }); }}
                        placeholder="Role"
                        className="rounded border border-[#d8cbb4] px-2 py-1.5 text-sm outline-none focus:border-[#c9a36a]" />
                      <div className="relative">
                        <span className="absolute left-2 top-1.5 text-[#9a8d78] text-sm">$</span>
                        <input type="number" step="0.01" value={m.rate || ''}
                          onChange={e => { const s = [...checklist.staff]; s[i] = { ...s[i], rate: parseFloat(e.target.value) || 0 }; set({ staff: s }); }}
                          placeholder="0"
                          className="w-full rounded border border-[#d8cbb4] pl-5 pr-2 py-1.5 text-sm outline-none focus:border-[#c9a36a]" />
                      </div>
                      <input type="number" min={1} max={24} value={(m as any).hours || booking.hours || 3}
                        onChange={e => { const s = [...checklist.staff]; s[i] = { ...s[i], hours: parseInt(e.target.value) || 3 } as any; set({ staff: s }); }}
                        className="rounded border border-[#d8cbb4] px-2 py-1.5 text-sm outline-none focus:border-[#c9a36a] text-center" />
                      <div className="text-sm text-[#5b5043] text-right font-medium">
                        {fmt(m.rate * ((m as any).hours || booking.hours || 3))}
                      </div>
                      <input type="checkbox" checked={m.confirmed}
                        onChange={e => { const s = [...checklist.staff]; s[i] = { ...s[i], confirmed: e.target.checked }; set({ staff: s }); }}
                        title="Confirmed" className="w-4 h-4" />
                      <button onClick={() => { const s = checklist.staff.filter((_, idx) => idx !== i); set({ staff: s }); }}
                        className="text-red-400 hover:text-red-600 text-lg leading-none">×</button>
                    </div>
                  ))}
                  <div className="flex justify-between pt-2 border-t border-[#e0d4c0]">
                    <p className="text-xs text-[#9a8d78]">
                      {checklist.staff.filter(s => s.confirmed).length}/{checklist.staff.length} confirmed
                    </p>
                    <p className="text-sm font-bold text-[#2a2018]">Total: {fmt(staffTotal)}</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* HATS & HAT BAR */}
          {tab === 'hats' && (
            <div className="space-y-6">
              {/* Hat sizes */}
              <div>
                <h3 className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold mb-3">Hat sizes needed</h3>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mb-3">
                  {Object.entries(checklist.hat_sizes).map(([size, qty]) => (
                    <div key={size} className="text-center">
                      <label className="block text-xs text-[#7a6e5c] mb-1">{size}</label>
                      <input type="number" min={0} value={qty}
                        onChange={e => set({ hat_sizes: { ...checklist.hat_sizes, [size]: parseInt(e.target.value) || 0 } })}
                        className="w-full rounded-lg border border-[#d8cbb4] px-2 py-2 text-center text-sm outline-none focus:border-[#c9a36a]" />
                    </div>
                  ))}
                </div>
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={checklist.xl_xxl_included}
                    onChange={e => set({ xl_xxl_included: e.target.checked })} />
                  XL and XXL included in order ✓
                </label>
                <div className="flex gap-3 mt-3">
                  <div className="flex-1">
                    <label className="block text-xs text-[#7a6e5c] mb-1">Order date</label>
                    <input type="date" value={checklist.hats_order_date}
                      onChange={e => set({ hats_order_date: e.target.value })}
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs text-[#7a6e5c] mb-1">Needed by (4-5 wk lead time)</label>
                    <input type="date" value={checklist.hats_needed_by}
                      onChange={e => set({ hats_needed_by: e.target.value })}
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs text-[#7a6e5c] mb-1">
                      Retail price/guest
                      <span className="text-[#9a8d78] font-normal ml-1">(from quote)</span>
                    </label>
                    <input type="number" step="0.01" value={booking.hat_price_per_guest || ''}
                      readOnly
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm bg-[#f6efe4] text-[#5b5043]" />
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs text-[#7a6e5c] mb-1">
                      Wholesale cost/hat
                      {(booking.hat_wholesale_cost || 0) > 0 && (
                        <span className="text-[#c9a36a] ml-1">Total: {fmt((booking.hat_wholesale_cost || 0) * (booking.guests || 0))}</span>
                      )}
                    </label>
                      <input type="number" step="0.01" value={(bookingEdits as any).hat_wholesale_cost || ''}
                      onChange={e => setBookingEdits(v => ({ ...v, hat_wholesale_cost: parseFloat(e.target.value) || 0 }))}
                      placeholder="What you pay per hat"
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm cursor-pointer mt-2">
                  <input type="checkbox" checked={checklist.hats_ordered}
                    onChange={e => set({ hats_ordered: e.target.checked })} />
                  Hats ordered ✓
                </label>
              </div>

              {/* Hat bar package */}
              <div>
                <h3 className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold mb-3">Hat bar package</h3>
                <div className="flex gap-3 mb-4">
                  {HAT_BAR_PACKAGES.map(p => (
                    <button key={p.id} onClick={() => set({ hat_bar_package: p.id, hat_bar_items: p.defaultItems })}
                      className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${checklist.hat_bar_package === p.id ? 'bg-[#c9a36a] text-[#2a2018]' : 'border border-[#d8cbb4] text-[#5b5043] hover:border-[#c9a36a]'}`}>
                      {p.label}
                    </button>
                  ))}
                  <button onClick={() => set({ hat_bar_package: 'custom' })}
                    className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${checklist.hat_bar_package === 'custom' ? 'bg-[#c9a36a] text-[#2a2018]' : 'border border-[#d8cbb4] text-[#5b5043] hover:border-[#c9a36a]'}`}>
                    Custom
                  </button>
                </div>

                {/* Hat bar items table */}
                <div className="bg-[#f6efe4] rounded-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-[#2a2018] text-[#f3ead9]">
                        <th className="px-3 py-2 text-left">Item</th>
                        <th className="px-3 py-2 text-center">Unit</th>
                        <th className="px-3 py-2 text-center">Qty</th>
                        <th className="px-3 py-2 text-right">Cost ea.</th>
                        <th className="px-3 py-2 text-right">Total</th>
                        <th className="px-3 py-2 text-center">Ordered</th>
                        <th className="px-3 py-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {checklist.hat_bar_items.map((item, i) => (
                        <tr key={i} className="border-b border-[#e0d4c0]">
                          <td className="px-3 py-2">
                            <input value={item.item} onChange={e => { const items = [...checklist.hat_bar_items]; items[i] = { ...items[i], item: e.target.value }; set({ hat_bar_items: items }); }}
                              className="w-full bg-transparent outline-none text-sm" />
                          </td>
                          <td className="px-3 py-2">
                            <input value={item.unit} onChange={e => { const items = [...checklist.hat_bar_items]; items[i] = { ...items[i], unit: e.target.value }; set({ hat_bar_items: items }); }}
                              className="w-full bg-transparent outline-none text-sm text-center" />
                          </td>
                          <td className="px-3 py-2">
                            <input type="number" min={0} value={item.qty} onChange={e => { const items = [...checklist.hat_bar_items]; items[i] = { ...items[i], qty: parseInt(e.target.value) || 0 }; set({ hat_bar_items: items }); }}
                              className="w-16 bg-transparent outline-none text-sm text-center border border-[#d8cbb4] rounded px-1" />
                          </td>
                          <td className="px-3 py-2">
                            <input type="number" step="0.01" value={item.cost} onChange={e => { const items = [...checklist.hat_bar_items]; items[i] = { ...items[i], cost: parseFloat(e.target.value) || 0 }; set({ hat_bar_items: items }); }}
                              className="w-20 bg-transparent outline-none text-sm text-right border border-[#d8cbb4] rounded px-1" />
                          </td>
                          <td className="px-3 py-2 text-right font-medium">{fmt(item.cost * item.qty)}</td>
                          <td className="px-3 py-2 text-center">
                            <input type="checkbox" checked={item.ordered} onChange={e => { const items = [...checklist.hat_bar_items]; items[i] = { ...items[i], ordered: e.target.checked }; set({ hat_bar_items: items }); }} />
                          </td>
                          <td className="px-3 py-2">
                            <button onClick={() => set({ hat_bar_items: checklist.hat_bar_items.filter((_, idx) => idx !== i) })}
                              className="text-red-400 hover:text-red-600">×</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#f3ead9]">
                        <td colSpan={4} className="px-3 py-2 font-bold text-[#2a2018]">Total hat bar items</td>
                        <td className="px-3 py-2 text-right font-bold">{fmt(hatBarTotal)}</td>
                        <td colSpan={2}></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <button onClick={() => set({ hat_bar_items: [...checklist.hat_bar_items, { item: '', unit: 'each', qty: 0, cost: 0, ordered: false, notes: '' }] })}
                  className="mt-2 text-sm text-[#c9a36a] hover:underline">+ Add item</button>
              </div>
            </div>
          )}

          {/* LOGISTICS */}
          {tab === 'logistics' && (
            <div className="space-y-6">
              {/* Venue */}
              <div>
                <h3 className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold mb-3">Venue</h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#7a6e5c] mb-1">Venue type</label>
                    <select value={checklist.venue_type} onChange={e => set({ venue_type: e.target.value })}
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]">
                      <option value="indoor">Indoor</option>
                      <option value="outdoor">Outdoor</option>
                      <option value="both">Indoor + Outdoor</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-2 justify-end pb-1">
                    <label className="flex items-center gap-2 text-sm cursor-pointer">
                      <input type="checkbox" checked={checklist.trailer_needed}
                        onChange={e => set({ trailer_needed: e.target.checked })} />
                      Horse trailer needed
                    </label>
                    {checklist.trailer_needed && (
                      <label className="flex items-center gap-2 text-sm cursor-pointer ml-4">
                        <input type="checkbox" checked={checklist.trailer_confirmed}
                          onChange={e => set({ trailer_confirmed: e.target.checked })} />
                        Trailer confirmed ✓
                      </label>
                    )}
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-[#7a6e5c] mb-1">Venue notes</label>
                    <textarea value={checklist.venue_notes} onChange={e => set({ venue_notes: e.target.value })}
                      rows={2} placeholder="Parking, setup area, load-in time…"
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a] resize-none" />
                  </div>
                </div>
              </div>

              {/* Hotel */}
              <div>
                <h3 className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold mb-3">Hotel</h3>
                <label className="flex items-center gap-2 text-sm cursor-pointer mb-3">
                  <input type="checkbox" checked={checklist.hotel_needed}
                    onChange={e => set({ hotel_needed: e.target.checked })} />
                  Hotel needed
                </label>
                {checklist.hotel_needed && (
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input value={checklist.hotel_name} onChange={e => set({ hotel_name: e.target.value })}
                      placeholder="Hotel name"
                      className="rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-xs text-[#7a6e5c] mb-1">Nights</label>
                        <input type="number" min={0} value={checklist.hotel_nights}
                          onChange={e => set({ hotel_nights: parseInt(e.target.value) || 0 })}
                          className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                      </div>
                      <div>
                        <label className="block text-xs text-[#7a6e5c] mb-1">Rooms</label>
                        <input type="number" min={0} value={checklist.hotel_rooms}
                          onChange={e => set({ hotel_rooms: parseInt(e.target.value) || 0 })}
                          className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                      </div>
                      <div>
                        <label className="block text-xs text-[#7a6e5c] mb-1">$/night</label>
                        <input type="number" step="0.01" value={checklist.hotel_cost_per_night}
                          onChange={e => set({ hotel_cost_per_night: parseFloat(e.target.value) || 0 })}
                          className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                      </div>
                    </div>
                    <div className="sm:col-span-2 flex items-center justify-between">
                      <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <input type="checkbox" checked={checklist.hotel_booked}
                          onChange={e => set({ hotel_booked: e.target.checked })} />
                        Hotel booked ✓
                      </label>
                      <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <input type="checkbox" checked={(checklist as any).hotel_client_paid || false}
                          onChange={e => set({ ...checklist, hotel_client_paid: e.target.checked } as any)} />
                        Paid by client
                      </label>
                      <p className="text-sm font-semibold text-[#2a2018]">Hotel total: {fmt(hotelTotal)}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Mileage */}
              <div>
                <h3 className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold mb-3">Mileage & travel</h3>
                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-[#7a6e5c] mb-1">Miles</label>
                    <input type="number" step="0.1" value={checklist.mileage || ''}
                      onChange={e => set({ mileage: parseFloat(e.target.value) || 0 })}
                      placeholder="0"
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  </div>
                  <div>
                    <label className="block text-xs text-[#7a6e5c] mb-1">Rate per mile ($)</label>
                    <input type="number" step="0.01" value={checklist.mileage_rate}
                      onChange={e => set({ mileage_rate: parseFloat(e.target.value) || 0.67 })}
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  </div>
                  <div className="flex items-end pb-1">
                    <p className="text-sm font-semibold text-[#2a2018]">Mileage cost: {fmt(mileageTotal)}</p>
                  </div>
                </div>
              </div>

              {/* Shipping */}
              <div>
                <h3 className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold mb-3">Shipping</h3>
                {checklist.shipping_items.map((item, i) => (
                  <div key={i} className="grid grid-cols-[1fr_1fr_100px_40px] gap-2 mb-2">
                    <input value={item.item} onChange={e => { const s = [...checklist.shipping_items]; s[i] = { ...s[i], item: e.target.value }; set({ shipping_items: s }); }}
                      placeholder="Item description"
                      className="rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                    <input value={item.carrier} onChange={e => { const s = [...checklist.shipping_items]; s[i] = { ...s[i], carrier: e.target.value }; set({ shipping_items: s }); }}
                      placeholder="Carrier / tracking"
                      className="rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                    <input type="number" step="0.01" value={item.cost || ''} onChange={e => { const s = [...checklist.shipping_items]; s[i] = { ...s[i], cost: parseFloat(e.target.value) || 0 }; set({ shipping_items: s }); }}
                      placeholder="$"
                      className="rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                    <button onClick={() => set({ shipping_items: checklist.shipping_items.filter((_, idx) => idx !== i) })}
                      className="text-red-400 hover:text-red-600 text-lg">×</button>
                  </div>
                ))}
                <button onClick={() => set({ shipping_items: [...checklist.shipping_items, { item: '', cost: 0, carrier: '', tracking: '' }] })}
                  className="text-sm text-[#c9a36a] hover:underline">+ Add shipping item</button>
                {checklist.shipping_items.length > 0 && (
                  <p className="text-sm font-semibold text-[#2a2018] mt-2">Shipping total: {fmt(shipTotal)}</p>
                )}
              </div>

              {/* Other expenses */}
              <div>
                <h3 className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold mb-3">Other expenses</h3>
                {checklist.other_expenses.map((exp, i) => (
                  <div key={i} className="grid grid-cols-[1fr_1fr_100px_40px] gap-2 mb-2">
                    <input value={exp.label} onChange={e => { const o = [...checklist.other_expenses]; o[i] = { ...o[i], label: e.target.value }; set({ other_expenses: o }); }}
                      placeholder="Description (e.g. Parking)"
                      className="rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                    <input value={exp.notes} onChange={e => { const o = [...checklist.other_expenses]; o[i] = { ...o[i], notes: e.target.value }; set({ other_expenses: o }); }}
                      placeholder="Notes"
                      className="rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                    <input type="number" step="0.01" value={exp.amount || ''} onChange={e => { const o = [...checklist.other_expenses]; o[i] = { ...o[i], amount: parseFloat(e.target.value) || 0 }; set({ other_expenses: o }); }}
                      placeholder="$"
                      className="rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                    <button onClick={() => set({ other_expenses: checklist.other_expenses.filter((_, idx) => idx !== i) })}
                      className="text-red-400 hover:text-red-600 text-lg">×</button>
                  </div>
                ))}
                <button onClick={() => set({ other_expenses: [...checklist.other_expenses, { label: '', amount: 0, notes: '' }] })}
                  className="text-sm text-[#c9a36a] hover:underline">+ Add expense</button>
              </div>

              {/* Merchandise */}
              <div>
                <h3 className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold mb-3">Merchandise</h3>
                {checklist.merchandise_items.map((item, i) => (
                  <div key={i} className="grid grid-cols-[1fr_80px_100px_80px_40px] gap-2 mb-2 items-center">
                    <input value={item.item} onChange={e => { const m = [...checklist.merchandise_items]; m[i] = { ...m[i], item: e.target.value }; set({ merchandise_items: m }); }}
                      placeholder="Item"
                      className="rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                    <input type="number" min={0} value={item.qty} onChange={e => { const m = [...checklist.merchandise_items]; m[i] = { ...m[i], qty: parseInt(e.target.value) || 0 }; set({ merchandise_items: m }); }}
                      placeholder="Qty"
                      className="rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a] text-center" />
                    <input type="number" step="0.01" value={item.cost || ''} onChange={e => { const m = [...checklist.merchandise_items]; m[i] = { ...m[i], cost: parseFloat(e.target.value) || 0 }; set({ merchandise_items: m }); }}
                      placeholder="Cost ea."
                      className="rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                    <label className="flex items-center gap-1 text-xs cursor-pointer">
                      <input type="checkbox" checked={item.ordered} onChange={e => { const m = [...checklist.merchandise_items]; m[i] = { ...m[i], ordered: e.target.checked }; set({ merchandise_items: m }); }} />
                      Ordered
                    </label>
                    <button onClick={() => set({ merchandise_items: checklist.merchandise_items.filter((_, idx) => idx !== i) })}
                      className="text-red-400 hover:text-red-600 text-lg">×</button>
                  </div>
                ))}
                <button onClick={() => set({ merchandise_items: [...checklist.merchandise_items, { item: '', qty: 0, cost: 0, ordered: false, notes: '' }] })}
                  className="text-sm text-[#c9a36a] hover:underline">+ Add merchandise item</button>
              </div>
            </div>
          )}

          {/* CHECKLIST */}
          {tab === 'checklist' && (
            <div className="space-y-3">
              <p className="text-sm text-[#7a6e5c]">Track all action items for this event.</p>
              {[
                { key: 'agreement_signed', label: 'Signed service agreement', note: checklist.agreement_signed_date ? `Signed ${fmtDate(checklist.agreement_signed_date)}` : '', checked: checklist.agreement_signed },
                { key: 'proposal_sent', label: 'Proposal sent to client', note: checklist.proposal_sent_date ? `Sent ${fmtDate(checklist.proposal_sent_date)}` : '', checked: checklist.proposal_sent },
                { key: 'hats_ordered', label: `Hats ordered (4-5 week lead time)`, note: checklist.hats_needed_by ? `Needed by ${fmtDate(checklist.hats_needed_by)}` : '⚠ Set needed-by date in Hats tab', checked: checklist.hats_ordered },
                { key: 'xl_xxl_included', label: 'XL and XXL sizes included in hat order', note: '', checked: checklist.xl_xxl_included },
                { key: 'trailer_confirmed', label: 'Horse trailer confirmed', note: !checklist.trailer_needed ? 'Mark trailer needed in Logistics tab if required' : '', checked: !checklist.trailer_needed ? false : checklist.trailer_confirmed, skip: !checklist.trailer_needed },
                { key: 'hotel_booked', label: 'Hotel booked', note: !checklist.hotel_needed ? 'Mark hotel needed in Logistics tab if required' : (checklist.hotel_name || ''), checked: !checklist.hotel_needed ? false : checklist.hotel_booked, skip: !checklist.hotel_needed },
              ].filter(item => !('skip' in item && item.skip)).map(item => (
                <div key={item.key} className={`flex items-center gap-3 p-4 rounded-xl border ${item.checked ? 'bg-green-50 border-green-200' : 'bg-white border-[#e0d4c0]'}`}>
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 ${item.checked ? 'bg-green-500' : 'border-2 border-[#d8cbb4]'}`}>
                    {item.checked && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3"><path d="M20 6L9 17l-5-5" /></svg>}
                  </div>
                  <div className="flex-1">
                    <p className={`text-sm font-medium ${item.checked ? 'text-green-800 line-through' : 'text-[#2a2018]'}`}>{item.label}</p>
                    {item.note && <p className="text-xs text-[#9a8d78]">{item.note}</p>}
                  </div>
                </div>
              ))}

              {/* Hat bar items checklist */}
              {checklist.hat_bar_items.length > 0 && (
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold mt-4 mb-2">Hat bar items</p>
                  {checklist.hat_bar_items.map((item, i) => (
                    <div key={i} className={`flex items-center gap-3 p-3 rounded-xl border mb-2 ${item.ordered ? 'bg-green-50 border-green-200' : 'bg-white border-[#e0d4c0]'}`}>
                      <input type="checkbox" checked={item.ordered}
                        onChange={e => { const items = [...checklist.hat_bar_items]; items[i] = { ...items[i], ordered: e.target.checked }; set({ hat_bar_items: items }); }} />
                      <p className={`text-sm flex-1 ${item.ordered ? 'line-through text-[#9a8d78]' : 'text-[#2a2018]'}`}>
                        {item.item} — {item.qty} {item.unit}
                        {item.cost > 0 ? ` (${fmt(item.cost * item.qty)})` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {/* Merchandise checklist */}
              {checklist.merchandise_items.length > 0 && (
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold mt-4 mb-2">Merchandise</p>
                  {checklist.merchandise_items.map((item, i) => (
                    <div key={i} className={`flex items-center gap-3 p-3 rounded-xl border mb-2 ${item.ordered ? 'bg-green-50 border-green-200' : 'bg-white border-[#e0d4c0]'}`}>
                      <input type="checkbox" checked={item.ordered}
                        onChange={e => { const m = [...checklist.merchandise_items]; m[i] = { ...m[i], ordered: e.target.checked }; set({ merchandise_items: m }); }} />
                      <p className={`text-sm flex-1 ${item.ordered ? 'line-through text-[#9a8d78]' : 'text-[#2a2018]'}`}>
                        {item.item} × {item.qty} {item.cost > 0 ? `(${fmt(item.cost * item.qty)})` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TASKS */}
          {tab === 'tasks' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium text-[#2a2018]">Task list</h3>
                  <p className="text-sm text-[#7a6e5c]">
                    {checklist.tasks.filter(t => t.completed).length} of {checklist.tasks.length} completed
                    {' · '}Auto-updates as you complete checklist items
                  </p>
                </div>
                <button onClick={() => {
                  const newTask: Task = { id: `manual-${Date.now()}`, label: 'New task', category: 'custom', due_date: '', completed: false, completed_date: '', assigned_to: '', auto_generated: false };
                  set({ tasks: [...checklist.tasks, newTask] });
                }} className="rounded-full bg-[#2a2018] text-[#f3ead9] text-sm px-4 py-2 hover:bg-[#3a2e22]">
                  + Add task
                </button>
              </div>

              {/* Group by category */}
              {['consultation', 'quote', 'proposal', 'follow_up', 'agreement', 'payment', 'hats', 'merchandise', 'staff', 'venue', 'hotel', 'prep', 'testimonial', 'custom'].map(cat => {
                const catTasks = checklist.tasks.filter(t => t.category === cat);
                if (catTasks.length === 0) return null;
                const catLabels: Record<string, string> = {
                  consultation: 'Consultation', quote: 'Quote', proposal: 'Proposal',
                  follow_up: 'Follow up', agreement: 'Agreement', payment: 'Payment',
                  hats: 'Hats', merchandise: 'Merchandise', staff: 'Staff',
                  venue: 'Venue', hotel: 'Hotel', prep: 'Prep', testimonial: 'Testimonial', custom: 'Custom'
                };
                return (
                  <div key={cat}>
                    <p className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold mb-2">{catLabels[cat]}</p>
                    <div className="space-y-2">
                      {catTasks.map((task, i) => (
                        <div key={task.id} className={`flex items-start gap-3 p-3 rounded-xl border ${task.completed ? 'bg-green-50 border-green-200' : 'bg-white border-[#e0d4c0]'}`}>
                          <input type="checkbox" checked={task.completed}
                            onChange={e => {
                              const newTasks = checklist.tasks.map(t => t.id === task.id ? { ...t, completed: e.target.checked, completed_date: e.target.checked ? new Date().toISOString().split('T')[0] : '' } : t);
                              set({ tasks: newTasks });
                            }}
                            className="mt-0.5" />
                          <div className="flex-1">
                            {task.auto_generated ? (
                              <p className={`text-sm font-medium ${task.completed ? 'text-green-800 line-through' : 'text-[#2a2018]'}`}>{task.label}</p>
                            ) : (
                              <input value={task.label} onChange={e => {
                                const newTasks = checklist.tasks.map(t => t.id === task.id ? { ...t, label: e.target.value } : t);
                                set({ tasks: newTasks });
                              }} className={`w-full bg-transparent text-sm font-medium outline-none ${task.completed ? 'text-green-800 line-through' : 'text-[#2a2018]'}`} />
                            )}
                            <div className="flex gap-3 mt-1 flex-wrap">
                              {task.due_date && (
                                <span className="text-xs text-[#9a8d78]">
                                  Due {new Date(task.due_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                </span>
                              )}
                              {!task.auto_generated && (
                                <input type="date" value={task.due_date}
                                  onChange={e => {
                                    const newTasks = checklist.tasks.map(t => t.id === task.id ? { ...t, due_date: e.target.value } : t);
                                    set({ tasks: newTasks });
                                  }}
                                  className="text-xs border border-[#d8cbb4] rounded px-2 py-0.5 outline-none" />
                              )}
                              {!task.auto_generated && (
                                <input value={task.assigned_to} onChange={e => {
                                  const newTasks = checklist.tasks.map(t => t.id === task.id ? { ...t, assigned_to: e.target.value } : t);
                                  set({ tasks: newTasks });
                                }} placeholder="Assign to…"
                                  className="text-xs border border-[#d8cbb4] rounded px-2 py-0.5 outline-none bg-transparent w-24" />
                              )}
                              {task.auto_generated && task.assigned_to && (
                                <span className="text-xs bg-[#f3ead9] text-[#5b5043] rounded-full px-2 py-0.5">👤 {task.assigned_to}</span>
                              )}
                              {!task.auto_generated && (
                                <button onClick={() => set({ tasks: checklist.tasks.filter(t => t.id !== task.id) })}
                                  className="text-xs text-red-400 hover:text-red-600">Remove</button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

              {/* Task notes */}
              <div className="border-t border-[#e0d4c0] pt-4">
                <p className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold mb-2">Event notes</p>
                <textarea value={(checklist as any).task_notes || ''} 
                  onChange={e => set({ task_notes: e.target.value } as any)}
                  rows={4} placeholder="Internal notes for this event — anything the team needs to know…"
                  className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a] resize-none" />
              </div>

              {/* Follow up section */}
              <div className="border-t border-[#e0d4c0] pt-4">
                <p className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold mb-2">Follow up reminder</p>
                <div className="flex gap-3">
                  <div className="flex-1">
                    <label className="block text-xs text-[#7a6e5c] mb-1">Follow up date</label>
                    <input type="date" value={checklist.follow_up_date}
                      onChange={e => set({ follow_up_date: e.target.value })}
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs text-[#7a6e5c] mb-1">Notes</label>
                    <input value={checklist.follow_up_notes}
                      onChange={e => set({ follow_up_notes: e.target.value })}
                      placeholder="What to follow up on…"
                      className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                  </div>
                </div>
              </div>

              {/* Payment tracking */}
              <div className="border-t border-[#e0d4c0] pt-4">
                <p className="text-xs uppercase tracking-wider text-[#9a8d78] font-semibold mb-2">Payment milestones</p>
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={checklist.deposit_received}
                      onChange={e => setWithAutoStatus({ deposit_received: e.target.checked })} />
                    Deposit received ✓
                  </label>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={checklist.final_payment_received}
                      onChange={e => setWithAutoStatus({ final_payment_received: e.target.checked })} />
                    Final payment received ✓
                  </label>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={checklist.testimonial_requested}
                      onChange={e => set({ testimonial_requested: e.target.checked })} />
                    Testimonial requested from client
                  </label>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={checklist.testimonial_received}
                      onChange={e => set({ testimonial_received: e.target.checked })} />
                    Testimonial received ✓
                  </label>
                </div>
              </div>
            </div>
          )}
        </div>
                  {/* EMAIL TRACKER */}
          {tab === 'emails' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium text-[#2a2018]">Email tracker</h3>
                  <p className="text-sm text-[#7a6e5c]">Track all emails sent to this client</p>
                </div>
                <button onClick={() => {
                  const newEmail = { id: `email-${Date.now()}`, type: 'proposal', subject: '', sent_date: new Date().toISOString().split('T')[0], sent_by: '', follow_up_date: '', response: 'pending', response_date: '', notes: '' };
                  set({ emails_sent: [...((checklist as any).emails_sent || []), newEmail] } as any);
                }} className="rounded-full bg-[#2a2018] text-[#f3ead9] text-sm px-4 py-2 hover:bg-[#3a2e22]">
                  + Log email
                </button>
              </div>
              {(!(checklist as any).emails_sent || (checklist as any).emails_sent.length === 0) ? (
                <div className="bg-[#f6efe4] rounded-xl p-8 text-center text-[#7a6e5c]">No emails logged yet. Click <strong>+ Log email</strong> to start tracking.</div>
              ) : (
                <div className="space-y-3">
                  {((checklist as any).emails_sent as any[]).map((email: any, i: number) => (
                    <div key={email.id} className={`rounded-xl border p-4 ${email.response === 'responded' ? 'bg-green-50 border-green-200' : email.response === 'no_response' ? 'bg-red-50 border-red-200' : 'bg-white border-[#e0d4c0]'}`}>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-3">
                        <div>
                          <label className="block text-xs text-[#7a6e5c] mb-1">Email type</label>
                          <select value={email.type} onChange={e => { const em = [...(checklist as any).emails_sent]; em[i] = { ...em[i], type: e.target.value }; set({ emails_sent: em } as any); }}
                            className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]">
                            <option value="proposal">Initial proposal</option>
                            <option value="follow_up">Follow-up</option>
                            <option value="quote_update">Updated quote</option>
                            <option value="booking_confirm">Booking confirmation</option>
                            <option value="event_reminder">Event reminder</option>
                            <option value="thank_you">Thank you</option>
                            <option value="testimonial">Testimonial request</option>
                            <option value="other">Other</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs text-[#7a6e5c] mb-1">Subject</label>
                          <input value={email.subject} onChange={e => { const em = [...(checklist as any).emails_sent]; em[i] = { ...em[i], subject: e.target.value }; set({ emails_sent: em } as any); }}
                            placeholder="Email subject line" className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                        </div>
                        <div>
                          <label className="block text-xs text-[#7a6e5c] mb-1">Sent by</label>
                          <input value={email.sent_by} onChange={e => { const em = [...(checklist as any).emails_sent]; em[i] = { ...em[i], sent_by: e.target.value }; set({ emails_sent: em } as any); }}
                            placeholder="Your name" className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                        </div>
                        <div>
                          <label className="block text-xs text-[#7a6e5c] mb-1">Date sent</label>
                          <input type="date" value={email.sent_date} onChange={e => { const em = [...(checklist as any).emails_sent]; em[i] = { ...em[i], sent_date: e.target.value }; set({ emails_sent: em } as any); }}
                            className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                        </div>
                        <div>
                          <label className="block text-xs text-[#7a6e5c] mb-1">Follow-up date</label>
                          <input type="date" value={email.follow_up_date} onChange={e => { const em = [...(checklist as any).emails_sent]; em[i] = { ...em[i], follow_up_date: e.target.value }; set({ emails_sent: em } as any); }}
                            className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                        </div>
                        <div>
                          <label className="block text-xs text-[#7a6e5c] mb-1">Response</label>
                          <select value={email.response} onChange={e => { const em = [...(checklist as any).emails_sent]; em[i] = { ...em[i], response: e.target.value }; set({ emails_sent: em } as any); }}
                            className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]">
                            <option value="pending">Pending</option>
                            <option value="responded">Responded ✓</option>
                            <option value="no_response">No response</option>
                          </select>
                        </div>
                        <div className="sm:col-span-2 lg:col-span-3">
                          <label className="block text-xs text-[#7a6e5c] mb-1">Notes</label>
                          <input value={email.notes} onChange={e => { const em = [...(checklist as any).emails_sent]; em[i] = { ...em[i], notes: e.target.value }; set({ emails_sent: em } as any); }}
                            placeholder="What was discussed, next steps…" className="w-full rounded-lg border border-[#d8cbb4] px-3 py-2 text-sm outline-none focus:border-[#c9a36a]" />
                        </div>
                      </div>
                      <button onClick={() => set({ emails_sent: (checklist as any).emails_sent.filter((_: any, idx: number) => idx !== i) } as any)}
                        className="text-xs text-red-400 hover:text-red-600">Remove entry</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        {/* Footer */}
        <div className="sticky bottom-0 bg-white rounded-b-2xl border-t border-[#e0d4c0] px-6 py-4 flex gap-3">
          <button onClick={save} disabled={saving}
            className="rounded-full bg-[#c9a36a] hover:bg-[#b8915a] text-[#2a2018] font-semibold px-8 py-3 transition-colors disabled:opacity-50">
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <button onClick={generateProposal}
            className="rounded-full border border-[#d8cbb4] text-[#5b5043] px-6 py-3 text-sm hover:bg-[#f6efe4]">
            Generate proposal
          </button>
          <button onClick={onClose}
            className="rounded-full border border-[#d8cbb4] text-[#5b5043] px-6 py-3 hover:bg-[#f6efe4]">
            Close
          </button>
          <div className="ml-auto flex items-center gap-2">
            {confirmDelete ? (
              <>
                <span className="text-sm text-red-700">Permanently delete this event?</span>
                <button onClick={deleteEvent} disabled={deleting}
                  className="rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-semibold px-5 py-2 disabled:opacity-50">
                  {deleting ? 'Deleting…' : 'Yes, delete'}
                </button>
                <button onClick={() => setConfirmDelete(false)}
                  className="rounded-full border border-[#d8cbb4] text-[#5b5043] text-sm px-4 py-2 hover:bg-[#f6efe4]">
                  Keep
                </button>
              </>
            ) : (
              <button onClick={() => setConfirmDelete(true)}
                className="rounded-full border border-red-200 text-red-600 text-sm px-5 py-3 hover:bg-red-50">
                Delete event
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ── Main Admin Events Page ──────────────────────────────────────────────────

const AdminEvents: React.FC = () => {
  const [authed, setAuthed] = useState(() => sessionStorage.getItem(AUTH_KEY) === 'true');
  const [pwInput, setPwInput] = useState('');
  const [pwError, setPwError] = useState('');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [checklists, setChecklists] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState<'event_date' | 'created_at' | 'name' | 'status'>('event_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newEvent, setNewEvent] = useState({
    name: '', company: '', email: '', phone: '',
    event_type: '', event_date: '', event_start_time: '', event_location: '',
    guests: '', hours: '', status: 'booked', notes: '',
  });

  const flash = (type: 'ok' | 'err', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 4000);
  };

  const handleCreateEvent = async () => {
    if (!newEvent.name.trim() && !newEvent.company.trim()) return;
    setCreating(true);
    const insert: any = {
      name: newEvent.name.trim() || null,
      company: newEvent.company.trim() || null,
      email: newEvent.email.trim() || null,
      phone: newEvent.phone.trim() || null,
      event_type: newEvent.event_type.trim() || null,
      event_date: newEvent.event_date || null,
      event_start_time: newEvent.event_start_time || null,
      event_location: newEvent.event_location.trim() || null,
      guests: newEvent.guests ? parseInt(newEvent.guests) : null,
      hours: newEvent.hours ? parseFloat(newEvent.hours) : null,
      notes: newEvent.notes.trim() || null,
      checklist_status: newEvent.status,
      status: newEvent.status,
    };
    const { data, error } = await supabase.from('bookings').insert(insert).select().single();
    setCreating(false);
    if (error) { flash('err', 'Could not create event: ' + error.message); return; }
    setBookings(prev => [data as Booking, ...prev]);
    setShowCreateModal(false);
    setNewEvent({ name: '', company: '', email: '', phone: '', event_type: '', event_date: '', event_start_time: '', event_location: '', guests: '', hours: '', status: 'booked', notes: '' });
    flash('ok', 'Event created. Open it below to complete the checklist and add it to the shift calendar.');
    setSelectedBooking(data as Booking);
  };

  useEffect(() => {
    if (authed) {
      supabase.from('bookings').select('*').order('event_date', { ascending: true }).then(({ data }) => {
        setBookings((data || []) as Booking[]);
        setLoading(false);
      });
      supabase.from('event_checklist').select('*').then(({ data }) => {
        const map: Record<string, any> = {};
        (data || []).forEach((c: any) => { map[c.booking_id] = c; });
        setChecklists(map);
      });
    }
  }, [authed]);

  const stats = useMemo(() => {
    const byStatus = STATUS_OPTIONS.reduce((acc, s) => {
      acc[s.id] = bookings.filter(b => normalizeStatus(b.checklist_status) === s.id).length;
      return acc;
    }, {} as Record<string, number>);
    // Force recalc when bookings change

    const getRevenue = (b: Booking) => parseMoney(b.final_total || b.estimated_total);
    const getPaid = (b: Booking) => b.amount_paid || 0;
    const activeStages = ['booked', 'ready', 'review', 'consultation_scheduled', 'proposal_sent', 'follow_up_sent'];
    const bookedStages = ['booked', 'ready'];
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const thisMonthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

    // Pipeline = review/consultation/proposal/follow-up stages
    const quoteRevenue = bookings.filter(b => ['review','consultation_scheduled','proposal_sent','follow_up_sent'].includes(normalizeStatus(b.checklist_status))).reduce((s, b) => s + getRevenue(b), 0);
    
    // Booked = booked + ready stages only
    const bookedRevenue = bookings.filter(b => bookedStages.includes(normalizeStatus(b.checklist_status))).reduce((s, b) => s + getRevenue(b), 0);
    
    // Paid = all stages
    const paidTotal = bookings.reduce((s, b) => s + getPaid(b), 0);
    
    // Balance due on booked/ready events only
    const balanceDue = bookings.filter(b => bookedStages.includes(normalizeStatus(b.checklist_status))).reduce((s, b) => s + Math.max(0, getRevenue(b) - getPaid(b)), 0);
    
    // Past due = booked/ready events where event date has passed and balance remains
    const pastDue = bookings.filter(b => {
      const eventDate = b.event_date ? new Date(b.event_date) : null;
      return bookedStages.includes(normalizeStatus(b.checklist_status)) && eventDate && eventDate < now && getPaid(b) < getRevenue(b);
    }).reduce((s, b) => s + Math.max(0, getRevenue(b) - getPaid(b)), 0);
    
    // Due this month = booked/ready events with event date this month
    const dueThisMonth = bookings.filter(b => {
      const eventDate = b.event_date ? new Date(b.event_date) : null;
      return bookedStages.includes(normalizeStatus(b.checklist_status)) && eventDate && eventDate >= thisMonthStart && eventDate <= thisMonthEnd;
    }).reduce((s, b) => s + Math.max(0, getRevenue(b) - getPaid(b)), 0);
    
    const totalRevenue = bookings.filter(b => normalizeStatus(b.checklist_status) !== 'cancelled').reduce((s, b) => s + getRevenue(b), 0);

    // Completed revenue = what was actually invoiced on finished events
    const completedRevenue = bookings.filter(b => normalizeStatus(b.checklist_status) === 'completed').reduce((s, b) => s + getRevenue(b), 0);

    // Per-stage revenue breakdown
    const reviewRevenue = bookings.filter(b => normalizeStatus(b.checklist_status) === 'review').reduce((s, b) => s + getRevenue(b), 0);
    const consultRevenue = bookings.filter(b => normalizeStatus(b.checklist_status) === 'consultation_scheduled').reduce((s, b) => s + getRevenue(b), 0);
    const proposalRevenue = bookings.filter(b => normalizeStatus(b.checklist_status) === 'proposal_sent').reduce((s, b) => s + getRevenue(b), 0);
    const followUpRevenue = bookings.filter(b => normalizeStatus(b.checklist_status) === 'follow_up_sent').reduce((s, b) => s + getRevenue(b), 0);

    // Cancelled = $ missed
    const cancelledRevenue = bookings.filter(b => normalizeStatus(b.checklist_status) === 'cancelled').reduce((s, b) => s + getRevenue(b), 0);

    const netProfitTotal = bookings
      .filter(b => normalizeStatus(b.checklist_status) === 'completed')
      .reduce((s, b) => s + ((checklists[b.id] as any)?.net_profit || 0), 0);
    return {
      byStatus, quoteRevenue, bookedRevenue, paidTotal,
      balanceDue: balanceDue || 0, dueThisMonth: dueThisMonth || 0, pastDue: pastDue || 0,
      totalRevenue, completedRevenue, netProfit: netProfitTotal,
      reviewRevenue, consultRevenue, proposalRevenue, followUpRevenue, cancelledRevenue,
    };
  }, [bookings, checklists]);

  const filtered = useMemo(() => {
    let list = filterStatus === 'all' ? [...bookings] : bookings.filter(b => normalizeStatus(b.checklist_status) === filterStatus);
    list.sort((a, b) => {
      let av: string | number = '';
      let bv: string | number = '';
      if (sortBy === 'event_date') { av = a.event_date || '9999'; bv = b.event_date || '9999'; }
      else if (sortBy === 'created_at') { av = a.created_at; bv = b.created_at; }
      else if (sortBy === 'name') { av = a.name || ''; bv = b.name || ''; }
      else if (sortBy === 'status') { av = a.checklist_status || ''; bv = b.checklist_status || ''; }
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return list;
  }, [bookings, filterStatus, sortBy, sortDir]);

  if (!authed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f6efe4] p-4">
        <form onSubmit={e => { e.preventDefault(); if (pwInput === ADMIN_PASSWORD) { sessionStorage.setItem(AUTH_KEY, 'true'); setAuthed(true); } else setPwError('Incorrect password.'); }}
          className="w-full max-w-sm bg-white rounded-2xl shadow-xl border border-[#e0d4c0] p-8">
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


  // Generate upcoming tasks from all bookings
  const upcomingTasks = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tasks: { booking: Booking; task: string; dueDate: Date; urgency: 'overdue' | 'today' | 'this_week' | 'next_week' | 'upcoming'; assignedTo?: string; }[] = [];

    bookings.forEach(b => {
      if (!b.event_date || ['completed', 'cancelled'].includes(normalizeStatus(b.checklist_status))) return;
      const eventDate = new Date(b.event_date + 'T00:00:00');
      const daysUntil = Math.floor((eventDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      const cl = checklists[b.id];
      const status = normalizeStatus(b.checklist_status);

      const getUrgency = (dueDate: Date) => {
        const daysUntilDue = Math.floor((dueDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (daysUntilDue < 0) return 'overdue' as const;
        if (daysUntilDue === 0) return 'today' as const;
        if (daysUntilDue <= 7) return 'this_week' as const;
        if (daysUntilDue <= 14) return 'next_week' as const;
        return 'upcoming' as const;
      };

      const addTask = (task: string, daysBefore: number, assignedTo?: string) => {
        const d = new Date(eventDate);
        d.setDate(d.getDate() - daysBefore);
        tasks.push({ booking: b, task, dueDate: d, urgency: getUrgency(d), assignedTo });
      };

      // Agreement - show if not signed
      if (!cl?.agreement_signed) {
        addTask(`Get signed agreement — ${b.name}`, 42);
      }

      // Hats - show if not ordered and event is booked/in_prep
      if (!cl?.hats_ordered && ['booked', 'ready'].includes(status)) {
        addTask(`Order hats — ${b.name} (4-5 wk lead time)`, 28);
      }

      // Staff - show if no staff added and event is booked/in_prep
      if ((!cl?.staff || cl.staff.length === 0) && ['booked', 'ready'].includes(status)) {
        addTask(`Confirm staff — ${b.name}`, 14);
      }

      // Final prep - show if in_prep and event is upcoming
      if (daysUntil > 0 && daysUntil <= 7 && ['ready', 'booked'].includes(status)) {
        addTask(`Final prep — ${b.name} at ${b.event_location || ''}`, 3);
      }

      // Event day
      if (daysUntil === 0) {
        tasks.push({ booking: b, task: `EVENT TODAY: ${b.name} — ${b.event_location}`, dueDate: today, urgency: 'today' });
      }

      // Custom tasks from checklist
      if (cl?.tasks) {
        cl.tasks.filter((t: any) => !t.completed && !t.auto_generated && t.due_date).forEach((t: any) => {
          const d = new Date(t.due_date + 'T00:00:00');
          tasks.push({ booking: b, task: `${t.label} — ${b.name}`, dueDate: d, urgency: getUrgency(d), assignedTo: t.assigned_to || undefined });
        });
      }
    });

    return tasks.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
  }, [bookings, checklists]);

  const urgencyConfig = {
    overdue: { label: 'Overdue', color: 'bg-red-100 text-red-700 border-red-200' },
    today: { label: 'Today', color: 'bg-amber-100 text-amber-700 border-amber-200' },
    this_week: { label: 'This week', color: 'bg-yellow-50 text-yellow-700 border-yellow-200' },
    next_week: { label: 'Next week', color: 'bg-blue-50 text-blue-700 border-blue-200' },
    upcoming: { label: 'Upcoming', color: 'bg-[#f6efe4] text-[#5b5043] border-[#e0d4c0]' },
  };

  const signOut = () => { sessionStorage.removeItem(AUTH_KEY); setAuthed(false); };

  return (
    <div className="min-h-screen bg-[#f6efe4]">
      {selectedBooking && (
        <EventModal
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
          onSaved={(updatedBooking, updatedChecklist) => {
            setBookings(prev => prev.map(b => b.id === updatedBooking.id ? updatedBooking : b));
            setChecklists(prev => ({ ...prev, [updatedBooking.id]: updatedChecklist }));
            setSelectedBooking(updatedBooking);
          }}
          onDeleted={(id) => {
            setBookings(prev => prev.filter(b => b.id !== id));
            setChecklists(prev => { const n = { ...prev }; delete n[id]; return n; });
            setSelectedBooking(null);
          }}
          flash={flash}
        />
      )}

      <AdminNav title="Event Manager" onSignOut={signOut} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {message && (
          <div className={`mb-6 rounded-xl px-4 py-3 text-sm ${message.type === 'ok' ? 'bg-green-50 text-green-800 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
            {message.text}
          </div>
        )}

        {/* Create Event button */}
        <div className="flex justify-end mb-3">
          <button
            onClick={() => setShowCreateModal(true)}
            className="rounded-full bg-[#c9a36a] hover:bg-[#b8915a] text-[#2a2018] font-semibold text-sm px-5 py-2 transition-colors flex items-center gap-2"
          >
            <span className="text-lg leading-none">+</span> Create Event
          </button>
        </div>

        {/* Stage filter buttons */}
        <div className="flex gap-2 flex-wrap mb-4">
          <button onClick={() => setFilterStatus('all')}
            className={`rounded-full px-4 py-2 text-sm font-medium border transition-colors ${filterStatus === 'all' ? 'bg-[#2a2018] text-[#f3ead9] border-[#2a2018]' : 'bg-white border-[#d8cbb4] text-[#5b5043] hover:border-[#2a2018]'}`}>
            All ({bookings.length})
          </button>
          {STATUS_OPTIONS.map(s => (
            <button key={s.id} onClick={() => setFilterStatus(filterStatus === s.id ? 'all' : s.id)}
              className={`rounded-full px-4 py-2 text-sm font-medium border transition-colors ${filterStatus === s.id ? 'bg-[#2a2018] text-[#f3ead9] border-[#2a2018]' : 'bg-white border-[#d8cbb4] text-[#5b5043] hover:border-[#2a2018]'}`}>
              {s.label} {stats[s.id] > 0 ? `(${stats[s.id]})` : ''}
            </button>
          ))}
        </div>

        {/* Sort controls */}
        <div className="flex items-center gap-3 mb-4 flex-wrap">
          <span className="text-sm text-[#5b5043]">Sort by</span>
          {[
            { id: 'event_date', label: 'Event date' },
            { id: 'name', label: 'Client name' },
            { id: 'status', label: 'Status' },
            { id: 'created_at', label: 'Date added' },
          ].map(s => (
            <button key={s.id} onClick={() => { if (sortBy === s.id) setSortDir(d => d === 'asc' ? 'desc' : 'asc'); else { setSortBy(s.id as any); setSortDir('asc'); } }}
              className={`rounded-full px-4 py-1.5 text-sm border transition-colors ${sortBy === s.id ? 'bg-[#2a2018] text-[#f3ead9] border-[#2a2018]' : 'bg-white border-[#d8cbb4] text-[#5b5043] hover:border-[#2a2018]'}`}>
              {s.label} {sortBy === s.id ? (sortDir === 'asc' ? '↑' : '↓') : ''}
            </button>
          ))}
        </div>

        <div className="grid lg:grid-cols-[1fr_320px] gap-6">
        <div>


        {/* Financial summary */}
        {/* Row 1: Pipeline stages */}
        <div className="mb-2">
          <p className="text-xs uppercase tracking-widest text-[#9a8d78] mb-2 font-medium">Pipeline</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-[#e0d4c0] p-4">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs uppercase tracking-wider text-[#9a8d78]">In Review</p>
                {stats.byStatus['review'] > 0 && <span className="text-xs bg-gray-100 text-gray-600 rounded-full px-2 py-0.5 font-medium">{stats.byStatus['review']}</span>}
              </div>
              <p className="font-serif text-xl text-[#2a2018]">{fmt(stats.reviewRevenue)}</p>
            </div>
            <div className="bg-white rounded-xl border border-[#e0d4c0] p-4">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs uppercase tracking-wider text-[#9a8d78]">Consultation</p>
                {stats.byStatus['consultation_scheduled'] > 0 && <span className="text-xs bg-blue-100 text-blue-600 rounded-full px-2 py-0.5 font-medium">{stats.byStatus['consultation_scheduled']}</span>}
              </div>
              <p className="font-serif text-xl text-[#2a2018]">{fmt(stats.consultRevenue)}</p>
            </div>
            <div className="bg-white rounded-xl border border-[#e0d4c0] p-4">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs uppercase tracking-wider text-[#9a8d78]">Proposal Sent</p>
                {stats.byStatus['proposal_sent'] > 0 && <span className="text-xs bg-yellow-100 text-yellow-700 rounded-full px-2 py-0.5 font-medium">{stats.byStatus['proposal_sent']}</span>}
              </div>
              <p className="font-serif text-xl text-[#2a2018]">{fmt(stats.proposalRevenue)}</p>
            </div>
            <div className="bg-white rounded-xl border border-[#e0d4c0] p-4">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs uppercase tracking-wider text-[#9a8d78]">Follow-up</p>
                {stats.byStatus['follow_up_sent'] > 0 && <span className="text-xs bg-orange-100 text-orange-600 rounded-full px-2 py-0.5 font-medium">{stats.byStatus['follow_up_sent']}</span>}
              </div>
              <p className="font-serif text-xl text-[#2a2018]">{fmt(stats.followUpRevenue)}</p>
            </div>
          </div>
        </div>

        {/* Row 2: Booked + Cash */}
        <div className="mb-2">
          <p className="text-xs uppercase tracking-widest text-[#9a8d78] mb-2 font-medium mt-4">Booked &amp; Cash</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#2a2018] rounded-xl p-4">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs uppercase tracking-wider text-white/60">Booked</p>
                {(stats.byStatus['booked'] + stats.byStatus['ready']) > 0 && (
                  <span className="text-xs bg-green-500/30 text-green-200 rounded-full px-2 py-0.5 font-medium">{stats.byStatus['booked'] + stats.byStatus['ready']}</span>
                )}
              </div>
              <p className="font-serif text-xl text-[#f3ead9]">{fmt(stats.bookedRevenue)}</p>
              <p className="text-xs text-white/50 mt-0.5">Booked + ready</p>
            </div>
            <div className="bg-white rounded-xl border border-[#e0d4c0] p-4">
              <p className="text-xs uppercase tracking-wider text-[#9a8d78] mb-1">Received</p>
              <p className="font-serif text-xl text-green-700">{fmt(stats.paidTotal)}</p>
              <p className="text-xs text-[#9a8d78] mt-0.5">All payments collected</p>
            </div>
            <div className="bg-white rounded-xl border border-[#e0d4c0] p-4">
              <p className="text-xs uppercase tracking-wider text-[#9a8d78] mb-1">Outstanding</p>
              <p className={`font-serif text-xl ${stats.balanceDue > 0 ? 'text-[#c9a36a]' : 'text-green-700'}`}>{fmt(stats.balanceDue)}</p>
              <p className="text-xs text-[#9a8d78] mt-0.5">Balance due (booked)</p>
            </div>
            <div className="bg-white rounded-xl border border-[#e0d4c0] p-4">
              <p className={`text-xs uppercase tracking-wider mb-1 ${stats.pastDue > 0 ? 'text-red-500' : 'text-[#9a8d78]'}`}>Past Due</p>
              <p className={`font-serif text-xl ${stats.pastDue > 0 ? 'text-red-600' : 'text-green-700'}`}>
                {stats.pastDue > 0 ? fmt(stats.pastDue) : '—'}
              </p>
              <p className="text-xs text-[#9a8d78] mt-0.5">Overdue balances</p>
            </div>
          </div>
        </div>

        {/* Row 3: Revenue + Profit */}
        <div className="mb-8">
          <p className="text-xs uppercase tracking-widest text-[#9a8d78] mb-2 font-medium mt-4">Revenue &amp; Profit</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white rounded-xl border border-[#e0d4c0] p-4">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs uppercase tracking-wider text-[#9a8d78]">Completed</p>
                {stats.byStatus['completed'] > 0 && <span className="text-xs bg-[#c9a36a]/20 text-[#b8915a] rounded-full px-2 py-0.5 font-medium">{stats.byStatus['completed']}</span>}
              </div>
              <p className="font-serif text-xl text-[#2a2018]">{fmt(stats.completedRevenue)}</p>
              <p className="text-xs text-[#9a8d78] mt-0.5">Completed event revenue</p>
            </div>
            <div className={`rounded-xl p-4 ${stats.netProfit > 0 ? 'bg-green-700' : 'bg-[#2a2018]'}`}>
              <p className="text-xs uppercase tracking-wider text-white/70 mb-1">Net Profit</p>
              <p className="font-serif text-xl text-white">{fmt(stats.netProfit)}</p>
              <p className="text-xs text-white/60 mt-0.5">Revenue minus costs · completed only</p>
            </div>
            <div className="bg-white rounded-xl border border-[#e0d4c0] p-4">
              <p className="text-xs uppercase tracking-wider text-[#9a8d78] mb-1">Due This Month</p>
              <p className={`font-serif text-xl ${stats.dueThisMonth > 0 ? 'text-[#c9a36a]' : 'text-green-700'}`}>
                {stats.dueThisMonth > 0 ? fmt(stats.dueThisMonth) : '—'}
              </p>
              <p className="text-xs text-[#9a8d78] mt-0.5">Events this month</p>
            </div>
            <div className="bg-white rounded-xl border border-[#e0d4c0] p-4">
              <p className="text-xs uppercase tracking-wider text-[#9a8d78] mb-1">Total Pipeline</p>
              <p className="font-serif text-xl text-[#2a2018]">{fmt(stats.quoteRevenue + stats.bookedRevenue)}</p>
              <p className="text-xs text-[#9a8d78] mt-0.5">All active events</p>
            </div>
          </div>
        </div>

        {/* Cancelled / Lost Revenue */}
        {stats.cancelledRevenue > 0 && (
          <div className="mb-8">
            <p className="text-xs uppercase tracking-widest text-[#9a8d78] mb-2 font-medium">Lost Revenue</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-red-50 rounded-xl border border-red-200 p-4">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs uppercase tracking-wider text-red-400">Cancelled</p>
                  {stats.byStatus['cancelled'] > 0 && <span className="text-xs bg-red-100 text-red-600 rounded-full px-2 py-0.5 font-medium">{stats.byStatus['cancelled']}</span>}
                </div>
                <p className="font-serif text-xl text-red-700">{fmt(stats.cancelledRevenue)}</p>
                <p className="text-xs text-red-400 mt-0.5">Revenue missed</p>
              </div>
            </div>
          </div>
        )}

        {/* Events list */}
        {loading ? (
          <p className="text-[#5b5043]">Loading events…</p>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#e0d4c0] p-10 text-center text-[#7a6e5c]">
            No events found.
          </div>
        ) : (
          <div className="space-y-3">
                        {filtered.map(booking => {
              const status = STATUS_OPTIONS.find(s => s.id === normalizeStatus(booking.checklist_status));
              const cardTotal = parseMoney(booking.final_total || booking.estimated_total);
          
              return (
                <div key={booking.id} className="bg-white rounded-xl border border-[#e0d4c0] p-5 hover:shadow-md transition-shadow cursor-pointer"
                  onClick={() => setSelectedBooking(booking)}>
                  <div className="flex items-start justify-between flex-wrap gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-semibold text-[#2a2018]">{booking.name}</p>
                        {status && (
                          <span className={`text-xs rounded-full px-2 py-0.5 font-medium ${status.color}`}>{status.label}</span>
                        )}
                      </div>
                      {booking.company && <p className="text-sm font-medium text-[#b8915a]">{booking.company}</p>}
                      <p className="text-sm text-[#5b5043]">{booking.event_type} · {fmtDate(booking.event_date)}</p>
                      <p className="text-xs text-[#9a8d78]">{booking.event_location} · {booking.guests} guests · {booking.hours || 3} hrs</p>
                    </div>
                      <div className="text-right">
                      <p className="text-xs text-[#9a8d78]">Revenue</p>
                      <p className="font-bold text-[#2a2018]">{fmt(cardTotal)}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        </div>

        {/* Sidebar */}
        <div className="lg:sticky lg:top-6 self-start">
          <div className="bg-white rounded-xl border border-[#e0d4c0] overflow-hidden">
            <div className="bg-[#2a2018] text-[#f3ead9] px-4 py-3">
              <p className="font-serif text-lg">Upcoming tasks</p>
              <p className="text-xs text-[#c9a36a]">{upcomingTasks.filter(t => t.urgency !== 'upcoming').length} need attention</p>
            </div>
            <div className="max-h-[600px] overflow-y-auto">
              {upcomingTasks.length === 0 ? (
                <p className="p-4 text-sm text-[#7a6e5c]">No upcoming tasks.</p>
              ) : (
                <div className="divide-y divide-[#f0e8d8]">
                  {upcomingTasks.map((t, i) => {
                    const cfg = urgencyConfig[t.urgency];
                    return (
                      <div key={i} className={`p-3 cursor-pointer hover:bg-[#f6efe4] ${t.urgency === 'overdue' ? 'bg-red-50' : t.urgency === 'today' ? 'bg-amber-50' : ''}`}
                        onClick={() => setSelectedBooking(t.booking)}>
                        <div className="flex items-start gap-2">
                          <span className={`text-xs rounded-full px-2 py-0.5 border font-medium shrink-0 mt-0.5 ${cfg.color}`}>
                            {cfg.label}
                          </span>
                          <div>
                            <p className="text-sm text-[#2a2018] font-medium leading-snug">{t.task}</p>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                              <p className="text-xs text-[#9a8d78]">
                                Due {t.dueDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                {t.urgency === 'overdue' ? ' ⚠ OVERDUE' : ''}
                              </p>
                              {t.assignedTo && (
                                <span className="text-xs bg-[#f3ead9] text-[#5b5043] rounded-full px-2 py-0.5">
                                  👤 {t.assignedTo}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
        </div>
      </main>

      {/* ── Create Event Modal ── */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={e => { if (e.target === e.currentTarget) setShowCreateModal(false); }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#e0d4c0]">
              <h2 className="font-serif text-xl text-[#2a2018]">Create Event</h2>
              <button onClick={() => setShowCreateModal(false)} className="text-[#9a8d78] hover:text-[#2a2018] text-2xl leading-none">&times;</button>
            </div>
            <div className="px-6 py-5 flex flex-col gap-4">
              <p className="text-xs text-[#9a8d78]">Create a booking record directly — no quote form needed. You can fill in event details and add it to the shift calendar from the Event Manager afterward.</p>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-[#5b5043]">Contact name</label>
                  <input type="text" value={newEvent.name} onChange={e => setNewEvent(p => ({ ...p, name: e.target.value }))} placeholder="First Last" className="border border-[#e0d4c0] rounded-lg px-3 py-2 text-sm text-[#2a2018] outline-none focus:border-[#c9a36a]" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-[#5b5043]">Company / client <span className="text-[#c9a36a]">*</span></label>
                  <input type="text" value={newEvent.company} onChange={e => setNewEvent(p => ({ ...p, company: e.target.value }))} placeholder="e.g. Acme Corp" className="border border-[#e0d4c0] rounded-lg px-3 py-2 text-sm text-[#2a2018] outline-none focus:border-[#c9a36a]" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-[#5b5043]">Email</label>
                  <input type="email" value={newEvent.email} onChange={e => setNewEvent(p => ({ ...p, email: e.target.value }))} placeholder="client@email.com" className="border border-[#e0d4c0] rounded-lg px-3 py-2 text-sm text-[#2a2018] outline-none focus:border-[#c9a36a]" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-[#5b5043]">Phone</label>
                  <input type="tel" value={newEvent.phone} onChange={e => setNewEvent(p => ({ ...p, phone: e.target.value }))} placeholder="(214) 555-0000" className="border border-[#e0d4c0] rounded-lg px-3 py-2 text-sm text-[#2a2018] outline-none focus:border-[#c9a36a]" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-[#5b5043]">Event date</label>
                  <input type="date" value={newEvent.event_date} onChange={e => setNewEvent(p => ({ ...p, event_date: e.target.value }))} className="border border-[#e0d4c0] rounded-lg px-3 py-2 text-sm text-[#2a2018] outline-none focus:border-[#c9a36a]" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-[#5b5043]">Start time</label>
                  <input type="time" value={newEvent.event_start_time} onChange={e => setNewEvent(p => ({ ...p, event_start_time: e.target.value }))} className="border border-[#e0d4c0] rounded-lg px-3 py-2 text-sm text-[#2a2018] outline-none focus:border-[#c9a36a]" />
                </div>
                <div className="flex flex-col gap-1 col-span-2">
                  <label className="text-xs font-medium text-[#5b5043]">Location</label>
                  <input type="text" value={newEvent.event_location} onChange={e => setNewEvent(p => ({ ...p, event_location: e.target.value }))} placeholder="Venue name, City TX" className="border border-[#e0d4c0] rounded-lg px-3 py-2 text-sm text-[#2a2018] outline-none focus:border-[#c9a36a]" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-[#5b5043]">Event type</label>
                  <select value={newEvent.event_type} onChange={e => setNewEvent(p => ({ ...p, event_type: e.target.value }))} className="border border-[#e0d4c0] rounded-lg px-3 py-2 text-sm text-[#2a2018] outline-none focus:border-[#c9a36a] appearance-none">
                    <option value="">— Select —</option>
                    {['Corporate','Wedding','Birthday','Holiday party','Bachelorette','Fundraiser','Festival','Private party','Other'].map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-[#5b5043]">Status</label>
                  <select value={newEvent.status} onChange={e => setNewEvent(p => ({ ...p, status: e.target.value }))} className="border border-[#e0d4c0] rounded-lg px-3 py-2 text-sm text-[#2a2018] outline-none focus:border-[#c9a36a] appearance-none">
                    {STATUS_OPTIONS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-[#5b5043]">Guest count</label>
                  <input type="number" value={newEvent.guests} onChange={e => setNewEvent(p => ({ ...p, guests: e.target.value }))} placeholder="e.g. 75" min={1} className="border border-[#e0d4c0] rounded-lg px-3 py-2 text-sm text-[#2a2018] outline-none focus:border-[#c9a36a]" />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium text-[#5b5043]">Hours</label>
                  <input type="number" value={newEvent.hours} onChange={e => setNewEvent(p => ({ ...p, hours: e.target.value }))} placeholder="e.g. 3" min={1} step={0.5} className="border border-[#e0d4c0] rounded-lg px-3 py-2 text-sm text-[#2a2018] outline-none focus:border-[#c9a36a]" />
                </div>
                <div className="flex flex-col gap-1 col-span-2">
                  <label className="text-xs font-medium text-[#5b5043]">Notes</label>
                  <textarea value={newEvent.notes} onChange={e => setNewEvent(p => ({ ...p, notes: e.target.value }))} placeholder="Any notes about this event…" rows={2} className="border border-[#e0d4c0] rounded-lg px-3 py-2 text-sm text-[#2a2018] outline-none focus:border-[#c9a36a] resize-none" />
                </div>
              </div>

              <p className="text-xs text-[#9a8d78]">After creating, open the event card and use <strong className="text-[#5b5043]">Add to shift calendar</strong> to make it appear on the Careers page and shift scheduling.</p>
            </div>
            <div className="flex justify-end gap-3 px-6 py-4 border-t border-[#e0d4c0]">
              <button onClick={() => setShowCreateModal(false)} className="rounded-full border border-[#d8cbb4] text-[#5b5043] text-sm px-5 py-2 hover:bg-[#f6efe4] transition-colors">Cancel</button>
              <button
                onClick={handleCreateEvent}
                disabled={creating || (!newEvent.name.trim() && !newEvent.company.trim())}
                className="rounded-full bg-[#2a2018] hover:bg-[#3a2e22] disabled:opacity-50 text-[#f3ead9] text-sm font-semibold px-6 py-2 transition-colors"
              >
                {creating ? 'Creating…' : 'Create Event'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminEvents;
