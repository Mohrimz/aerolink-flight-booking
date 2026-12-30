# Auth Service

Accounts, sign-in and role checks for AeroLink's own users. Runs on port `3004`.

## Endpoints

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Create an account (always with the `CUSTOMER` role) |
| POST | `/auth/login` | Public | Returns an access token and a refresh token |
| POST | `/auth/refresh` | Refresh token | Returns a new access token |
| POST | `/auth/logout` | Signed in | Revokes the refresh token that is sent |
| GET | `/auth/me` | Signed in | The signed-in user's profile |
| GET | `/users` | `ADMIN` | List users |
| GET | `/users/:id` | Owner or `ADMIN` | One user |
| GET | `/health` | Public | Health check |

Through the gateway these are `/api/auth/*` and `/api/users/*`. Swagger UI is at `/api-docs`
on the service, or `/docs/auth/` through the gateway.

## How it works

- Passwords are hashed with bcrypt and must be at least 8 characters with upper case, lower case and a digit.
- Access tokens are JWTs that last 15 minutes and carry the user's role.
- Refresh tokens are random values stored in PostgreSQL. They last 7 days and can be revoked.
- `requireAuth` and `requireRole` in [`src/middleware/auth.js`](src/middleware/auth.js) protect the routes above.

## Configuration

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `3004` | |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | see [`.env.example`](.env.example) | PostgreSQL connection |
| `DB_SSL` | off | Set to `true` for Amazon RDS |
| `JWT_SECRET` | development value | Use a long random value in production |
| `JWT_EXPIRY`, `REFRESH_TOKEN_EXPIRY` | `15m`, `7d` | |
| `BCRYPT_ROUNDS` | `10` | |

## Run and test

```bash
cp .env.example .env
npm install
npm run dev
npm test
```

PostgreSQL has to be running first: `docker compose up -d postgres` from the repository root.
