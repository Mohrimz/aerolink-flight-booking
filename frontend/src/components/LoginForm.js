'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Lock, Mail, PlaneTakeoff } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import { getApiErrorMessage, roleHomePath } from '@/lib/utils';

function isValidEmail(email) {
  return /[^\s@]+@[^\s@]+\.[^\s@]+/.test(email);
}

export default function LoginForm({ nextPath = '' }) {
  const router = useRouter();
  const { login, user } = useAuth();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  // If the visitor is already authenticated, skip the form entirely.
  useEffect(() => {
    if (user) {
      router.replace(nextPath || roleHomePath(user));
    }
  }, [nextPath, router, user]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
  };

  const validate = () => {
    const nextErrors = {};
    if (!isValidEmail(formData.email)) {
      nextErrors.email = 'Enter a valid email address';
    }
    if (!formData.password.trim()) {
      nextErrors.password = 'Password is required';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!validate()) {
      return;
    }

    setLoading(true);

    try {
      const response = await login({ email: formData.email.trim(), password: formData.password });
      toast.success('Welcome back to AeroLink');
      router.replace(nextPath || roleHomePath(response.user));
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ink text-white shadow-soft">
            <PlaneTakeoff className="h-6 w-6" />
          </span>
          <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight text-ink">AeroLink</h1>
          <p className="mt-1 text-sm text-ink-muted">Your premium travel companion.</p>
        </div>

        <div className="rounded-3xl border border-sand-line bg-white/90 p-6 shadow-card backdrop-blur sm:p-8">
          <h2 className="font-display text-2xl font-semibold text-ink">Sign in</h2>
          <p className="mt-1 text-sm text-ink-muted">Enter your details to access your account.</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-semibold text-ink">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted" />
                <input
                  id="email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="you@example.com"
                  className={`min-h-[52px] w-full rounded-2xl border bg-white pl-12 pr-4 py-3 text-base outline-none transition focus:ring-4 ${
                    errors.email
                      ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
                      : 'border-sand-line focus:border-brand-400 focus:ring-brand-100'
                  }`}
                />
              </div>
              {errors.email ? <p className="mt-1.5 text-sm text-red-600">{errors.email}</p> : null}
            </div>

            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-semibold text-ink">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-muted" />
                <input
                  id="password"
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className={`min-h-[52px] w-full rounded-2xl border bg-white pl-12 pr-4 py-3 text-base outline-none transition focus:ring-4 ${
                    errors.password
                      ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
                      : 'border-sand-line focus:border-brand-400 focus:ring-brand-100'
                  }`}
                />
              </div>
              {errors.password ? <p className="mt-1.5 text-sm text-red-600">{errors.password}</p> : null}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-4 py-3 text-base font-semibold text-white shadow-glow transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight className="h-5 w-5" />
                </>
              )}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-ink-muted">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="font-semibold text-brand-700 transition hover:text-brand-600">
            Register
          </Link>
        </p>
      </div>
    </div>
  );
}
