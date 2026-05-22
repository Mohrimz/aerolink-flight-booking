'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Search } from 'lucide-react';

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
    <form onSubmit={handleSubmit} className="rounded-3xl border border-slate-200 bg-white p-6 shadow-soft">
      <div className="mb-6 flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.2em] text-sky-700">
        <Search className="h-4 w-4" />
        Search flights
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div>
          <label className="mb-2 block font-semibold text-slate-700">From</label>
          <input
            type="text"
            name="origin"
            placeholder="LHR or London"
            value={formData.origin}
            onChange={handleChange}
            className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
          />
        </div>
        <div>
          <label className="mb-2 block font-semibold text-slate-700">To</label>
          <input
            type="text"
            name="destination"
            placeholder="CMB or Colombo"
            value={formData.destination}
            onChange={handleChange}
            className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
          />
        </div>
        <div>
          <label className="mb-2 block font-semibold text-slate-700">Date</label>
          <input
            type="date"
            name="date"
            value={formData.date}
            onChange={handleChange}
            className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
          />
        </div>
      </div>

      <div className="mt-6 flex gap-4">
        <button type="submit" className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-3 font-semibold text-white transition hover:bg-sky-500">
          Search Flights
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </form>
  );
}
