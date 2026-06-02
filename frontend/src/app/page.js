'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from 'react-oidc-context';
import { PlaneTakeoff } from 'lucide-react';

/**
 * Auth-first entry point. This is also the OIDC redirect_uri (window.location.origin),
 * so react-oidc-context completes the code exchange here; once done we route the
 * user to their role dashboard (ADMIN -> /admin, else -> /flights) or to /login.
 */
export default function Home() {
  const auth = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (auth.isLoading) {
      return;
    }

    if (!auth.isAuthenticated) {
      router.replace('/login');
      return;
    }

    const groups = auth.user?.profile?.['cognito:groups'] || [];
    router.replace(groups.includes('ADMIN') ? '/admin' : '/flights');
  }, [auth.isLoading, auth.isAuthenticated, auth.user, router]);

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ink text-white shadow-soft">
        <PlaneTakeoff className="h-6 w-6" />
      </span>
      <div>
        <p className="text-lg font-display font-semibold text-ink">AeroLink</p>
        <p className="mt-1 flex items-center justify-center gap-2 text-sm text-ink-muted">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
          Preparing your journey…
        </p>
      </div>
    </div>
  );
}
