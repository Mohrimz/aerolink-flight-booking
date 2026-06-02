'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

// Registration is handled by the Cognito Hosted UI ("Sign in / Register" on /login),
// so this legacy route just forwards there.
export default function RegisterPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/login');
  }, [router]);

  return <div className="p-10 text-center text-ink-muted">Redirecting to sign in…</div>;
}
