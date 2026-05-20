import Link from 'next/link';

export default function FlightCard({ flight }) {
  return (
    <div className="bg-white rounded-lg shadow hover:shadow-lg transition-shadow p-4">
      <h3 className="text-xl font-bold mb-2">
        {flight.origin} → {flight.destination}
      </h3>
      <div className="text-gray-600 mb-4">
        <p><strong>Flight ID:</strong> {flight.id}</p>
        <p><strong>Total Seats:</strong> {flight.seatsTotal}</p>
        <p><strong>Available:</strong> <span className="text-green-600">{flight.seatsAvailable}</span></p>
      </div>
      <Link
        href="/booking"
        className="w-full bg-blue-500 text-white font-semibold py-2 rounded hover:bg-blue-600 block text-center"
      >
        Book Now
      </Link>
    </div>
  );
}
