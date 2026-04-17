FROM node:22-bookworm-slim AS build

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends git \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json pnpm-workspace.yaml tsconfig.json tsconfig.base.json vitest.config.ts ./
COPY apps ./apps
COPY packages ./packages
COPY examples ./examples

RUN npm ci
RUN npm run build

FROM node:22-bookworm-slim AS runtime

WORKDIR /app
ENV NODE_ENV=production

RUN apt-get update \
  && apt-get install -y --no-install-recommends git \
  && rm -rf /var/lib/apt/lists/*

COPY --from=build /app /app

FROM runtime AS vault-api

ENV HOST=0.0.0.0
ENV PORT=3077
ENV VAULT_ROOT=/vault
EXPOSE 3077
CMD ["node", "apps/vault-api/dist/main.js"]

FROM runtime AS whatsapp-gateway

ENV HOST=0.0.0.0
ENV WHATSAPP_GATEWAY_PORT=3088
ENV VAULT_ROOT=/vault
ENV WHATSAPP_BAILEYS_ENABLED=false
ENV WHATSAPP_BAILEYS_AUTH_DIR=/data/baileys-auth
ENV WHATSAPP_SESSION_FILE=/data/session-state.json
ENV WHATSAPP_MESSAGE_STORE_FILE=/data/messages.json
EXPOSE 3088
CMD ["node", "apps/whatsapp-gateway/dist/main.js"]

FROM runtime AS mcp-server

ENV VAULT_ROOT=/vault
CMD ["node", "apps/mcp-server/dist/main.js"]
