# Flight Service

Owns the flight schedule and seat inventory. Runs on port `3001`.

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/flights` | List flights, filter by `origin` and `destination` (IATA codes) |
| GET | `/flights/:id` | One flight |
| GET | `/flights/:id/seats` | Seat availability |
| POST | `/flights` | Add a flight |
| PUT | `/flights/:id` | Update a flight |
| DELETE | `/flights/:id` | Remove a flight |
| POST | `/flights/:id/book-seat` | Reserve one seat (called by the booking service) |
| POST | `/flights/:id/release-seat` | Give one seat back (called by the booking service) |
| GET | `/health` | Health check |

Through the gateway these are `/api/flights/*`. Swagger UI is at `/api-docs` on the service, or
`/docs/flight/` through the gateway. [`test-flights.http`](test-flights.http) has ready-made
requests for the VS Code REST Client.

## Seat reservations

`book-seat` runs in a transaction and locks the flight row with `SELECT ... FOR UPDATE` before
it checks and lowers the seat count. Two passengers going for the last seat are handled one
after the other, so a flight cannot be oversold. The database also rejects a negative seat
count, or more free seats than the aircraft has.

## Configuration

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `3001` | |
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
