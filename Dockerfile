# syntax=docker/dockerfile:1

# ---- deps: todas las dependencias (dev incluidas, necesarias para compilar) ----
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ---- builder: compila TypeScript ----
FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

# ---- prod-deps: solo dependencias de runtime ----
FROM node:22-alpine AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# ---- migrator: conserva drizzle-kit + migraciones para el Cloud Run Job ----
FROM deps AS migrator
WORKDIR /app
COPY . .
CMD ["npm", "run", "db:migrate"]

# ---- runner: imagen final mínima, non-root ----
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080

RUN addgroup --system --gid 1001 appgroup \
 && adduser --system --uid 1001 --ingroup appgroup appuser

COPY --from=prod-deps --chown=appuser:appgroup /app/node_modules ./node_modules
COPY --from=builder   --chown=appuser:appgroup /app/dist ./dist
COPY --from=builder   --chown=appuser:appgroup /app/package.json ./package.json

# Directorio local de uploads (solo dev). Docker inicializa el volumen nombrado
# con este ownership al crearlo por primera vez. Si el volumen ya existía con
# otro owner: `docker compose down -v` para recrearlo.
RUN mkdir -p /data/uploads && chown -R appuser:appgroup /data/uploads

USER appuser
EXPOSE 8080

CMD ["node", "dist/main.js"]
