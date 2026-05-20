import Navbar from '@/components/Navbar';
import Link from 'next/link';

export default function ConfirmationPage() {
  return (
    <div>
      <Navbar />
      <div className="min-h-screen bg-gray-50 py-12">
        <div className="container mx-auto px-4 max-w-md text-center">
          <div className="bg-white rounded-lg shadow p-8">
            <div className="text-5xl mb-4">✅</div>
            <h1 className="text-4xl font-bold mb-4">Booking Confirmed!</h1>
            <p className="text-gray-600 mb-4">
              Your flight booking and payment have been processed successfully.
            </p>
            <p className="text-gray-600 mb-8">
              A confirmation email has been sent to your email address.
            </p>
            <div className="bg-blue-50 border border-blue-200 rounded p-4 mb-6">
              <p className="text-sm text-gray-700">
                <strong>Confirmation Number:</strong> #CONF-2024-001
              </p>
            </div>
            <Link href="/" className="bg-blue-500 text-white font-semibold py-2 px-6 rounded hover:bg-blue-600">
              Return Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
