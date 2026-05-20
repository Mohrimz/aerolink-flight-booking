class Payment {
  constructor(id, bookingId, amount, currency, status) {
    this.id = id;
    this.bookingId = bookingId;
    this.amount = amount;
    this.currency = currency;
    this.status = status;
    this.createdAt = new Date();
  }
}

module.exports = Payment;
