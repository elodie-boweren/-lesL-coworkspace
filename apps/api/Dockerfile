# CoWork'Space API — production image
# Build: docker build -t cowork-api ./apps/api
# Run:   docker run --rm -p 3000:3000 --env-file .env cowork-api
#
# At container start: `prisma migrate deploy` (when prisma/ exists) then `node src/server.js`.

FROM node:26-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json ./
COPY src ./src
COPY docker-entrypoint.sh ./docker-entrypoint.sh
# When Prisma is added, include schema + migrations in the image:
# COPY prisma ./prisma
# RUN npx prisma generate

RUN chmod +x ./docker-entrypoint.sh

EXPOSE 3000
ENTRYPOINT ["./docker-entrypoint.sh"]
