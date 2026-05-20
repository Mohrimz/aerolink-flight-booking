class Flight {
  constructor(id, origin, destination, seatsTotal, seatsAvailable) {
    this.id = id;
    this.origin = origin;
    this.destination = destination;
    this.seatsTotal = seatsTotal;
    this.seatsAvailable = seatsAvailable;
  }
}

module.exports = Flight;
