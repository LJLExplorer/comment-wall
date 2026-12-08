FROM node:22-bookworm-slim

WORKDIR /app
ENV PORT=3000 \
    DB_PATH=/app/data/comment-wall.db \
    npm_config_update_notifier=false

COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps --include=dev --no-audit --no-fund

COPY server ./server
COPY web ./web

RUN npm run build

ENV NODE_ENV=production

EXPOSE 3000
VOLUME ["/app/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["npm", "start"]
