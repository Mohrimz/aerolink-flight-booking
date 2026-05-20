const Payment = require('../models/payment');

let payments = [];
let paymentId = 1;

class PaymentService {
  processPayment(data) {
    const payment = new Payment(
      paymentId++,
      data.bookingId,
      data.amount,
      data.currency || 'USD',
      'completed'
    );
    payments.push(payment);
    return payment;
  }

  getPaymentById(id) {
    return payments.find(p => p.id === parseInt(id));
  }

  getAllPayments() {
    return payments;
  }
}

module.exports = new PaymentService();
