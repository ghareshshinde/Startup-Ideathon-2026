# Multi-stage production container for Saarthi on Google Cloud Run ($0 hard-stop profile)
FROM node:22-slim AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM node:22-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    FIREBASE_PROJECT_ID=gen-lang-client-0494334017 \
    SAARTHI_ZERO_COST_MODE=true \
    ENABLE_SEARCH_GROUNDING=false \
    SAARTHI_DAILY_USER_AI_LIMIT=60 \
    SAARTHI_DAILY_GLOBAL_AI_LIMIT=300 \
    SAARTHI_DAILY_USER_LIVE_LIMIT=20 \
    SAARTHI_DAILY_GLOBAL_LIVE_LIMIT=100

COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.js ./server.js
COPY --from=builder /app/firebase-applet-config.json ./firebase-applet-config.json

RUN chown -R node:node /app
USER node

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]
