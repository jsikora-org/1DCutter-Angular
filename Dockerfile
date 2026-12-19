# Wzorem web/Dockerfile w dev-whisper/CarWash. Node 18 — Angular 15 (engines w package.json: 18.12.1).
FROM node:18-alpine AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
# defaultConfiguration w angular.json = production -> environment.prod.ts (API_URL: '/api').
RUN --mount=type=cache,target=/build/.angular/cache npx ng build --configuration production

FROM nginx:1.27-alpine
COPY --from=build /build/dist/OneDCutter-A /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
