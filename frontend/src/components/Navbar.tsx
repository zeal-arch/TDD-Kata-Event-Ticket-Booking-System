import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    setMobileMenuOpen(false);
    logout();
    navigate('/login');
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `block rounded-md px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-bms-crimson text-white'
        : 'text-slate-200 hover:bg-white/10 hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-bms-charcoal text-white shadow-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-2.5 shrink-0"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-bms-crimson text-white shadow-xs">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-5 w-5"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 1 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 1 0 0-4V8Z"
              />
            </svg>
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold tracking-tight text-white">TicketPulse</span>
            <span className="hidden sm:inline-block rounded bg-white/10 px-2 py-0.5 text-[11px] font-medium text-slate-200">
              Live Events
            </span>
          </div>
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <NavLink to="/" end className={linkClass}>
                Events
              </NavLink>
              <NavLink to="/bookings" className={linkClass}>
                My Bookings
              </NavLink>
              {user.role === 'admin' && (
                <NavLink to="/admin" className={linkClass}>
                  Admin
                </NavLink>
              )}
              <div className="ml-3 flex items-center gap-3 border-l border-white/15 pl-3">
                <div className="text-right">
                  <p className="text-xs font-semibold text-white">{user.name}</p>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-bms-crimson">
                    {user.role}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-md border border-white/25 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Log out
                </button>
              </div>
            </>
          ) : (
            <>
              <NavLink to="/login" className={linkClass}>
                Log in
              </NavLink>
              <NavLink to="/register" className={linkClass}>
                Register
              </NavLink>
            </>
          )}
        </nav>

        {/* Mobile menu toggle */}
        <button
          type="button"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileMenuOpen}
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="rounded-md p-2 text-slate-200 hover:bg-white/10 hover:text-white md:hidden cursor-pointer"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="h-6 w-6"
          >
            {mobileMenuOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-white/10 bg-bms-navy px-4 py-3 md:hidden">
          {user ? (
            <div className="space-y-1.5">
              <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2.5">
                <div>
                  <p className="text-sm font-semibold text-white">{user.name}</p>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-bms-crimson">
                    {user.role}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-md border border-white/25 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
                >
                  Log out
                </button>
              </div>
              <NavLink
                to="/"
                end
                className={linkClass}
                onClick={() => setMobileMenuOpen(false)}
              >
                Events
              </NavLink>
              <NavLink
                to="/bookings"
                className={linkClass}
                onClick={() => setMobileMenuOpen(false)}
              >
                My Bookings
              </NavLink>
              {user.role === 'admin' && (
                <NavLink
                  to="/admin"
                  className={linkClass}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Admin
                </NavLink>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <NavLink
                to="/login"
                className={linkClass}
                onClick={() => setMobileMenuOpen(false)}
              >
                Log in
              </NavLink>
              <NavLink
                to="/register"
                className={linkClass}
                onClick={() => setMobileMenuOpen(false)}
              >
                Register
              </NavLink>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
