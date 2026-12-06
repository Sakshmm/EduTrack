# EduTrack web image: builds the React app and serves it with NGINX,
# which also proxies /api and the legacy dashboards to the API container.
# NOTE: not yet built or run (Docker was unavailable during development).
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
