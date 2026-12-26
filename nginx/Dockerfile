FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared-contracts/package.json shared-contracts/
COPY server-api/package.json server-api/
COPY client-pwa/package.json client-pwa/
RUN npm ci
COPY tsconfig.base.json ./
COPY shared-contracts shared-contracts
COPY client-pwa client-pwa
RUN npm run build -w client-pwa

FROM nginx:1.28-alpine
RUN apk add --no-cache openssl
COPY nginx/nginx.conf /etc/nginx/conf.d/default.conf
COPY nginx/make-cert.sh /docker-entrypoint.d/10-make-cert.sh
RUN chmod +x /docker-entrypoint.d/10-make-cert.sh
COPY --from=build /app/client-pwa/dist /usr/share/nginx/html
