// notification-service/src/consumers/eventConsumers.js
// RabbitMQ event consumers — listens for events and triggers notifications
// Task 2 (Event-driven architecture) + Task 4 (Real-time sync)

const amqp = require('amqplib');
const { sendEmail, sendSMS } = require('../services/notificationService');

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';
const EXCHANGE_NAME = 'aerolink.events';

let channel = null;
let connection = null;
let isConnected = false;

/**
 * Connect to RabbitMQ with auto-retry on failure.
 */
async function connectWithRetry() {
  const maxRetries = 10;
  let attempts = 0;
  
  while (attempts < maxRetries) {
    try {
      console.log(`🐰 Connecting to RabbitMQ (attempt ${attempts + 1}/${maxRetries})...`);
      connection = await amqp.connect(RABBITMQ_URL);
      channel = await connection.createChannel();
      
      // Assert exchange (will create if doesn't exist)
      await channel.assertExchange(EXCHANGE_NAME, 'topic', { durable: true });
      
      console.log('✅ Connected to RabbitMQ');
      isConnected = true;
      
      // Handle connection drops
      connection.on('close', () => {
        console.log('⚠️  RabbitMQ connection closed, reconnecting in 5s...');
        isConnected = false;
        setTimeout(connectWithRetry, 5000);
      });
      
      connection.on('error', (err) => {
        console.error('💀 RabbitMQ error:', err.message);
        isConnected = false;
      });
      
      return channel;
    } catch (err) {
      attempts++;
      console.log(`⚠️  RabbitMQ connection failed: ${err.message}. Retrying in 5s...`);
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
  
  throw new Error('Failed to connect to RabbitMQ after multiple attempts');
}

/**
 * Subscribe to an event type and handle it.
 */
async function subscribeToEvent(routingKey, handler) {
  if (!channel) {
    throw new Error('RabbitMQ channel not initialized');
  }
  
  // Create a durable queue for this service
  const queueName = `notification-service.${routingKey}`;
  const queue = await channel.assertQueue(queueName, { durable: true });
  
  // Bind queue to exchange with routing key
  await channel.bindQueue(queue.queue, EXCHANGE_NAME, routingKey);
  
  console.log(`👂 Subscribed to event: ${routingKey}`);
  
  // Consume messages
  channel.consume(queue.queue, async (msg) => {
    if (msg === null) return;
    
    try {
      const eventData = JSON.parse(msg.content.toString());
      console.log(`📨 Received event: ${routingKey}`, JSON.stringify(eventData, null, 2));
      
      await handler(eventData);
      
      channel.ack(msg);  // Acknowledge message
    } catch (err) {
      console.error(`💀 Error processing ${routingKey}:`, err.message);
      channel.nack(msg, false, false);  // Don't requeue malformed messages
    }
  });
}

// ============================================================
// EVENT HANDLERS — what to do when each event arrives
// ============================================================

async function handleBookingCreated(event) {
  await sendEmail({
    to: event.passengerEmail,
    subject: `✈️ Booking Confirmed - ${event.flightNumber}`,
    body: `Hi ${event.passengerName},\n\nYour booking is confirmed!\n\nBooking ID: ${event.bookingId}\nFlight: ${event.flightNumber}\nRoute: ${event.origin} → ${event.destination}\nDeparture: ${event.departureTime}\nSeat: ${event.seatNumber || 'TBD'}\nTotal: $${event.totalAmount}\n\nSafe travels!\nAeroLink Airways`,
    eventType: 'booking.created',
    relatedBookingId: event.bookingId,
    relatedFlightId: event.flightId,
    payload: event
  });
}

async function handleBookingCancelled(event) {
  await sendEmail({
    to: event.passengerEmail,
    subject: `❌ Booking Cancelled - ${event.bookingId}`,
    body: `Hi ${event.passengerName},\n\nYour booking has been cancelled.\n\nBooking ID: ${event.bookingId}\n\nIf you paid for this booking, a refund will be processed within 3-5 business days.\n\nAeroLink Airways`,
    eventType: 'booking.cancelled',
    relatedBookingId: event.bookingId,
    payload: event
  });
}

async function handlePaymentSuccessful(event) {
  await sendEmail({
    to: event.email || 'customer@example.com',
    subject: `💳 Payment Receipt - ${event.transactionRef}`,
    body: `Payment received!\n\nAmount: $${event.amount} ${event.currency}\nCard: ${event.cardBrand} ****${event.cardLastFour}\nTransaction Ref: ${event.transactionRef}\nBooking: ${event.bookingId}\n\nThank you!`,
    eventType: 'payment.successful',
    relatedBookingId: event.bookingId,
    payload: event
  });
}

async function handlePaymentFailed(event) {
  await sendEmail({
    to: event.email || 'customer@example.com',
    subject: `⚠️ Payment Failed`,
    body: `We were unable to process your payment.\n\nReason: ${event.failureReason}\nBooking: ${event.bookingId}\n\nPlease try again with a different payment method.`,
    eventType: 'payment.failed',
    relatedBookingId: event.bookingId,
    payload: event
  });
}

async function handleFlightUpdated(event) {
  // Notify all booked passengers (in real app, we'd query DB for them)
  console.log(`📢 Broadcasting flight update for ${event.flightNumber}: ${event.changes.join(', ')}`);
  
  await sendEmail({
    to: 'passengers@example.com',  // In real app: loop through actual passengers
    subject: `✈️ Flight Update - ${event.flightNumber}`,
    body: `Your flight ${event.flightNumber} has been updated.\n\nChanges: ${event.changes.join(', ')}\n\nPlease check your booking details.`,
    eventType: 'flight.updated',
    relatedFlightId: event.flightId,
    payload: event
  });
}

async function handleFlightCancelled(event) {
  await sendEmail({
    to: 'passengers@example.com',
    subject: `❌ Flight Cancelled - ${event.flightNumber}`,
    body: `Unfortunately, flight ${event.flightNumber} has been cancelled.\n\nWe apologize for the inconvenience. Our team will contact you shortly with rebooking options.\n\nAeroLink Airways`,
    eventType: 'flight.cancelled',
    relatedFlightId: event.flightId,
    payload: event
  });
}

async function handleSeatBooked(event) {
  // Internal logging — not customer-facing
  console.log(`📊 Seat booked event: ${event.flightNumber} now has ${event.remainingSeats} seats`);
}

async function handleBaggageCheckedIn(event) {
  await sendEmail({
    to: event.passengerEmail,
    subject: `🧳 Baggage Check-in Confirmed - ${event.tagId}`,
    body: `Hi ${event.passengerName},\n\nYour baggage has been checked in successfully!\n\nTag ID: ${event.tagId}\nFlight: ${event.flightNumber}\nWeight: ${event.weightKg}kg\n\nYou can track your baggage status anytime using the tag ID above.\n\nSafe travels!\nAeroLink Airways`,
    eventType: 'baggage.checkedin',
    relatedBookingId: event.bookingId,
    relatedFlightId: event.flightId,
    payload: event
  });
}

async function handleBaggageStatusUpdated(event) {
  // Only notify on important status changes (not every scan)
  const importantStatuses = ['LOADED', 'ARRIVED', 'LOST', 'COLLECTED'];
  
  if (!importantStatuses.includes(event.newStatus)) {
    console.log(`📊 Baggage ${event.tagId}: ${event.previousStatus} → ${event.newStatus} (skipping notification)`);
    return;
  }
  
  const statusMessages = {
    LOADED: 'Your bag is now on the aircraft! ✈️',
    ARRIVED: 'Your bag has arrived at the destination! 🎯',
    COLLECTED: 'Your bag has been collected. Have a great day! 👋',
    LOST: 'Your bag has been flagged as missing. Our team is investigating. ⚠️'
  };
  
  await sendEmail({
    to: event.passengerEmail,
    subject: `🧳 Baggage Update - ${event.tagId}`,
    body: `Hi ${event.passengerName},\n\n${statusMessages[event.newStatus]}\n\nTag ID: ${event.tagId}\nFlight: ${event.flightNumber}\nLocation: ${event.currentLocation}\n\nAeroLink Airways`,
    eventType: 'baggage.status_updated',
    relatedBookingId: event.bookingId,
    relatedFlightId: event.flightId,
    payload: event
  });
}

// ============================================================
// REGISTRATION
// ============================================================

async function startConsumers() {
  await connectWithRetry();
  
  // Register all event subscriptions
  await subscribeToEvent('booking.created', handleBookingCreated);
  await subscribeToEvent('booking.cancelled', handleBookingCancelled);
  await subscribeToEvent('payment.successful', handlePaymentSuccessful);
  await subscribeToEvent('payment.failed', handlePaymentFailed);
  await subscribeToEvent('flight.updated', handleFlightUpdated);
  await subscribeToEvent('flight.cancelled', handleFlightCancelled);
  await subscribeToEvent('seat.booked', handleSeatBooked);
  await subscribeToEvent('baggage.checkedin', handleBaggageCheckedIn);
  await subscribeToEvent('baggage.status_updated', handleBaggageStatusUpdated);
  
  console.log('🎧 All event consumers active. Listening for events...');
}

function isHealthy() {
  return isConnected;
}

module.exports = { startConsumers, isHealthy };