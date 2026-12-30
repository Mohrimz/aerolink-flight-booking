# AeroLink

**A flight booking platform built as five Node.js microservices with a Next.js web app.**

Passengers search flights, pick a seat, pay, check in and follow their bags. Airline staff manage
flights, bookings, baggage and refunds from an admin dashboard. The whole platform starts with one
Docker command and has also run on AWS.

![Node.js 20](https://img.shields.io/badge/Node.js-20-339933?logo=nodedotjs&logoColor=white)
![Next.js 14](https://img.shields.io/badge/Next.js-14-000000?logo=nextdotjs&logoColor=white)
![PostgreSQL 15](https://img.shields.io/badge/PostgreSQL-15-4169E1?logo=postgresql&logoColor=white)
![RabbitMQ 3](https://img.shields.io/badge/RabbitMQ-3-FF6600?logo=rabbitmq&logoColor=white)
![Docker Compose](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![AWS ECS Fargate](https://img.shields.io/badge/AWS-ECS%20Fargate-232F3E)
[![MIT licence](https://img.shields.io/badge/License-MIT-0F766E)](LICENSE)

[Screenshots](#screenshots) ·
[Skills](#skills-and-technologies) ·
[Architecture](#architecture) ·
[Engineering highlights](#engineering-highlights) ·
[Run it](#run-it-locally) ·
[Testing](#testing) ·
[AWS](#aws-deployment) ·
[Limitations](#limitations-and-next-steps)

![Flight search page with a search form and flight cards showing times, seats and prices](docs/screenshots/flight-search.png)

## Screenshots

Taken from a local run with demo data.

### Passengers

| Choose a seat | Pay by card |
|---|---|
| ![Passenger form and seat map with available, selected and reserved seats](docs/screenshots/seat-selection.png) | ![Payment page with an approved and a declined test card](docs/screenshots/payment.png) |

| Booking confirmed | Booking history |
|---|---|
| ![Confirmation page with booking number, seat, departure and payment record](docs/screenshots/confirmation.png) | ![List of bookings with their status](docs/screenshots/my-bookings.png) |

| Check-in, bags and notifications | API documentation |
|---|---|
| ![Booking details with check-in, checked baggage and messages](docs/screenshots/booking-details.png) | ![Swagger page of the booking service](docs/screenshots/api-docs.png) |

### Airline staff

| Flights | Bookings |
|---|---|
| ![Admin table of flights with edit and remove actions](docs/screenshots/admin-flights.png) | ![Admin table of bookings](docs/screenshots/admin-bookings.png) |

| Baggage | Payments and refunds |
|---|---|
| ![Dialog for registering bags and updating their status](docs/screenshots/admin-baggage.png) | ![Admin table of payments with refund actions](docs/screenshots/admin-payments.png) |

### On a phone

<p>
  <img src="docs/screenshots/mobile-flights.png" width="32%" alt="Flight search on a phone">
  <img src="docs/screenshots/mobile-seats.png" width="32%" alt="Seat map on a phone">
  <img src="docs/screenshots/mobile-booking.png" width="32%" alt="Booking details on a phone">
</p>

## Skills and technologies

| Area | Used in this project |
|---|---|
| **Backend** | Node.js, Express, REST API design, input validation with Joi, OpenAPI (Swagger) |
| **Distributed systems** | Microservices, saga pattern, circuit breaker, retries, idempotent requests, event-driven messaging |
| **Databases** | PostgreSQL: schema design, transactions, row locks, constraints, partial unique indexes, sequences |
| **Messaging** | RabbitMQ: topic exchange, durable queues, persistent messages |
| **Frontend** | Next.js (App Router), React, Tailwind CSS, responsive design |
| **Security** | Amazon Cognito (OAuth 2.0 and OpenID Connect), JWT, refresh tokens, bcrypt, role-based access, rate limiting |
| **DevOps** | Docker, Docker Compose, Nginx as an API gateway, health checks |
| **AWS** | ECS Fargate, ECR, Application Load Balancer, RDS, Cloud Map, EC2, Lambda, EventBridge, CloudWatch, Amplify, Cognito |
| **Testing** | Jest, Supertest, Node test runner, k6 load testing |

## Architecture

```mermaid
flowchart LR
    browser([Browser]) --> web["Web app<br/>Next.js"]
    browser -. "sign-in" .-> cognito["Amazon Cognito"]
    web -- "/api/*" --> gateway["API gateway<br/>Nginx"]

    gateway --> flight["Flight service"]
    gateway --> booking["Booking service"]
    gateway --> payment["Payment service"]
    gateway --> auth["Auth service"]
    gateway --> notification["Notification service"]

    booking -- "reserve and release seats" --> flight
    booking -- "events" --> mq[["RabbitMQ"]]
    mq --> notification

    flight --> db[("PostgreSQL")]
    booking --> db
    payment --> db
    auth --> db
    notification --> db
```

| Part | Port | What it does |
|---|---|---|
| [Flight service](services/flight-service) | 3001 | Flight schedule and seat inventory |
| [Booking service](services/booking-service) | 3002 | Bookings, check-in and baggage. Coordinates each booking and publishes events |
| [Payment service](services/payment-service) | 3003 | Card payments and refunds against a simulated payment provider |
| [Auth service](services/auth-service) | 3004 | Accounts, sign-in with JWT and role checks |
| [Notification service](services/notification-service) | 3005 | Turns events into messages for passengers |
| [API gateway](api-gateway) | 8080 | One entry point for all API traffic: routing, rate limits, security headers |
| [Web app](frontend) | 3000 | Passenger pages and admin dashboard |

Each service has its own README with its endpoints and settings.

## Engineering highlights

### A booking either completes or leaves nothing behind

Booking a flight changes data in two services, so one database transaction cannot cover it. The
booking service runs the steps in order and undoes them when a later one fails (the saga pattern).

```mermaid
sequenceDiagram
    actor P as Passenger
    participant B as Booking service
    participant F as Flight service
    participant Q as RabbitMQ
    participant N as Notification service

    P->>B: Book seat 12A
    B->>F: Get flight
    B->>F: Reserve a seat
    B->>B: Save booking
    alt saved
        B->>Q: booking.created
        B-->>P: 201 Confirmed
        Q->>N: booking.created
        N->>N: Store confirmation message
    else seat already taken or save failed
        B->>F: Release the seat
        B-->>P: 409 or 500, nothing is kept
    end
```

Code: [`bookings.js`](services/booking-service/src/routes/bookings.js)

### A seat is sold only once

Seat counts change under a row lock (`SELECT ... FOR UPDATE`), and a unique index allows one active
booking per seat. In the end-to-end tests, ten passengers go for a flight with six seats at the same
moment: six are booked and four are told that it is full.

Code: [`flights.js`](services/flight-service/src/routes/flights.js),
[`01-schema.sql`](database/init/01-schema.sql)

### One failing service does not hold up the rest

Calls to the flight service have a time limit, retries and a circuit breaker. In a local test with
the flight service stopped, the first booking attempt gave up after 5 seconds and the following ones
were refused in under 20 ms. Bookings worked again by themselves once the service was back.

Code: [`flightClient.js`](services/booking-service/src/flightClient.js),
[`flight-client.test.js`](services/booking-service/tests/flight-client.test.js)

### Sending a payment twice is safe

Every payment attempt carries its own key. If the same request arrives again, for example after a
double click or a lost connection, the passenger gets the first result and only one payment is
stored. Only the card brand and the last four digits are saved, never the full number or the CVV.

Code: [`payments.js`](services/payment-service/src/routes/payments.js)

### Work that can wait goes through a queue

Booking and baggage events go to RabbitMQ, so passengers do not wait for notifications to be written.
If the notification service is down, the events stay in the queue until it is back.

Code: [`eventPublisher.js`](services/booking-service/src/eventPublisher.js),
[`eventConsumers.js`](services/notification-service/src/consumers/eventConsumers.js)

### One guarded entry point

All API traffic goes through Nginx, which limits each client to 100 requests a minute, and to 5 a
minute for sign-in and registration. The services can move to new addresses without a restart of the
gateway, which matters on Fargate, where every new task gets a new IP address.

Code: [`nginx.conf`](api-gateway/nginx.conf)

## Run it locally

You need [Docker](https://docs.docker.com/get-docker/) with Docker Compose.

```bash
git clone https://github.com/Mohrimz/aerolink-flight-booking.git
cd aerolink-flight-booking
docker compose up --build
```

The first start takes a few minutes. Then open http://localhost:3000 and continue as a passenger or
as an administrator. No account is needed: the local setup has a demo sign-in, which is replaced by
Amazon Cognito once a user pool is [configured](frontend/README.md#sign-in-with-amazon-cognito).

To fill the app with sample bookings, payments and bags, run this in a second terminal (needs
Node.js 18 or newer):

```bash
node scripts/seed-demo-data.js
```

| What | Address |
|---|---|
| Web app | http://localhost:3000 |
| API gateway | http://localhost:8080 |
| API documentation | http://localhost:8080/docs/booking/ (also `flight`, `payment`, `auth`, `notification`) |
| RabbitMQ console | http://localhost:15672 (user `aerolink`, password `rabbit_dev_password`) |

Payments are simulated. The card `4242 4242 4242 4242` is approved and `4000 0000 0000 0002` is
declined.

If a port is already in use, copy `.env.example` to `.env` and change it there. To stop the platform
and delete its data, run `docker compose down -v`.

## Testing

| Suite | What it checks | Result |
|---|---|---|
| Unit and API tests | 88 tests across the five services, including failed bookings, retries, the circuit breaker, refunds and token checks | All pass |
| End-to-end tests | 16 tests through the gateway against the running platform, including simultaneous bookings and payments | All pass |
| Load test | Up to 50 users browsing for 4 minutes | 9,180 requests, no errors, 95% answered within 7 ms |

The load test ran on one laptop with read-only traffic and the gateway's rate limit raised for the
run, so it shows that the platform is stable under that load, not what it could handle in production.

```bash
# One service
cd services/booking-service && npm install && npm test

# End to end, with the platform running
cd tests/e2e && npm test

# Load test (needs k6)
API_RATE_LIMIT=6000r/m docker compose up -d api-gateway
k6 run tests/load/load-test.js
docker compose up -d api-gateway   # back to the normal limit
```

## AWS deployment

The platform ran on AWS in the Stockholm region (`eu-north-1`). That environment is no longer running,
so there is no live demo.

| AWS service | Used for |
|---|---|
| ECS Fargate and ECR | Running the gateway and the five services as containers |
| Application Load Balancer | Public entry point with health checks |
| Cloud Map | Private DNS names, so the services find each other |
| RDS | PostgreSQL database, with encrypted connections |
| EC2 | RabbitMQ |
| Amplify | Hosting the Next.js web app |
| Cognito | Accounts, sign-in and the administrator group |
| Lambda and EventBridge | Daily booking summary |
| CloudWatch | Logs, dashboard and alarms |

The ECS task definitions and the Lambda function are in [`infra/aws`](infra/aws), with placeholders
instead of account details. [`amplify.yml`](amplify.yml) is the build configuration for the web app.

## Project structure

```
├── services/
│   ├── flight-service/         Flights and seats
│   ├── booking-service/        Bookings, check-in, baggage
│   ├── payment-service/        Payments and refunds
│   ├── auth-service/           Accounts, tokens, roles
│   └── notification-service/   Event consumers and messages
├── frontend/                   Next.js web app
├── api-gateway/                Nginx configuration
├── database/init/              Schema and sample flights
├── infra/aws/                  ECS task definitions, Lambda function
├── tests/
│   ├── e2e/                    End-to-end and role checks
│   └── load/                   k6 load test
├── scripts/                    Demo data
└── docker-compose.yml          Runs everything locally
```

## Limitations and next steps

- **Server-side authorization is incomplete.** The web app shows staff pages only to administrators,
  but on the server only the auth service checks tokens and roles. The next step is to verify Cognito
  tokens at the gateway, so that changing flights, refunding payments and updating bags also require
  the administrator role there.
- **Booking and payment are separate steps.** A booking is confirmed before it is paid, and
  cancelling it does not refund the payment. Staff do that from the dashboard.
- **An event can get lost.** Events are sent right after the booking is saved. If RabbitMQ is not
  reachable at that moment, the notification is never written. An outbox table would close this gap.
- **A seat can stay reserved.** If the connection breaks while a seat is being reserved, the seat
  count can end up one too low. Giving each reservation its own key would fix it.
- **Some parts are simulated.** Payments use a mock provider, and messages to passengers are stored
  and shown in the web app instead of being sent.
- **The services share one PostgreSQL database.** Each one only uses its own tables, but separate
  databases would isolate them better.
- **The web app has no automated tests yet.**

## Author

**Mohomed Rimzan** · [GitHub](https://github.com/Mohrimz) · [mohrimz.com](https://mohrimz.com)

Released under the [MIT licence](LICENSE).
