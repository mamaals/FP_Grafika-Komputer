# Stage 1: build the Vite site (home + showroom). VITE_API_URL stays unset so the
# frontend calls /api/chat on its own origin, which nginx proxies to the api service.
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# Stage 2: static files + reverse proxy, running as a non-root user on :8080.
FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
