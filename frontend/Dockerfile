# frontend/Dockerfile
# ---- Build stage ----
FROM node:20-alpine AS builder
WORKDIR /app

# Build-time configuration. NEXT_PUBLIC_* values are inlined into the client
# bundle; API_GATEWAY_URL is baked into the /api/* rewrite.
ARG API_GATEWAY_URL=http://api-gateway
ARG NEXT_PUBLIC_COGNITO_REGION=eu-north-1
ARG NEXT_PUBLIC_COGNITO_USER_POOL_ID=
ARG NEXT_PUBLIC_COGNITO_CLIENT_ID=
ARG NEXT_PUBLIC_COGNITO_DOMAIN=
ARG NEXT_PUBLIC_DEMO_SIGN_IN=
ENV API_GATEWAY_URL=$API_GATEWAY_URL \
    NEXT_PUBLIC_COGNITO_REGION=$NEXT_PUBLIC_COGNITO_REGION \
    NEXT_PUBLIC_COGNITO_USER_POOL_ID=$NEXT_PUBLIC_COGNITO_USER_POOL_ID \
    NEXT_PUBLIC_COGNITO_CLIENT_ID=$NEXT_PUBLIC_COGNITO_CLIENT_ID \
    NEXT_PUBLIC_COGNITO_DOMAIN=$NEXT_PUBLIC_COGNITO_DOMAIN \
    NEXT_PUBLIC_DEMO_SIGN_IN=$NEXT_PUBLIC_DEMO_SIGN_IN \
    NEXT_TELEMETRY_DISABLED=1

COPY package*.json ./
RUN npm ci
COPY . .
# public/ is optional in the source tree but copied into the runtime stage
RUN mkdir -p public && npm run build

# ---- Runtime stage ----
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1

COPY --from=builder /app/package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=builder /app/next.config.js ./
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public

EXPOSE 3000
CMD ["npm", "start"]
