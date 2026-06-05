FROM node:22-alpine

WORKDIR /workspace/services/baggage-service

COPY services/baggage-service/package*.json ./
RUN npm install --omit=dev

COPY services/baggage-service/src/ ./src/
COPY services/baggage-service/.env ./

COPY shared/ /workspace/shared/
RUN cd /workspace/shared && npm install --omit=dev && ln -s /workspace/shared /shared

ENV NODE_PATH=/workspace/shared/node_modules

EXPOSE 3004
CMD ["node", "src/index.js"]
