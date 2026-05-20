class NotificationService {
  sendNotification(event) {
    console.log(`Processing event: ${event.type}`, event.data);
    
    if (event.type === 'booking.confirmed') {
      this.sendEmail(event.data);
    } else if (event.type === 'payment.received') {
      this.sendSMS(event.data);
    }
  }

  sendEmail(data) {
    // Mock email sender
    console.log(`📧 Email sent to ${data.email}: Booking confirmed!`);
    return { status: 'sent', type: 'email' };
  }

  sendSMS(data) {
    // Mock SMS sender
    console.log(`📱 SMS sent to ${data.phone}: Payment received!`);
    return { status: 'sent', type: 'sms' };
  }
}

module.exports = new NotificationService();
