# Notification Service

Event-driven notification microservice built with Node.js. Listens to RabbitMQ events and sends email/SMS notifications.

## Setup

```bash
npm install
```

## Development

```bash
npm run dev
```

## Events

- `booking.confirmed` - Send email confirmation
- `payment.received` - Send SMS receipt

## Architecture

Uses event consumers to listen to service events via RabbitMQ (or simulated in dev).
