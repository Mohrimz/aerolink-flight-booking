# Notification Service

Listens for events on RabbitMQ and turns them into passenger notifications. Runs on port `3005`.

Delivery is simulated: each message is written to the log and saved in PostgreSQL, where the web
app reads it. A provider such as Amazon SES would plug in at
[`src/services/notificationService.js`](src/services/notificationService.js).

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/notifications` | List notifications, filter by `email`, `eventType`, `bookingId`, `limit` |
| GET | `/notifications/:id` | One notification |
| GET | `/health` | Health check, including the RabbitMQ connection |

Through the gateway these are `/api/notifications/*`. Swagger UI is at `/api-docs` on the service,
or `/docs/notification/` through the gateway.

## Events

The service binds one durable queue per routing key to the topic exchange `aerolink.events`, so
messages wait in RabbitMQ while the service is down.

| Routing key | Published by | Notification |
|---|---|---|
| `booking.created` | booking service | Booking confirmation |
| `booking.cancelled` | booking service | Cancellation notice |
| `baggage.checkedin` | booking service | Baggage receipt with the tag number |
| `baggage.status_updated` | booking service | Only for `LOADED`, `ARRIVED`, `COLLECTED` and `LOST` |

There are also handlers for `payment.successful`, `payment.failed`, `flight.updated`,
`flight.cancelled` and `seat.booked`. No service publishes those yet.

## Configuration

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `3005` | |
| `DB_*` | see [`.env.example`](.env.example) | PostgreSQL connection |
| `RABBITMQ_URL` | see [`.env.example`](.env.example) | |

## Run and test

```bash
cp .env.example .env
npm install
npm run dev
npm test
```

PostgreSQL and RabbitMQ have to be running first: `docker compose up -d postgres rabbitmq` from
the repository root.
