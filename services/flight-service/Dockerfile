# flight-service/Dockerfile
# Simple, fast build — copies pre-installed node_modules from local

FROM node:20-alpine

WORKDIR /app

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Copy everything we need (node_modules included from local)
COPY --chown=nodejs:nodejs package*.json ./
COPY --chown=nodejs:nodejs node_modules ./node_modules
COPY --chown=nodejs:nodejs ./src ./src

USER nodejs

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3001/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"

CMD ["node", "src/index.js"]