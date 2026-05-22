import Link from 'next/link';
import { ArrowRight, PlaneTakeoff, ShieldCheck, Sparkles, Ticket } from 'lucide-react';
import SearchForm from '@/components/SearchForm';

export default function Home() {
  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.18),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(15,23,42,0.06),transparent_28%)]" />
      <div className="relative mx-auto flex max-w-7xl flex-col gap-12 px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div className="space-y-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white/80 px-4 py-2 text-sm font-medium text-sky-800 shadow-sm backdrop-blur">
              <Sparkles className="h-4 w-4" />
              Built for a cloud-native airline booking project
            </div>
            <div className="space-y-5">
              <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
                Search, book, and manage flights with one smooth travel experience.
              </h1>
              <p className="max-w-2xl text-lg leading-8 text-slate-600 sm:text-xl">
                AeroLink connects your university project to a real booking flow with flight search, secure authentication,
                payments, baggage handling, and booking history.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href="/flights"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-6 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-sky-500"
              >
                Browse Flights
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-sky-200 hover:text-sky-700"
              >
                Sign In
              </Link>
            </div>

            <div className="max-w-3xl pt-4">
              <SearchForm />
            </div>
          </div>

          <div className="rounded-3xl border border-white/70 bg-white/90 p-6 shadow-soft backdrop-blur">
            <div className="rounded-2xl bg-slate-950 p-6 text-white">
              <div className="mb-6 flex items-center gap-3 text-sky-300">
                <PlaneTakeoff className="h-5 w-5" />
                <span className="text-sm font-semibold uppercase tracking-[0.2em]">AeroLink Control Center</span>
              </div>
              <div className="space-y-4 text-sm text-slate-200">
                <div className="rounded-2xl bg-white/5 p-4">
                  <p className="text-xs uppercase tracking-[0.2em] text-sky-300">Gateway</p>
                  <p className="mt-1 font-medium">All requests route through http://localhost:8080</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl bg-white/5 p-4">
                    <ShieldCheck className="mb-3 h-5 w-5 text-sky-300" />
                    <p className="font-medium">JWT auth ready</p>
                  </div>
                  <div className="rounded-2xl bg-white/5 p-4">
                    <Ticket className="mb-3 h-5 w-5 text-sky-300" />
                    <p className="font-medium">Booking flow prepared</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
