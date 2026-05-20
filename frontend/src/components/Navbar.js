import Link from 'next/link';

export default function Navbar() {
  return (
    <nav className="bg-blue-600 text-white shadow-md">
      <div className="container mx-auto px-4 py-4 flex justify-between items-center">
        <Link href="/" className="text-2xl font-bold">
          ✈️ Aerolink
        </Link>
        <div className="flex gap-6">
          <Link href="/flights" className="hover:text-blue-200">
            Flights
          </Link>
          <Link href="/booking" className="hover:text-blue-200">
            Booking
          </Link>
          <Link href="/payment" className="hover:text-blue-200">
            Payment
          </Link>
        </div>
      </div>
    </nav>
  );
}
