'use client';

import { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import FlightCard from '@/components/FlightCard';
import { getAllFlights } from '@/lib/api';

export default function FlightsPage() {
  const [flights, setFlights] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchFlights = async () => {
      try {
        const data = await getAllFlights();
        setFlights(data);
      } catch (err) {
        console.error('Failed to fetch flights:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchFlights();
  }, []);

  return (
    <div>
      <Navbar />
      <div className="min-h-screen bg-gray-50 py-12">
        <div className="container mx-auto px-4">
          <h1 className="text-4xl font-bold mb-8">Available Flights</h1>
          {loading ? (
            <p className="text-lg">Loading flights...</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {flights.map((flight) => (
                <FlightCard key={flight.id} flight={flight} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
