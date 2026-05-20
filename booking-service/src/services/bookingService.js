const Booking = require('../models/booking');

let bookings = [];
let bookingId = 1;

class BookingService {
  getAllBookings() {
    return bookings;
  }

  createBooking(data) {
    const booking = new Booking(
      bookingId++,
      data.flightId,
      data.userId,
      data.seatNumber,
      'confirmed'
    );
    bookings.push(booking);
    return booking;
  }

  getBookingById(id) {
    return bookings.find(b => b.id === parseInt(id));
  }
}

module.exports = new BookingService();
