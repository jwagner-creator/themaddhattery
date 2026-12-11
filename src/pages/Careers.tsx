import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';

// ── Types ──────────────────────────────────────────────────────────────────
interface UpcomingEvent {
  id: string;
  event_date: string;
  event_end_date: string | null;
  event_start_time: string | null;
  event_location: string | null;
  event_type: string | null;
}

type Tab = 'events' | 'apply';

// ── Helpers ────────────────────────────────────────────────────────────────
function formatDate(iso: string) {
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}
function formatTime(t: string | null) {
  if (!t) return null;
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 || 12;
  return `${hour}:${String(m).padStart(2, '0')} ${ampm}`;
}

// ── Application form state ────────────────────────────────────────────────
interface FormState {
  first_name: string; last_name: string; email: string; phone: string;
  city: string; referral: string;
  avail_days: string[]; shift_pref: string; rate: string; travel: string;
  experience: string; hat_bar_exp: string;
  skills: string[]; other_skills: string;
  self_disclosure: string;
  signature: string; sig_date: string; consent: boolean;
}
const emptyForm = (): FormState => ({
  first_name: '', last_name: '', email: '', phone: '',
  city: '', referral: '',
  avail_days: [], shift_pref: '', rate: '', travel: '',
  experience: '', hat_bar_exp: '',
  skills: [], other_skills: '',
  self_disclosure: '',
  signature: '', sig_date: new Date().toISOString().split('T')[0], consent: false,
});

const DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const SKILLS = [
  { value: 'customer_service', label: 'Customer service' },
  { value: 'retail_sales',     label: 'Retail sales' },
  { value: 'other_sales',      label: 'Other sales experience' },
  { value: 'styling',          label: 'Hat / accessory styling' },
  { value: 'setup',            label: 'Event setup & breakdown' },
  { value: 'guest',            label: 'Guest experience / hosting' },
  { value: 'social',           label: 'Social media content' },
  { value: 'sewing',           label: 'Sewing / handcraft' },
  { value: 'branding',         label: 'Branding iron operation' },
  { value: 'bilingual',        label: 'Bilingual' },
];

// ── Main component ─────────────────────────────────────────────────────────
const Careers: React.FC = () => {
  const [tab, setTab] = useState<Tab>('events');
  const [events, setEvents] = useState<UpcomingEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [errors, setErrors] = useState<Partial<Record<keyof FormState | 'consent_check', string>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);

  // Load upcoming events — only those explicitly added to shift calendar (on_calendar=true)
  useEffect(() => {
    const today = new Date().toISOString().split('T')[0];
    // 1. Get booking IDs where on_calendar=true
    supabase
      .from('event_checklist')
      .select('booking_id, shift_end_date')
      .eq('on_calendar', true)
      .then(async ({ data: clRows }) => {
        const clMap: Record<string, string | null> = {};
        (clRows || []).forEach((r: any) => { clMap[r.booking_id] = r.shift_end_date || null; });
        const ids = Object.keys(clMap);
        if (ids.length === 0) { setLoading(false); return; }
        // 2. Fetch those bookings with future dates
        const { data } = await supabase
          .from('bookings')
          .select('id, event_date, event_start_time, event_location, event_type')
          .in('id', ids)
          .gte('event_date', today)
          .order('event_date', { ascending: true })
          .limit(12);
        setEvents(((data || []) as any[]).map(b => ({ ...b, event_end_date: clMap[b.id] ?? null })) as UpcomingEvent[]);
        setLoading(false);
      });
  }, []);

  // Field helpers
  const set = (field: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [field]: e.target.value }));

  const toggleArr = (field: 'avail_days' | 'skills', val: string) =>
    setForm(f => ({
      ...f,
      [field]: (f[field] as string[]).includes(val)
        ? (f[field] as string[]).filter(v => v !== val)
        : [...(f[field] as string[]), val],
    }));

  // Validation
  const validate = () => {
    const e: typeof errors = {};
    if (!form.first_name.trim()) e.first_name = 'Required';
    if (!form.last_name.trim())  e.last_name  = 'Required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Valid email required';
    if (!form.phone.trim())      e.phone      = 'Required';
    if (!form.signature.trim())  e.signature  = 'Required';
    if (!form.sig_date)          e.sig_date   = 'Required';
    if (!form.consent)           e.consent_check = 'You must authorize the background check to continue.';
    return e;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const errs = validate();
    if (Object.keys(errs).length) {
      setErrors(errs);
      const firstKey = Object.keys(errs)[0];
      document.getElementById(`field-${firstKey}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSending(true);
    // Save to Supabase staff_applications table
    const { error: appError } = await supabase.from('staff_applications').insert({
      first_name: form.first_name,
      last_name: form.last_name,
      email: form.email,
      phone: form.phone,
      city: form.city,
      referral: form.referral,
      avail_days: form.avail_days,
      shift_pref: form.shift_pref,
      rate: form.rate,
      travel: form.travel,
      experience: form.experience,
      hat_bar_exp: form.hat_bar_exp,
      skills: form.skills,
      other_skills: form.other_skills,
      self_disclosure: form.self_disclosure,
      signature: form.signature,
      sig_date: form.sig_date,
      status: 'new',
    });
    if (appError) {
      console.error('application save error:', appError);
      setSending(false);
      alert('Sorry, we could not submit your application. Please try again or email us directly.');
      return;
    }
    // Fire-and-forget email alert to the owner; never blocks the applicant
    fetch('/.netlify/functions/notify-application', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    }).catch(() => {});
    setSubmitted(true);
    topRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const goApply = () => {
    setTab('apply');
    setTimeout(() => topRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  // ── Render ────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-[#f6efe4]">
      {/* Top bar */}
      <div className="bg-[#2a2018] px-5 py-4 flex items-center justify-between">
        <Link to="/" className="text-left">
          <span className="block font-serif text-xl tracking-wide text-white leading-none">the maddhattery</span>
          <span className="block text-[10px] uppercase tracking-[0.25em] text-[#c9a36a] mt-0.5">Texas Based · Serving Texas and Beyond</span>
        </Link>
        <Link to="/" className="text-sm text-[#e7dcc9] hover:text-[#c9a36a] transition-colors">← Back to site</Link>
      </div>

      {/* Hero band */}
      <div className="bg-[#2a2018] text-center px-5 pb-10 pt-6">
        <p className="text-[10px] uppercase tracking-[0.3em] text-[#c9a36a] font-medium mb-2">Join our team</p>
        <h1 className="font-serif text-3xl sm:text-4xl text-white mb-2">Work With Us</h1>
        <p className="text-[#c9b99a] text-sm max-w-md mx-auto">
          We're always looking for enthusiastic, stylish people to join our event staff for hat bar experiences across Texas.
        </p>
      </div>

      {/* Tabs */}
      <div ref={topRef} className="border-b border-[#e0d4c0] bg-white sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-5 flex gap-0">
          {([['events', 'Upcoming Events'], ['apply', 'Apply Now']] as [Tab, string][]).map(([t, label]) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-6 py-4 text-sm font-medium border-b-2 transition-colors ${
                tab === t
                  ? 'border-[#c9a36a] text-[#2a2018]'
                  : 'border-transparent text-[#9a8d78] hover:text-[#5b5043]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-5 py-8">

        {/* ── EVENTS TAB ── */}
        {tab === 'events' && (
          <div>
            <div className="mb-6">
              <h2 className="font-serif text-2xl text-[#2a2018] mb-1">Upcoming Events</h2>
              <p className="text-sm text-[#7a6e5c]">These are events we're staffing in the coming months. Apply now to be considered.</p>
            </div>

            {loading ? (
              <div className="text-center py-12 text-[#9a8d78]">Loading events…</div>
            ) : events.length === 0 ? (
              <div className="bg-white border border-[#e0d4c0] rounded-2xl p-8 text-center">
                <p className="text-2xl mb-2">🎩</p>
                <p className="font-medium text-[#2a2018] mb-1">No upcoming events listed yet</p>
                <p className="text-sm text-[#9a8d78] mb-4">We're always planning new events — apply now and we'll reach out when opportunities come up.</p>
                <button onClick={goApply} className="rounded-full bg-[#2a2018] text-[#f3ead9] font-semibold text-sm px-6 py-2.5 hover:bg-[#3a2e22] transition-colors">
                  Apply Now
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-3 mb-8">
                  {events.map(ev => (
                    <div key={ev.id} className="bg-white border border-[#e0d4c0] rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <p className="font-medium text-[#2a2018]">
                          {formatDate(ev.event_date)}
                          {ev.event_end_date && ev.event_end_date !== ev.event_date && (
                            <span className="text-[#9a8d78]"> – {formatDate(ev.event_end_date)}</span>
                          )}
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-1">
                          {formatTime(ev.event_start_time) && (
                            <span className="text-sm text-[#7a6e5c]">🕐 {formatTime(ev.event_start_time)}</span>
                          )}
                          {ev.event_location && (
                            <span className="text-sm text-[#7a6e5c]">📍 {ev.event_location}</span>
                          )}
                          {ev.event_type && (
                            <span className="text-xs bg-[#f3ead9] text-[#5b5043] rounded-full px-3 py-0.5 font-medium">{ev.event_type}</span>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={goApply}
                        className="rounded-full bg-[#c9a36a] hover:bg-[#b8915a] text-[#2a2018] font-semibold text-sm px-5 py-2 transition-colors whitespace-nowrap self-start sm:self-auto"
                      >
                        Apply Now
                      </button>
                    </div>
                  ))}
                </div>
                <div className="bg-[#2a2018] rounded-2xl p-6 text-center">
                  <p className="font-serif text-xl text-white mb-1">Don't see the right date?</p>
                  <p className="text-sm text-[#c9b99a] mb-4">Apply anyway — we'll keep your application on file and reach out for future events.</p>
                  <button onClick={goApply} className="rounded-full bg-[#c9a36a] hover:bg-[#b8915a] text-[#2a2018] font-semibold text-sm px-6 py-2.5 transition-colors">
                    Apply Now
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* ── APPLY TAB ── */}
        {tab === 'apply' && (
          <div>
            {submitted ? (
              <div className="text-center py-16">
                <div className="w-16 h-16 rounded-full bg-[#c9a36a] flex items-center justify-center mx-auto mb-5">
                  <svg viewBox="0 0 32 32" fill="none" className="w-8 h-8">
                    <path d="M7 16l6 6L25 10" stroke="#2a2018" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </div>
                <h2 className="font-serif text-2xl text-[#2a2018] mb-2">Application Received</h2>
                <p className="text-sm text-[#7a6e5c] max-w-sm mx-auto">
                  Thank you for applying to work with the maddhattery. We review applications within 5–7 business days and will be in touch if we'd like to move forward.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">

                {/* Personal info */}
                <Section title="Personal Information">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field id="first_name" label="First name" required error={errors.first_name}>
                      <input type="text" value={form.first_name} onChange={set('first_name')} placeholder="First" className={input(errors.first_name)} />
                    </Field>
                    <Field id="last_name" label="Last name" required error={errors.last_name}>
                      <input type="text" value={form.last_name} onChange={set('last_name')} placeholder="Last" className={input(errors.last_name)} />
                    </Field>
                    <Field id="email" label="Email address" required error={errors.email} className="sm:col-span-2">
                      <input type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" className={input(errors.email)} />
                    </Field>
                    <Field id="phone" label="Mobile phone" required error={errors.phone}>
                      <input type="tel" value={form.phone} onChange={set('phone')} placeholder="(214) 555-0000" className={input(errors.phone)} />
                    </Field>
                    <Field id="city" label="City">
                      <input type="text" value={form.city} onChange={set('city')} placeholder="City, TX" className={input()} />
                    </Field>
                    <Field id="referral" label="How did you hear about us?" className="sm:col-span-2">
                      <select value={form.referral} onChange={set('referral')} className={select()}>
                        <option value="">— Select —</option>
                        {['Instagram','Friend or colleague','Past event attendee','LinkedIn','Other'].map(o => <option key={o}>{o}</option>)}
                      </select>
                    </Field>
                  </div>
                </Section>

                {/* Availability */}
                <Section title="Availability & Work Preference">
                  <div className="flex flex-col gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#5b5043] mb-2">Days generally available</label>
                      <div className="flex flex-wrap gap-2">
                        {DAYS.map(d => (
                          <label key={d} className="flex items-center gap-1.5 text-sm text-[#5b5043] cursor-pointer">
                            <input type="checkbox" checked={form.avail_days.includes(d)} onChange={() => toggleArr('avail_days', d)} className="accent-[#c9a36a] w-4 h-4" />
                            {d}
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field id="shift_pref" label="Preferred shift length">
                        <select value={form.shift_pref} onChange={set('shift_pref')} className={select()}>
                          <option value="">— Select —</option>
                          {['2–4 hours','4–6 hours','6–8 hours','Flexible / no preference'].map(o => <option key={o}>{o}</option>)}
                        </select>
                      </Field>
                      <Field id="rate" label="Desired hourly rate ($)">
                        <input type="number" value={form.rate} onChange={set('rate')} placeholder="e.g. 20" min={0} className={input()} />
                      </Field>
                      <Field id="travel" label="Willing to travel?" className="sm:col-span-2">
                        <select value={form.travel} onChange={set('travel')} className={select()}>
                          <option value="">— Select —</option>
                          {['Yes, within 50 miles','Yes, anywhere in Texas','Local events only'].map(o => <option key={o}>{o}</option>)}
                        </select>
                      </Field>
                    </div>
                  </div>
                </Section>

                {/* Experience */}
                <Section title="Experience & Skills">
                  <div className="flex flex-col gap-4">
                    <Field id="experience" label="Relevant experience">
                      <textarea value={form.experience} onChange={set('experience')} placeholder="Describe any relevant work experience — event staffing, retail, fashion styling, customer service, etc." className={textarea()} />
                    </Field>
                    <Field id="hat_bar_exp" label="Have you worked a hat bar or similar interactive experience before?">
                      <select value={form.hat_bar_exp} onChange={set('hat_bar_exp')} className={select()}>
                        <option value="">— Select —</option>
                        <option>Yes — with the maddhattery</option>
                        <option>Yes — with another company</option>
                        <option>No, but I'm eager to learn</option>
                      </select>
                    </Field>
                    <div>
                      <label className="block text-xs font-medium text-[#5b5043] mb-2">Skills (check all that apply)</label>
                      <div className="flex flex-wrap gap-x-5 gap-y-2">
                        {SKILLS.map(s => (
                          <label key={s.value} className="flex items-center gap-1.5 text-sm text-[#5b5043] cursor-pointer">
                            <input type="checkbox" checked={form.skills.includes(s.value)} onChange={() => toggleArr('skills', s.value)} className="accent-[#c9a36a] w-4 h-4" />
                            {s.label}
                          </label>
                        ))}
                      </div>
                    </div>
                    <Field id="other_skills" label="Anything else you'd like us to know about your skills or experience?">
                      <textarea value={form.other_skills} onChange={set('other_skills')} placeholder="Optional" className={textarea()} />
                    </Field>
                  </div>
                </Section>

                {/* Background check disclosure */}
                <div className="bg-[#fdf6e8] border border-[#e8d5a3] rounded-2xl p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                      <circle cx="10" cy="10" r="9" stroke="#c9a36a" strokeWidth="1.5"/>
                      <path d="M10 6v4M10 13v1" stroke="#c9a36a" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                    <span className="font-serif text-base font-semibold text-[#2a2018]">Background Check & Employment Verification Disclosure</span>
                  </div>
                  <p className="text-sm text-[#5b5043] leading-relaxed mb-3">
                    By submitting this application, you acknowledge and agree that <strong className="text-[#2a2018]">the maddhattery by VinHaus</strong> will conduct an <strong className="text-[#2a2018]">employment verification and background check</strong> as part of its standard contractor screening process. This check may include:
                  </p>
                  <ul className="text-sm text-[#5b5043] leading-relaxed mb-3 ml-4 flex flex-col gap-1 list-disc">
                    <li>Verification of prior employment history</li>
                    <li>Criminal record search — felony and misdemeanor convictions</li>
                    <li>Identity verification</li>
                  </ul>
                  <p className="text-sm text-[#5b5043] leading-relaxed mb-3">
                    <strong className="text-[#2a2018]">Having a background does not automatically disqualify you.</strong> We evaluate each applicant individually and consider the nature of any offense, how much time has passed, and whether it is relevant to working at our events. A prior record is reviewed in context — not used as an automatic barrier.
                  </p>
                  <p className="text-sm text-[#5b5043] leading-relaxed mb-4">
                    Our screening process complies with applicable Texas law. Your information is used solely for hiring purposes and handled confidentially.
                  </p>

                  {/* Self-disclosure */}
                  <Field id="self_disclosure" label="Is there anything you would like to disclose before we run your background check?">
                    <textarea
                      value={form.self_disclosure}
                      onChange={set('self_disclosure')}
                      placeholder="This is entirely optional. If there is something you believe may appear on your background check that you would like us to know about in context, you are welcome to share it here. Disclosure is viewed positively — it demonstrates honesty and gives us the full picture."
                      className={textarea()}
                    />
                  </Field>
                </div>

                {/* Signature */}
                <div className="bg-white border border-[#e0d4c0] rounded-2xl p-5">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#c9a36a] mb-4 pb-3 border-b border-[#e0d4c0]">Authorization & Signature</p>
                  <div id="field-consent_check" className="mb-4">
                    <label className="flex items-start gap-2.5 cursor-pointer text-sm text-[#5b5043]">
                      <input
                        type="checkbox"
                        checked={form.consent}
                        onChange={e => { setForm(f => ({ ...f, consent: e.target.checked })); setErrors(err => ({ ...err, consent_check: undefined })); }}
                        className="accent-[#c9a36a] w-4 h-4 mt-0.5 shrink-0"
                      />
                      <span>
                        I authorize the maddhattery by VinHaus to conduct an employment verification and background check as described above, and I certify that all information provided in this application is accurate and complete to the best of my knowledge.
                        <span className="text-[#c9a36a] ml-0.5">*</span>
                      </span>
                    </label>
                    {errors.consent_check && <p className="text-xs text-red-600 mt-1 ml-6">{errors.consent_check}</p>}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field id="signature" label="Full legal name (typed signature)" required error={errors.signature}>
                      <input type="text" value={form.signature} onChange={set('signature')} placeholder="Type your full name" className={input(errors.signature)} />
                    </Field>
                    <Field id="sig_date" label="Date" required error={errors.sig_date}>
                      <input type="date" value={form.sig_date} onChange={set('sig_date')} className={input(errors.sig_date)} />
                    </Field>
                  </div>
                </div>

                <div className="flex flex-col items-center gap-2 pt-2 pb-6">
                  <button type="submit" disabled={sending} className="rounded-full bg-[#2a2018] hover:bg-[#3a2e22] text-[#f3ead9] font-semibold text-sm px-10 py-3 transition-colors disabled:opacity-60 disabled:cursor-not-allowed">
                    {sending ? 'Submitting…' : 'Submit Application'}
                  </button>
                  <p className="text-xs text-[#9a8d78]">We review applications within 5–7 business days and will reach out if we'd like to move forward.</p>
                </div>

              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ── Small shared sub-components ────────────────────────────────────────────
const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="bg-white border border-[#e0d4c0] rounded-2xl p-5">
    <p className="text-xs font-semibold uppercase tracking-widest text-[#c9a36a] mb-4 pb-3 border-b border-[#e0d4c0]">{title}</p>
    {children}
  </div>
);

const Field: React.FC<{ id: string; label: string; required?: boolean; error?: string; className?: string; children: React.ReactNode }> = ({
  id, label, required, error, className, children
}) => (
  <div id={`field-${id}`} className={`flex flex-col gap-1 ${className ?? ''}`}>
    <label className="text-xs font-medium text-[#5b5043] tracking-wide">
      {label}{required && <span className="text-[#c9a36a] ml-0.5">*</span>}
    </label>
    {children}
    {error && <p className="text-xs text-red-600">{error}</p>}
  </div>
);

const baseInput = 'w-full bg-white border-[1.5px] rounded-lg text-[#2a2018] text-sm px-3 py-2 outline-none font-sans transition-colors focus:border-[#c9a36a]';
const input  = (err?: string) => `${baseInput} ${err ? 'border-red-500' : 'border-[#e0d4c0]'}`;
const select = (err?: string) => `${baseInput} ${err ? 'border-red-500' : 'border-[#e0d4c0]'} appearance-none bg-[image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%23c9a36a' stroke-width='1.5' fill='none' stroke-linecap='round'/%3E%3C/svg%3E")] bg-no-repeat bg-[right_12px_center] pr-8`;
const textarea = (err?: string) => `${baseInput} ${err ? 'border-red-500' : 'border-[#e0d4c0]'} resize-y min-h-[80px]`;

export default Careers;
