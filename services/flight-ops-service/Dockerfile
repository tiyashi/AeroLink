FROM node:22-alpine

WORKDIR /workspace/services/flight-ops-service

COPY services/flight-ops-service/package*.json ./
RUN npm install --omit=dev

COPY services/flight-ops-service/src/ ./src/
COPY services/flight-ops-service/.env ./

COPY shared/ /workspace/shared/
RUN cd /workspace/shared && npm install --omit=dev && ln -s /workspace/shared /shared

ENV NODE_PATH=/workspace/shared/node_modules

EXPOSE 3005
CMD ["node", "src/index.js"]
