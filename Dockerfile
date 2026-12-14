# syntax=docker/dockerfile:1
# Single container: the API serves the built web app, so one port runs everything.

FROM node:22-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/api/prisma apps/api/prisma
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build
RUN pnpm prune --prod --config.ignore-scripts=true && pnpm --filter @qr-menu/api exec prisma generate

FROM base AS runtime
ENV NODE_ENV=production \
    PORT=4000 \
    WEB_DIST=/app/apps/web/dist \
    UPLOAD_DIR=/data/uploads
COPY --from=build /app /app
RUN mkdir -p /data/uploads && cp -n /app/apps/api/seed-uploads/* /data/uploads/ 2>/dev/null; chown -R node:node /data
USER node
WORKDIR /app/apps/api
EXPOSE 4000
# Apply pending migrations, import starting data on an empty DB (prisma/bootstrap.mjs), then start.
# Seed demo data instead with: docker compose exec app pnpm db:seed
CMD ["sh", "-c", "npx prisma migrate deploy && node prisma/bootstrap.mjs && node dist/server.js"]
