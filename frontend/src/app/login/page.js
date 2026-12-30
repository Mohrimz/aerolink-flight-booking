'use client';

import { useAuth } from 'react-oidc-context';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { isCognitoConfigured } from '@/lib/cognitoConfig';

export default function LoginPage() {
  const auth = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (auth.isAuthenticated) {
      // read groups for role-based redirect
      const groups = auth.user?.profile?.['cognito:groups'] || [];
      router.replace(groups.includes('ADMIN') ? '/admin' : '/flights');
    }
  }, [auth.isAuthenticated, auth.user, router]);

  if (auth.isLoading) return <div className="p-10 text-center">Loading…</div>;
  if (auth.error) return <div className="p-10 text-center text-red-600">Error: {auth.error.message}</div>;

  if (!isCognitoConfigured) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-semibold text-slate-950">Sign-in is not set up yet</h1>
          <p className="mt-2 text-sm text-slate-500">
            Add your Amazon Cognito user pool and app client IDs to <code>.env</code> and rebuild the
            frontend. The steps are in <code>frontend/README.md</code>.
          </p>
          <Link
            href="/flights"
            className="mt-6 block w-full rounded-full bg-amber-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-amber-500"
          >
            Browse flights
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-950">Sign in to AeroLink</h1>
        <p className="mt-2 text-sm text-slate-500">You'll be redirected to our secure login.</p>
        <button
          onClick={() => auth.signinRedirect()}
          className="mt-6 w-full rounded-full bg-amber-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-amber-500"
        >
          Sign in / Register
        </button>
      </div>
    </div>
  );
}
