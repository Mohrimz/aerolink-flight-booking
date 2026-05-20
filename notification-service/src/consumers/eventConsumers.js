const notificationService = require('../services/notificationService');

class EventConsumers {
  startListening() {
    // Simulated event consumer - in production, this would connect to RabbitMQ
    console.log('Event consumer started (simulated)');
    
    // Mock events
    this.simulateEvents();
  }

  simulateEvents() {
    setInterval(() => {
      const mockEvent = {
        type: 'booking.confirmed',
        data: { bookingId: 1, email: 'user@example.com' }
      };
      notificationService.sendNotification(mockEvent);
    }, 30000); // Every 30 seconds
  }
}

module.exports = new EventConsumers();
