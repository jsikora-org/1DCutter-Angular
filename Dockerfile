# Wzorem web/Dockerfile w dev-whisper/CarWash. Angular 21 (Node >= 20.19 / 22.12).
FROM node:22-alpine AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
RUN --mount=type=cache,target=/build/.angular/cache npx ng build --configuration production

FROM nginx:1.27-alpine
# outputPath.browser = "" w angular.json -> pliki leżą bezpośrednio w dist/onedcutter
COPY --from=build /build/dist/onedcutter /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
