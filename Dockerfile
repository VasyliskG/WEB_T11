# syntax=docker/dockerfile:1

# ---------- Етап 1: builder — повні залежності + компіляція TypeScript ----------
FROM node:22-alpine AS builder
WORKDIR /app

# Спочатку лише маніфести: шар з node_modules кешується, поки вони не змінюються
COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build \
 # прибираємо devDependencies (jest, ts-node, @nestjs/cli ...) перед копіюванням
 && npm prune --omit=dev \
 && npm cache clean --force

# ---------- Етап 2: runner — лише скомпільований код і prod-залежності ----------
FROM node:22-alpine AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    DB_LOGGING=false
WORKDIR /app

COPY --from=builder --chown=node:node /app/package.json ./
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --chown=node:node public ./public

# Без root-привілеїв
USER node
EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=5 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/docs-json" > /dev/null || exit 1

# Міграції зі скомпільованого data-source.js, потім старт застосунку
CMD ["sh", "-c", "node node_modules/typeorm/cli.js migration:run -d dist/database/data-source.js && node dist/main.js"]
