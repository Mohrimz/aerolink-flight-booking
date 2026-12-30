'use client';

import Link from 'next/link';
import { Facebook, Globe, Instagram, Mail, MapPin, PhoneCall, PlaneTakeoff, Twitter } from 'lucide-react';

const exploreLinks = [
  { href: '/flights', label: 'Search flights' },
  { href: '/my-bookings', label: 'My bookings' },
  { href: '/login', label: 'Sign in' },
  { href: '/register', label: 'Create account' },
];

const supportLinks = [
  { href: '#', label: 'Help centre' },
  { href: '#', label: 'Baggage policy' },
  { href: '#', label: 'Refunds & cancellations' },
  { href: '#', label: 'Travel advisories' },
];

const socials = [
  { href: '#', label: 'Twitter', icon: Twitter },
  { href: '#', label: 'Instagram', icon: Instagram },
  { href: '#', label: 'Facebook', icon: Facebook },
];

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-sand-line bg-ink text-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          {/* Brand + statement */}
          <div className="max-w-sm">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-glow">
                <PlaneTakeoff className="h-5 w-5" />
              </span>
              <span className="font-display text-xl font-semibold tracking-tight">AeroLink</span>
            </div>
            <p className="mt-4 text-sm leading-6 text-white/70">
              Effortless journeys, thoughtfully designed. We bring fares, seats, and travel details together so you can
              book with confidence and fly with ease.
            </p>
            <div className="mt-5 flex items-center gap-3">
              {socials.map((social) => (
                <Link
                  key={social.label}
                  href={social.href}
                  aria-label={social.label}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-white/70 transition hover:border-brand-400 hover:bg-white/5 hover:text-white"
                >
                  <social.icon className="h-4 w-4" />
                </Link>
              ))}
            </div>
          </div>

          {/* Explore */}
          <div>
            <h3 className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-white/60">Explore</h3>
            <ul className="mt-4 space-y-3 text-sm">
              {exploreLinks.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="text-white/75 transition hover:text-brand-300">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Support */}
          <div>
            <h3 className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-white/60">Support</h3>
            <ul className="mt-4 space-y-3 text-sm">
              {supportLinks.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className="text-white/75 transition hover:text-brand-300">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-white/60">
              Get in touch
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-white/75">
              <li className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                <a href="mailto:hello@aerolink.travel" className="transition hover:text-brand-300">
                  hello@aerolink.travel
                </a>
              </li>
              <li className="flex items-start gap-3">
                <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                <span>+44 20 7946 0000</span>
              </li>
              <li className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                <span>Terminal House, London, UK</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-4 border-t border-white/10 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-white/50">&copy; {new Date().getFullYear()} AeroLink. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-white/50">
            <Link href="#" className="transition hover:text-brand-300">
              Privacy
            </Link>
            <Link href="#" className="transition hover:text-brand-300">
              Terms
            </Link>
            <Link href="#" className="transition hover:text-brand-300">
              Cookies
            </Link>
            <span className="flex items-center gap-1.5">
              <Globe className="h-4 w-4" />
              English (UK)
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
