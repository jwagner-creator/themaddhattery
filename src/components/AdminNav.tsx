import React from 'react';
import { Link, useLocation } from 'react-router-dom';

const NAV_LINKS = [
  { to: '/maddhattery-admin', label: 'Gallery' },
  { to: '/maddhattery-admin/quotes', label: 'Quote requests' },
  { to: '/maddhattery-admin/bookings', label: 'Proposals' },
  { to: '/maddhattery-admin/events', label: 'Event manager' },
  { to: '/maddhattery-admin/photos', label: 'Hat-bar photos' },
  { to: '/maddhattery-admin/design', label: 'Hat design' },
  { to: '/maddhattery-admin/addons', label: 'Add-ons' },
  { to: '/maddhattery-admin/staff', label: 'Staff roster' },
  { to: '/maddhattery-admin/shifts', label: 'Shift schedule' },
  { to: '/maddhattery-admin/testimonials', label: 'Testimonials' },
  { to: '/maddhattery-admin/vcards', label: 'Staff QR cards' },
  { to: '/', label: 'View site' },
];

interface AdminNavProps {
  title: string;
  onSignOut?: () => void;
}

const AdminNav: React.FC<AdminNavProps> = ({ title, onSignOut }) => {
  const location = useLocation();

  return (
    <header className="bg-[#2a2018] text-[#f3ead9]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5">
        <div className="flex items-start justify-between mb-3">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-[#c9a36a]">the maddhattery</p>
            <h1 className="font-serif text-2xl">{title}</h1>
          </div>
          {onSignOut && (
            <button onClick={onSignOut} className="text-sm border border-[#5b5043] rounded-full px-4 py-2 hover:bg-[#3a2e22] transition-colors mt-1">
              Sign out
            </button>
          )}
        </div>
        <nav className="flex gap-2 flex-wrap">
          {NAV_LINKS.map(l => {
            const active = l.to === '/maddhattery-admin'
              ? location.pathname === '/maddhattery-admin'
              : location.pathname.startsWith(l.to);
            return (
              <Link
                key={l.to}
                to={l.to}
                className={`text-sm rounded-full px-4 py-2 transition-colors ${
                  active
                    ? 'bg-[#c9a36a]/20 border border-[#c9a36a] text-[#c9a36a]'
                    : 'border border-[#5b5043] hover:bg-[#3a2e22]'
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
};

export default AdminNav;
