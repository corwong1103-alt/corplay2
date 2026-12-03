FROM node:22.23.5-trixie-slim@sha256:68c76cfad89921b927eae28ba21407475e29d0ce450afcdbe70c1532db042b64
# The service uses only Node built-ins; package managers are not runtime dependencies.
RUN rm -rf /usr/local/lib/node_modules/npm /opt/yarn-v* /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/yarn /usr/local/bin/yarnpkg
RUN apt-get update \
 && apt-get install -y --no-install-recommends --only-upgrade 'zlib1g=1:1.3.dfsg+really1.3.1-1+deb13u1' \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --chown=node:node src ./src
COPY --chown=node:node data ./data
COPY --chown=node:node vendor ./vendor
COPY --chown=node:node contracts ./contracts
COPY --chown=node:node gateway ./gateway
ENV WZH_HOST=0.0.0.0 PORT=8080
USER node
EXPOSE 8080
CMD ["node","gateway/server.mjs"]
