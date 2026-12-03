# ---------- Stage 1: build dependencies (needs compilers for sqlite3 fallback) ----------
FROM node:20-alpine AS deps
RUN apk add --no-cache python3 make g++
WORKDIR /usr/src/app
COPY package*.json ./
RUN npm ci --omit=dev

# ---------- Stage 2: slim runtime image ----------
FROM node:20-alpine AS runtime
WORKDIR /usr/src/app
COPY --from=deps /usr/src/app/node_modules ./node_modules
COPY package*.json server.js ./
COPY database ./database
COPY routes ./routes
COPY public ./public

RUN mkdir -p database/data && chown -R node:node /usr/src/app
USER node

ARG GIT_SHA=unknown
LABEL org.opencontainers.image.title="EventHub" \
      org.opencontainers.image.revision=$GIT_SHA \
      org.opencontainers.image.source="https://github.com/2208Prathamesh/event-managment-proejct-devops"

ENV NODE_ENV=production \
    PORT=3000 \
    DB_PATH=/usr/src/app/database/data/eventhub.sqlite

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]
