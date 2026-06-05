FROM node:22-alpine

WORKDIR /app

COPY api-gateway/package*.json ./
RUN npm install --omit=dev

COPY api-gateway/src/ ./src/
COPY api-gateway/.env* ./

# Install shared module so observability imports (../../shared/...) resolve
COPY shared/ /shared/
RUN cd /shared && npm install --omit=dev

ENV NODE_PATH=/shared/node_modules

EXPOSE 3000

CMD ["node", "src/index.js"]
