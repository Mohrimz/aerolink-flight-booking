'use client';

import { useState } from 'react';
import Link from 'next/link';

export default function SearchForm() {
  const [formData, setFormData] = useState({
    origin: '',
    destination: '',
    date: ''
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  return (
    <form className="bg-white rounded-lg shadow-lg p-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div>
          <label className="block text-gray-700 font-semibold mb-2">From</label>
          <input
            type="text"
            name="origin"
            placeholder="New York"
            value={formData.origin}
            onChange={handleChange}
            className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-gray-700 font-semibold mb-2">To</label>
          <input
            type="text"
            name="destination"
            placeholder="Los Angeles"
            value={formData.destination}
            onChange={handleChange}
            className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-gray-700 font-semibold mb-2">Date</label>
          <input
            type="date"
            name="date"
            value={formData.date}
            onChange={handleChange}
            className="w-full border rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>
      <div className="flex gap-4">
        <Link href="/flights" className="flex-1 bg-blue-500 text-white font-semibold py-3 rounded hover:bg-blue-600 text-center">
          Search Flights
        </Link>
      </div>
    </form>
  );
}
