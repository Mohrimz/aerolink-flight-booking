import Navbar from '@/components/Navbar';
import SearchForm from '@/components/SearchForm';

export default function Home() {
  return (
    <div>
      <Navbar />
      <div className="min-h-screen bg-gradient-to-br from-blue-500 to-purple-600">
        <div className="container mx-auto px-4 py-20">
          <h1 className="text-5xl font-bold text-white mb-4">Find Your Flight</h1>
          <p className="text-xl text-blue-100 mb-8">Book your next adventure with Aerolink</p>
          <SearchForm />
        </div>
      </div>
    </div>
  );
}
