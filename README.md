# Aerolink

A complete microservices flight booking platform with Node.js/Express backend and Next.js frontend.

## Architecture

**Microservices (Node.js + Express):**
- **Flight Service** (port 5000) - Flight management
- **Booking Service** (port 5001) - Booking management
- **Payment Service** (port 5002) - Payment processing
- **Auth Service** (port 5003) - Authentication & JWT
- **Notification Service** (port 5004) - Event-driven notifications

**Frontend:**
- **Next.js Frontend** (port 3000) - React 18 + Tailwind CSS

**Infrastructure:**
- **API Gateway** (port 8080) - Nginx reverse proxy
- **Integration Tests** - Node.js test suite

## Quick Start

### Prerequisites

- Node.js 18+
- Docker & Docker Compose (optional)

### Running Locally

1. **Install dependencies for each service:**

```bash
cd flight-service && npm install && cd ..
cd booking-service && npm install && cd ..
cd payment-service && npm install && cd ..
cd auth-service && npm install && cd ..
cd notification-service && npm install && cd ..
cd frontend && npm install && cd ..
```

2. **Start services individually:**

```bash
# Terminal 1: Flight Service
cd flight-service
npm run dev

# Terminal 2: Booking Service
cd booking-service
npm run dev

# Terminal 3: Payment Service
cd payment-service
npm run dev

# Terminal 4: Auth Service
cd auth-service
npm run dev

# Terminal 5: Notification Service
cd notification-service
npm run dev

# Terminal 6: Frontend
cd frontend
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Running with Docker Compose

```bash
docker-compose up --build
```

This starts all services:
- Frontend: http://localhost:3000
- API Gateway: http://localhost:8080
- Individual services on ports 5000-5004

## API Documentation

### Flight Service
- `GET /api/flights` - List all flights
- `GET /api/flights/:id` - Get flight details

### Booking Service
- `GET /api/bookings` - List bookings
- `POST /api/bookings` - Create booking

### Payment Service
- `POST /api/payments` - Process payment
- `GET /api/payments/:id` - Get payment details

### Auth Service
- `POST /api/auth/login` - User login
- `POST /api/auth/verify` - Verify JWT token

## Project Structure

```
aerolink/
├── flight-service/          # Flight microservice
├── booking-service/         # Booking microservice
├── payment-service/         # Payment microservice
├── auth-service/            # Auth microservice
├── notification-service/    # Notification service (event-driven)
├── api-gateway/             # Nginx reverse proxy
├── frontend/                # Next.js frontend
├── tests/                   # Integration tests
├── docs/                    # Documentation & diagrams
├── docker-compose.yml       # Multi-container orchestration
├── .env                     # Environment variables
└── README.md               # This file
```

## Testing

### Run Integration Tests

```bash
cd tests
npm install
node booking-flow.test.js
```

### Run Service Tests

```bash
cd <service-name>
npm test
```

## Development

Each service has:
- **src/index.js** - Entry point
- **src/routes/** - API endpoints
- **src/models/** - Data models
- **src/services/** - Business logic
- **src/config.js** - Configuration
- **.env** - Environment variables
- **package.json** - Dependencies
- **Dockerfile** - Container configuration

## Environment Variables

See `.env` for system-wide configuration. Each service also has its own `.env` file.

Key variables:
- `NODE_ENV` - Development/Production
- `PORT` - Service port
- `JWT_SECRET` - Auth secret
- `DATABASE_URL` - Database connection

## Deployment

### Build Docker Images

```bash
docker-compose build
```

### Push to Registry

```bash
docker tag aerolink-flight-service:latest myregistry/aerolink-flight-service:latest
docker push myregistry/aerolink-flight-service:latest
```

### Deploy to Kubernetes

Use the Helm chart or Kubernetes manifests (to be added).

## License

MIT
