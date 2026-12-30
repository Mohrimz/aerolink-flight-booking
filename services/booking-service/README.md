# Booking Service

Creates and manages bookings, check-in and baggage. It coordinates the booking saga and
publishes events for the notification service. Runs on port `3002`.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | `/bookings` | Create a booking and reserve a seat |
| GET | `/bookings` | List bookings, filter by `email`, `flightId` or `status` |
| GET | `/bookings/:id` | One booking |
| PUT | `/bookings/:id/check-in` | Check the passenger in |
| DELETE | `/bookings/:id` | Cancel the booking and release the seat |
| POST | `/bookings/:bookingId/baggage` | Register a bag (the booking must not be cancelled) |
| GET | `/bookings/:bookingId/baggage` | Bags on a booking |
| GET | `/baggage/:tagId` | Track a bag |
| PUT | `/baggage/:tagId/status` | Update a bag's status and location |
| GET | `/circuit-stats` | Circuit breaker statistics (not exposed by the gateway) |
| GET | `/health` | Health check |

Through the gateway these are `/api/bookings/*` and `/api/baggage/*`. Swagger UI is at `/api-docs`
on the service, or `/docs/booking/` through the gateway.

## The booking saga

A booking touches two services, so there is no single database transaction to rely on:

1. Fetch the flight from the flight service.
2. Ask the flight service to reserve a seat.
3. Save the booking.

If step 3 fails, the seat from step 2 is released again and the response says `compensated: true`.
The code is in [`src/routes/bookings.js`](src/routes/bookings.js).

Calls to the flight service go through [`src/flightClient.js`](src/flightClient.js): a 5 second
timeout, up to 3 retries, and a circuit breaker that opens when half the calls fail and tries
again after 30 seconds.

## Events

Published to the durable topic exchange `aerolink.events` on RabbitMQ:

| Routing key | When |
|---|---|
| `booking.created` | A booking is confirmed |
| `booking.cancelled` | A booking is cancelled |
| `baggage.checkedin` | A bag is registered |
| `baggage.status_updated` | A bag's status changes |

## Configuration

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `3002` | |
| `DB_*` | see [`.env.example`](.env.example) | PostgreSQL connection |
| `FLIGHT_SERVICE_URL` | `http://localhost:3001` | |
| `RABBITMQ_URL` | see [`.env.example`](.env.example) | |

## Run and test

```bash
cp .env.example .env
npm install
npm run dev
npm test
```

PostgreSQL, RabbitMQ and the flight service have to be running first:
`docker compose up -d postgres rabbitmq flight-service` from the repository root.
