# CoWork'Space API — production image
# Build: docker build -t cowork-api ./apps/api
# Run:   docker run --rm -p 3000:3000 --env-file .env cowork-api
#
# Build: COPY prisma + `prisma generate`. Start: `prisma migrate deploy` then `node src/server.js`.

FROM node:26-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY src ./src
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN npx prisma generate

RUN chmod +x ./docker-entrypoint.sh

EXPOSE 3000
ENTRYPOINT ["./docker-entrypoint.sh"]
