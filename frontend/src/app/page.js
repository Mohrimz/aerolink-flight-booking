'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { PlaneTakeoff } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { roleHomePath } from '@/lib/utils';

/**
 * Auth-first entry point. Logged-out visitors are sent to the login screen;
 * authenticated users are routed straight to their role dashboard.
 */
export default function Home() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) {
      return;
    }

    if (!user) {
      router.replace('/login');
      return;
    }

    router.replace(roleHomePath(user));
  }, [loading, user, router]);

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
