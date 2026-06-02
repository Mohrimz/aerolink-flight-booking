'use client';

import { useAuth } from 'react-oidc-context';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminRoute({ children }) {
  const auth = useAuth();
  const router = useRouter();
  const isAdmin = (auth.user?.profile?.['cognito:groups'] || []).includes('ADMIN');

  useEffect(() => {
    if (!auth.isLoading) {
      if (!auth.isAuthenticated) router.replace('/login');
      else if (!isAdmin) router.replace('/flights');
    }
  }, [auth.isLoading, auth.isAuthenticated, isAdmin, router]);

  if (auth.isLoading) return <div className="p-10 text-center">Loading…</div>;
  if (!auth.isAuthenticated || !isAdmin) return null;
  return children;
}
