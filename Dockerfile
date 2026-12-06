# EduTrack API image (server/ + legacy/ pages).
# NOTE: written without Docker available on the development machine;
# not yet built or run. See README "Docker (untested)".
FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

# Install production dependencies first so this layer is cached.
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev

COPY server/ ./server/
COPY legacy/ ./legacy/

RUN mkdir -p /app/server/uploads && chown -R node:node /app
USER node

WORKDIR /app/server
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "server.js"]
