FROM node:20-alpine AS base

# === Server build ===
FROM base AS server-deps
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci

FROM server-deps AS server-build
COPY server/ .
RUN npm run build

# === Web build ===
FROM base AS web-deps
WORKDIR /app/web
COPY web/package*.json ./
RUN npm ci

FROM web-deps AS web-build
COPY web/ .
RUN npm run build

# === Production ===
FROM node:20-alpine AS production
WORKDIR /app

COPY --from=server-build /app/server/dist ./dist
COPY --from=server-build /app/server/node_modules ./node_modules
COPY --from=server-build /app/server/package.json ./
COPY --from=web-build /app/web/dist ./public

EXPOSE 3000
CMD ["node", "dist/main.js"]
