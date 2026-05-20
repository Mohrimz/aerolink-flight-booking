const Flight = require('../models/flight');

const mockFlights = [
  new Flight(1, 'NYC', 'LAX', 180, 45),
  new Flight(2, 'LAX', 'NYC', 180, 89),
  new Flight(3, 'NYC', 'ORD', 150, 120),
];

class FlightService {
  findAvailableFlights(query = {}) {
    let flights = mockFlights;
    if (query.origin) {
      flights = flights.filter(f => f.origin === query.origin);
    }
    if (query.destination) {
      flights = flights.filter(f => f.destination === query.destination);
    }
    return flights;
  }

  getFlightById(id) {
    return mockFlights.find(f => f.id === parseInt(id));
  }
}

module.exports = new FlightService();
