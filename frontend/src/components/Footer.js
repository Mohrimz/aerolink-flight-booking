'use client';

import Link from 'next/link';
import { PlaneTakeoff } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-white/70 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">
            <PlaneTakeoff className="h-4 w-4 text-sky-600" />
            AeroLink
          </div>
          <p className="mt-2 max-w-xl text-sm text-slate-500">
            Final year airline booking frontend built with Next.js, Tailwind CSS, and an API gateway architecture.
          </p>
        </div>

        <div className="flex flex-wrap gap-4 text-sm font-medium text-slate-600">
          <Link href="/flights" className="transition hover:text-sky-700">
            Flights
          </Link>
          <Link href="/login" className="transition hover:text-sky-700">
            Login
          </Link>
          <Link href="/register" className="transition hover:text-sky-700">
            Register
          </Link>
        </div>
      </div>
    </footer>
  );
}