# Payment Service

Takes card payments and issues refunds against a simulated payment gateway. Runs on port `3003`.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | `/payments` | Pay for a booking |
| GET | `/payments` | List payments, filter by `bookingId` or `status` |
| GET | `/payments/:id` | One payment |
| POST | `/payments/:id/refund` | Refund all or part of a payment |
| GET | `/health` | Health check |

Through the gateway these are `/api/payments/*`. Swagger UI is at `/api-docs` on the service, or
`/docs/payment/` through the gateway.

## Test cards

No real money moves. The simulated gateway answers according to the card number:

| Card number | Result |
|---|---|
| `4242 4242 4242 4242` | Approved |
| `4000 0000 0000 0002` | Declined (HTTP 402) |
| Any other valid number | Approved about 95% of the time |

## How it works

- **Safe to repeat.** A client can send an `idempotencyKey`. Repeating a request with the same key
  returns the result of the first one, and a unique constraint keeps it to one stored payment even
  when both arrive together. With a real provider the key would be passed on to it as well.
- **Little card data is kept.** Card numbers are checked with the Luhn algorithm, then only the
  brand and last four digits are stored, with a SHA-256 hash of the cardholder's name. The full
  number, expiry date and CVV are never saved.
- **Refunds cannot exceed the payment.** Several partial refunds are allowed up to the amount
  paid. Without an amount, the remaining balance is refunded.

## Configuration

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `3003` | |
| `DB_*` | see [`.env.example`](.env.example) | PostgreSQL connection |
| `DB_SSL` | off | Set to `true` for Amazon RDS |

## Run and test

```bash
cp .env.example .env
npm install
npm run dev
npm test
```

PostgreSQL has to be running first: `docker compose up -d postgres` from the repository root.
