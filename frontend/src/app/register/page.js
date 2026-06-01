'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, PlaneTakeoff } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import { getApiErrorMessage, roleHomePath } from '@/lib/utils';

function isValidEmail(email) {
  return /[^\s@]+@[^\s@]+\.[^\s@]+/.test(email);
}

function isValidPassword(password) {
  return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,100}$/.test(password);
}

const inputClass =
  'min-h-[52px] w-full rounded-2xl border border-sand-line bg-white px-4 py-3 text-base outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100';

export default function RegisterPage() {
  const router = useRouter();
  const { register, user } = useAuth();
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [loading, setLoading] = useState(false);

  // Authenticated users shouldn't see the registration form.
  useEffect(() => {
    if (user) {
      router.replace(roleHomePath(user));
    }
  }, [router, user]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      toast.error('First name and last name are required');
      return;
    }

    if (!isValidEmail(formData.email)) {
      toast.error('Enter a valid email address');
      return;
    }

    if (!isValidPassword(formData.password)) {
      toast.error('Password must be 8+ characters and include uppercase, lowercase, and a digit');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setLoading(true);

    try {
      await register({
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim() || undefined,
        password: formData.password,
      });

      toast.success('Account created. Please sign in.');
      router.push('/login');
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-xl">
        <div className="mb-8 flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ink text-white shadow-soft">
            <PlaneTakeoff className="h-6 w-6" />
          </span>
          <h1 className="mt-4 font-display text-3xl font-semibold tracking-tight text-ink">AeroLink</h1>
          <p className="mt-1 text-sm text-ink-muted">Create your account and start exploring.</p>
        </div>

        <div className="rounded-3xl border border-sand-line bg-white/90 p-6 shadow-card backdrop-blur sm:p-8">
          <h2 className="font-display text-2xl font-semibold text-ink">Create account</h2>
          <p className="mt-1 text-sm text-ink-muted">Register to book flights and track your trips.</p>

          <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2" noValidate>
            <div>
              <label className="mb-2 block text-sm font-semibold text-ink">First name</label>
              <input type="text" name="firstName" value={formData.firstName} onChange={handleChange} placeholder="Jane" className={inputClass} />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-ink">Last name</label>
              <input type="text" name="lastName" value={formData.lastName} onChange={handleChange} placeholder="Doe" className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-2 block text-sm font-semibold text-ink">Email</label>
              <input type="email" name="email" autoComplete="email" value={formData.email} onChange={handleChange} placeholder="you@example.com" className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-2 block text-sm font-semibold text-ink">Phone <span className="font-normal text-ink-muted">(optional)</span></label>
              <input type="text" name="phone" value={formData.phone} onChange={handleChange} placeholder="+44 7700 900000" className={inputClass} />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-ink">Password</label>
              <input type="password" name="password" autoComplete="new-password" value={formData.password} onChange={handleChange} placeholder="••••••••" className={inputClass} />
            </div>
            <div>
              <label className="mb-2 block text-sm font-semibold text-ink">Confirm password</label>
              <input type="password" name="confirmPassword" autoComplete="new-password" value={formData.confirmPassword} onChange={handleChange} placeholder="••••••••" className={inputClass} />
            </div>
            <p className="sm:col-span-2 text-xs text-ink-muted">
              Use 8+ characters with uppercase, lowercase, and a number.
            </p>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-4 py-3 text-base font-semibold text-white shadow-glow transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Creating account…
                  </>
                ) : (
                  <>
                    Create account
                    <ArrowRight className="h-5 w-5" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        <p className="mt-6 text-center text-sm text-ink-muted">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-brand-700 transition hover:text-brand-600">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
