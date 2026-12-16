# Production image: one container serves the API (/api) and the React app (/).
# Build:  docker build -t dottif-leave .
# Run:    docker run -p 3000:3000 -e DATABASE_URL=... -e JWT_SECRET=... dottif-leave

# ---- 1. Build the React frontend ------------------------------------------
FROM node:24-slim AS web
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ---- 2. Build the NestJS API ----------------------------------------------
FROM node:24-slim AS api
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json backend/prisma.config.ts ./
COPY backend/prisma ./prisma
# postinstall runs `prisma generate`
RUN npm ci
COPY backend/ ./
RUN npm run build && npm prune --omit=dev

# ---- 3. Runtime ------------------------------------------------------------
FROM node:24-slim
ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app
COPY --from=api --chown=node:node /app/backend/package.json /app/backend/prisma.config.ts ./
COPY --from=api --chown=node:node /app/backend/node_modules ./node_modules
COPY --from=api --chown=node:node /app/backend/prisma ./prisma
COPY --from=api --chown=node:node /app/backend/dist ./dist
COPY --from=web --chown=node:node /app/frontend/dist ./public
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://localhost:'+process.env.PORT+'/api/health/live').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Apply pending database migrations, then start the server.
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
