'use client';

import { usePathname } from 'next/navigation';
import { useAuth } from 'react-oidc-context';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

// Public auth screens never show the app chrome, even mid-redirect.
const AUTH_ROUTES = ['/login', '/register'];

/**
 * Renders the global navigation and footer only for authenticated sessions.
 * Logged-out visitors (and the login/register screens) get a clean,
 * chrome-free layout.
 */
export default function AppShell({ children }) {
  const auth = useAuth();
  const pathname = usePathname();

  const isAuthRoute = AUTH_ROUTES.includes(pathname);
  const showChrome = auth.isAuthenticated && !isAuthRoute;

  return (
    <div className="flex min-h-screen flex-col bg-sand font-sans text-ink antialiased">
      {showChrome ? <Navbar /> : null}
      <main className="flex-1">{children}</main>
      {showChrome ? <Footer /> : null}
    </div>
  );
}
