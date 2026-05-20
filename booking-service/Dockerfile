# booking-service/Dockerfile
# Multi-stage build for production-ready container

FROM node:20-alpine

WORKDIR /app

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Copy package files
COPY --chown=nodejs:nodejs package*.json ./

# Copy local node_modules (avoiding the SSL issues from inside container)
COPY --chown=nodejs:nodejs node_modules ./node_modules

# Copy application source
COPY --chown=nodejs:nodejs ./src ./src

USER nodejs

EXPOSE 3002

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3002/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))"

CMD ["node", "src/index.js"]