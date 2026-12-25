FROM node:26-trixie-slim AS base
# The version in package.json's `packageManager`.
RUN npm install --global pnpm@12.23.0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
COPY packages/api-client/package.json packages/api-client/

FROM base AS build
RUN pnpm install --frozen-lockfile
COPY assets assets
COPY backend backend
COPY frontend frontend
COPY packages packages
RUN pnpm --filter @taskora/backend build && pnpm --filter @taskora/frontend build

FROM base AS dependencies
RUN pnpm install --frozen-lockfile --prod --filter @taskora/backend

FROM node:26-trixie-slim
ENV NODE_ENV=production \
    DATABASE_PATH=/data/taskora.db \
    BACKUP_DIR=/backups \
    HOST=0.0.0.0 \
    PORT=3000
COPY --from=dependencies /app/node_modules /app/node_modules
COPY --from=dependencies /app/backend /app/backend
COPY --from=build /app/backend/dist /app/backend/dist
COPY backend/drizzle /app/backend/drizzle
COPY --from=build /app/frontend/build /app/frontend/build
# A new volume takes over the owner of the folder it is mounted on.
RUN mkdir /data /backups && chown node:node /data /backups
USER node
WORKDIR /app/backend
EXPOSE 3000
HEALTHCHECK --start-period=10s CMD node -e "fetch('http://127.0.0.1:3000/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
CMD ["node", "dist/start.js"]
