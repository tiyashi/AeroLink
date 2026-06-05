FROM node:22-alpine

WORKDIR /workspace/services/payment-service

COPY services/payment-service/package*.json ./
RUN npm install --omit=dev

COPY services/payment-service/src/ ./src/
COPY services/payment-service/.env ./

COPY shared/ /workspace/shared/
RUN cd /workspace/shared && npm install --omit=dev && ln -s /workspace/shared /shared

ENV NODE_PATH=/workspace/shared/node_modules

EXPOSE 3006
CMD ["node", "src/index.js"]
