FROM node:26-alpine AS packages
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci

# For "dev test" only: the same code, with a browser to visit the site.
FROM packages AS test
USER root
RUN apk add --no-cache caddy chromium-headless-shell postgresql18-client
USER node
COPY --chown=node:node . .

FROM packages AS app
COPY --chown=node:node . .
