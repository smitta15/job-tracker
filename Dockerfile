FROM node:20-alpine AS backend
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend/ ./
RUN npm run build
ENV NODE_ENV=production
EXPOSE 4000
CMD ["node","dist/server.js"]
