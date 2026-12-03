# CoWork'Space Web (frontend) — Vite build + nginx
# Build: docker build -t cowork-web ./apps/web
# Run:   docker run --rm -p 8080:80 cowork-web

FROM node:26-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html ./
COPY public ./public
COPY vite.config.js ./
COPY src ./src

# Optional build-time API base URL (defaults handled in the app)
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
