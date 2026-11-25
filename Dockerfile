FROM node:20-alpine

# Install build tools required for sqlite3 fallback compilation if needed
RUN apk add --no-cache python3 make g++

WORKDIR /usr/src/app

# Copy package manifests first for optimal Docker layer caching
COPY package*.json ./

# Install production dependencies deterministically
RUN npm ci --omit=dev

# Copy application source files
COPY server.js ./
COPY database ./database
COPY routes ./routes
COPY public ./public

# Create persistent directory for SQLite database
RUN mkdir -p /usr/src/app/database/data && chown -R node:node /usr/src/app

USER node

ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/usr/src/app/database/data/eventhub.sqlite

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]
