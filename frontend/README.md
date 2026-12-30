# AeroLink web app

The passenger and staff interface, built with Next.js 14 (App Router), React 18 and Tailwind CSS.

## Pages

| Route | Purpose | Access |
|---|---|---|
| `/login` | Sign in | Everyone |
| `/flights` | Search flights by city or airport code and date | Signed in |
| `/book/[flightId]` | Passenger details and seat map | Signed in |
| `/payment/[bookingId]` | Pay for a booking | Signed in |
| `/confirmation/[bookingId]` | Booking and payment summary | Signed in |
| `/my-bookings` | Booking history | Signed in |
| `/my-bookings/[id]` | Check in, cancel, follow bags, read notifications | Signed in |
| `/admin` | Flights, bookings, baggage, payments and refunds, users | `ADMIN` group |

`/` sends visitors to the right page for their role, and `/register` leads to the sign-in page.

## Run it

The easiest way is `docker compose up --build` from the repository root, which starts the whole
platform. To work on the web app with hot reload, stop the frontend container and run it directly:

```bash
docker compose stop frontend
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

The app opens on http://localhost:3000. The browser calls `/api/*` on the same address, and
[`next.config.js`](next.config.js) passes those calls on to the API gateway.

## Environment variables

| Variable | Purpose |
|---|---|
| `API_GATEWAY_URL` | Where `/api/*` is forwarded to, `http://localhost:8080` by default |
| `NEXT_PUBLIC_API_BASE_URL` | Leave empty to use the forwarding above |
| `NEXT_PUBLIC_DEMO_SIGN_IN` | `true` offers a demo passenger and administrator while Cognito is not set up |
| `NEXT_PUBLIC_COGNITO_REGION` | AWS region of the user pool |
| `NEXT_PUBLIC_COGNITO_USER_POOL_ID` | For example `eu-north-1_XXXXXXXXX` |
| `NEXT_PUBLIC_COGNITO_CLIENT_ID` | App client ID |
| `NEXT_PUBLIC_COGNITO_DOMAIN` | For example `https://your-prefix.auth.eu-north-1.amazoncognito.com` |

`NEXT_PUBLIC_*` values are built into the app. With Docker, set them in the `.env` file in the
repository root and run `docker compose up --build` again. With `npm run dev`, use `.env.local`.

## Sign in with Amazon Cognito

The app uses the OAuth 2.0 authorization code flow with the pages hosted by Cognito.

1. Create a user pool that signs people in with their email address.
2. Add a public app client (a single-page application, without a client secret).
3. In the app client's login page settings:
   - allow the callback URL `http://localhost:3000` and the sign-out URL `http://localhost:3000`
   - enable the authorization code grant
   - allow the scopes `openid`, `email` and `profile`
4. Give the user pool a domain.
5. Create a group named `ADMIN` and add the people who should see the admin dashboard.
6. Copy the region, user pool ID, client ID and domain into the variables above and rebuild.

The passenger form is filled in from `given_name`, `family_name` and `phone_number` when the
account has them. For another address than `http://localhost:3000`, add its origin to both URL lists.
