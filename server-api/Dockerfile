FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared-contracts/package.json shared-contracts/
COPY server-api/package.json server-api/
COPY client-pwa/package.json client-pwa/
RUN npm ci --omit=dev --workspace server-api --workspace shared-contracts
COPY tsconfig.base.json ./
COPY shared-contracts shared-contracts
COPY server-api server-api
USER node
EXPOSE 3000
CMD ["npx", "tsx", "server-api/src/index.ts"]
