// booking-service/src/eventPublisher.js
// Publishes events to RabbitMQ for other services to consume

const amqp = require('amqplib');

const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost';
const EXCHANGE_NAME = 'aerolink.events';

let channel = null;
let connection = null;

async function connect() {
  try {
    connection = await amqp.connect(RABBITMQ_URL);
    channel = await connection.createChannel();
    await channel.assertExchange(EXCHANGE_NAME, 'topic', { durable: true });
    
    console.log('✅ Connected to RabbitMQ (publisher)');
    
    connection.on('close', () => {
      console.log('⚠️  RabbitMQ connection closed, reconnecting in 5s...');
      channel = null;
      setTimeout(connect, 5000);
    });
  } catch (err) {
    console.error('💀 RabbitMQ connection failed:', err.message);
    setTimeout(connect, 5000);
  }
}

async function publishEvent(routingKey, payload) {
  if (!channel) {
    console.warn(`⚠️  Channel not ready, dropping event: ${routingKey}`);
    return;
  }
  
  try {
    const message = Buffer.from(JSON.stringify(payload));
    channel.publish(EXCHANGE_NAME, routingKey, message, {
      persistent: true,
      timestamp: Date.now()
    });
    
    console.log(`📤 Published event: ${routingKey}`);
  } catch (err) {
    console.error(`💀 Failed to publish ${routingKey}:`, err.message);
  }
}

// Start the connection (non-blocking)
connect();

module.exports = { publishEvent };