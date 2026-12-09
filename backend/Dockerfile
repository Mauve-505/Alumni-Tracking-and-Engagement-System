FROM node:24-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

# Uploads must be mounted on a persistent volume in production.
RUN mkdir -p /data/uploads && chown -R node:node /app /data
USER node

EXPOSE 5000
CMD ["node", "server.js"]
