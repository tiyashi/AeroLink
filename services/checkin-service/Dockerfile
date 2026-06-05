FROM node:22-alpine

WORKDIR /workspace/services/checkin-service

COPY services/checkin-service/package*.json ./
RUN npm install --omit=dev

COPY services/checkin-service/src/ ./src/
COPY services/checkin-service/.env ./

COPY shared/ /workspace/shared/
RUN cd /workspace/shared && npm install --omit=dev && ln -s /workspace/shared /shared

ENV NODE_PATH=/workspace/shared/node_modules

EXPOSE 3003
CMD ["node", "src/index.js"]
