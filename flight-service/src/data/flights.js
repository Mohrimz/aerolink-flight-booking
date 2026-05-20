// flight-service/src/data/flights.js
// Sample flight data — in production this would come from PostgreSQL.
// For now we use an in-memory array so the service runs without a database.

const flights = [
  {
    id: 'FL001',
    flightNumber: 'AL101',
    airline: 'AeroLink Airways',
    origin: 'LHR',
    originCity: 'London',
    destination: 'CMB',
    destinationCity: 'Colombo',
    departureTime: '2026-07-15T08:00:00Z',
    arrivalTime: '2026-07-15T22:00:00Z',
    durationMinutes: 720,
    aircraft: 'Boeing 777-300ER',
    totalSeats: 300,
    availableSeats: 145,
    price: 850,
    currency: 'USD',
    status: 'SCHEDULED'
  },
  {
    id: 'FL002',
    flightNumber: 'AL202',
    airline: 'AeroLink Airways',
    origin: 'CMB',
    originCity: 'Colombo',
    destination: 'DXB',
    destinationCity: 'Dubai',
    departureTime: '2026-07-16T10:30:00Z',
    arrivalTime: '2026-07-16T13:45:00Z',
    durationMinutes: 255,
    aircraft: 'Airbus A330-300',
    totalSeats: 250,
    availableSeats: 89,
    price: 420,
    currency: 'USD',
    status: 'SCHEDULED'
  },
  {
    id: 'FL003',
    flightNumber: 'AL303',
    airline: 'AeroLink Airways',
    origin: 'DXB',
    originCity: 'Dubai',
    destination: 'JFK',
    destinationCity: 'New York',
    departureTime: '2026-07-17T23:00:00Z',
    arrivalTime: '2026-07-18T05:30:00Z',
    durationMinutes: 810,
    aircraft: 'Boeing 787-9 Dreamliner',
    totalSeats: 280,
    availableSeats: 200,
    price: 1200,
    currency: 'USD',
    status: 'SCHEDULED'
  },
  {
    id: 'FL004',
    flightNumber: 'AL404',
    airline: 'AeroLink Airways',
    origin: 'CMB',
    originCity: 'Colombo',
    destination: 'SIN',
    destinationCity: 'Singapore',
    departureTime: '2026-07-18T06:00:00Z',
    arrivalTime: '2026-07-18T12:30:00Z',
    durationMinutes: 270,
    aircraft: 'Airbus A320neo',
    totalSeats: 180,
    availableSeats: 45,
    price: 380,
    currency: 'USD',
    status: 'SCHEDULED'
  },
  {
    id: 'FL005',
    flightNumber: 'AL505',
    airline: 'AeroLink Airways',
    origin: 'LHR',
    originCity: 'London',
    destination: 'JFK',
    destinationCity: 'New York',
    departureTime: '2026-07-19T11:00:00Z',
    arrivalTime: '2026-07-19T14:00:00Z',
    durationMinutes: 420,
    aircraft: 'Boeing 777-200',
    totalSeats: 300,
    availableSeats: 175,
    price: 950,
    currency: 'USD',
    status: 'SCHEDULED'
  }
];

module.exports = flights;