'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import LoadingSpinner from '@/components/LoadingSpinner';
import { useAuth } from '@/contexts/AuthContext';

export default function AdminRoute({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { loading, user } = useAuth();

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    } else if (!loading && user && user.role !== 'ADMIN') {
      router.replace('/?denied=admin');
    }
  }, [loading, pathname, router, user]);

  if (loading || !user || user.role !== 'ADMIN') {
    return (
      <div className="flex min-h-[50vh] items-center justify-center px-4 py-10">
        <LoadingSpinner label="Verifying admin access" />
      </div>
    );
  }

  return children;
}
