"use client";

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, PlaneTakeoff, X, LogOut, LayoutDashboard, Ticket, Plane } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, loading } = useAuth();
  const [isOpen, setIsOpen] = useState(false);

  const isAuthenticated = Boolean(user);

  const visibleLinks = useMemo(() => {
    if (!isAuthenticated) {
      return [];
    }
    const links = [
      { href: '/flights', label: 'Flights', icon: Plane },
      { href: '/my-bookings', label: 'My Bookings', icon: Ticket },
    ];
    if (user?.role === 'ADMIN') {
      links.push({ href: '/admin', label: 'Admin', icon: LayoutDashboard, admin: true });
    }
    return links;
  }, [isAuthenticated, user]);

  const displayName = user?.first_name || user?.firstName || user?.email;

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Logged out successfully');
      router.replace('/login');
    } catch (error) {
      toast.error('Unable to log out right now');
    } finally {
      setIsOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-sand-line bg-sand/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-ink text-white shadow-soft">
            <PlaneTakeoff className="h-5 w-5" />
          </span>
          <span>
            <span className="block font-display text-lg font-semibold tracking-tight text-ink">AeroLink</span>
            <span className="block text-xs text-ink-muted">Premium flight booking</span>
          </span>
        </Link>

        {isAuthenticated ? (
          <>
            <nav className="hidden items-center gap-2 md:flex">
              {visibleLinks.map((link) => {
                const active = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                      active
                        ? 'bg-ink text-white'
                        : link.admin
                        ? 'text-brand-700 hover:bg-brand-50 hover:text-brand-800'
                        : 'text-ink-soft hover:bg-sand-deep hover:text-ink'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      {link.icon ? <link.icon className="h-4 w-4" /> : null}
                      {link.label}
                    </span>
                  </Link>
                );
              })}
            </nav>

            <div className="hidden items-center gap-3 md:flex">
              <div className="hidden items-center gap-2 rounded-full bg-sand-deep px-4 py-2 text-sm font-medium text-ink lg:flex">
                <span>{displayName}</span>
                {user.role === 'ADMIN' ? (
                  <span className="ml-1 inline-flex items-center rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-700">
                    Admin
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-full border border-sand-line px-4 py-2 text-sm font-semibold text-ink-soft transition hover:border-brand-300 hover:text-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>

            <button
              type="button"
              className="inline-flex items-center justify-center rounded-xl border border-sand-line p-2.5 text-ink-soft md:hidden"
              onClick={() => setIsOpen((current) => !current)}
              aria-label="Toggle navigation"
              aria-expanded={isOpen}
            >
              {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </>
        ) : null}
      </div>

      {isAuthenticated && isOpen ? (
        <div className="border-t border-sand-line bg-sand md:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-4 sm:px-6 lg:px-8">
            <div className="mb-1 flex items-center gap-2 px-1 text-sm font-medium text-ink">
              {displayName}
              {user.role === 'ADMIN' ? (
                <span className="inline-flex items-center rounded-full bg-brand-100 px-2 py-0.5 text-xs font-semibold text-brand-700">
                  Admin
                </span>
              ) : null}
            </div>
            {visibleLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsOpen(false)}
                className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium ${
                  pathname === link.href
                    ? 'bg-ink text-white'
                    : link.admin
                    ? 'bg-brand-50 text-brand-700'
                    : 'bg-white text-ink-soft'
                }`}
              >
                {link.icon ? <link.icon className="h-4 w-4" /> : null}
                {link.label}
              </Link>
            ))}

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-sand-line px-4 py-3 text-sm font-semibold text-ink-soft"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>
      ) : null}
    </header>
  );
}
