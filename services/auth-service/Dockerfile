FROM node:22-alpine

# Workspace layout: WORKDIR mirrors monorepo so ../../../../shared resolves to /workspace/shared
WORKDIR /workspace/services/auth-service

# Install service dependencies
COPY services/auth-service/package*.json ./
RUN npm install --omit=dev

# Copy service source
COPY services/auth-service/src/ ./src/
COPY services/auth-service/.env* ./

# Install shared module dependencies (DynamoDB, CloudWatch, EventBridge, SQS)
COPY shared/ /workspace/shared/
RUN cd /workspace/shared && npm install --omit=dev && \
    ln -s /workspace/shared /shared

# Allow Node to resolve shared packages (e.g. @aws-sdk/lib-dynamodb) from shared/node_modules
ENV NODE_PATH=/workspace/shared/node_modules

EXPOSE 3001
CMD ["node", "src/index.js"]
