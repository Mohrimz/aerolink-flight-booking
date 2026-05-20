class Booking {
  constructor(id, flightId, userId, seatNumber, status) {
    this.id = id;
    this.flightId = flightId;
    this.userId = userId;
    this.seatNumber = seatNumber;
    this.status = status;
    this.createdAt = new Date();
  }
}

module.exports = Booking;
