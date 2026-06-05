FROM node:22-alpine

# Workspace layout: WORKDIR mirrors monorepo so ../../../../shared resolves to /workspace/shared
WORKDIR /workspace/services/booking-service

# Install service dependencies
COPY services/booking-service/package*.json ./
RUN npm install --omit=dev

# Copy service source
COPY services/booking-service/src/ ./src/
COPY services/booking-service/.env ./

# Install all shared module dependencies (CloudWatch, X-Ray, EventBridge, SQS)
COPY shared/ /workspace/shared/
RUN cd /workspace/shared && npm install --omit=dev && \
    ln -s /workspace/shared /shared

ENV NODE_PATH=/workspace/shared/node_modules

EXPOSE 3002
CMD ["node", "src/index.js"]
