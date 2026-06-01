'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Search } from 'lucide-react';

const inputClass =
  'min-h-[52px] w-full rounded-2xl border border-sand-line bg-white px-4 py-3 text-base outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100';

export default function SearchForm() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    origin: '',
    destination: '',
    date: ''
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();

    if (formData.origin.trim()) {
      params.set('origin', formData.origin.trim());
    }

    if (formData.destination.trim()) {
      params.set('destination', formData.destination.trim());
    }

    if (formData.date) {
      params.set('date', formData.date);
    }

    router.push(`/flights${params.toString() ? `?${params.toString()}` : ''}`);
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-3xl border border-sand-line bg-white p-5 shadow-card sm:p-6">
      <div className="mb-5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">
        <Search className="h-4 w-4" />
        Search flights
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div>
          <label className="mb-2 block text-sm font-semibold text-ink">From</label>
          <input
            type="text"
            name="origin"
            placeholder="LHR or London"
            value={formData.origin}
            onChange={handleChange}
            className={inputClass}
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-semibold text-ink">To</label>
          <input
            type="text"
            name="destination"
            placeholder="CMB or Colombo"
            value={formData.destination}
            onChange={handleChange}
            className={inputClass}
          />
        </div>
        <div>
          <label className="mb-2 block text-sm font-semibold text-ink">Date</label>
          <input
            type="date"
            name="date"
            value={formData.date}
            onChange={handleChange}
            className={inputClass}
          />
        </div>
      </div>

      <button
        type="submit"
        className="mt-6 inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-4 py-3 font-semibold text-white shadow-glow transition hover:bg-brand-700"
      >
        Search flights
        <ArrowRight className="h-4 w-4" />
      </button>
    </form>
  );
}
