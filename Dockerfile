FROM node:24-alpine
WORKDIR /app
COPY --chown=node:node package.json ./
COPY --chown=node:node src src
COPY --chown=node:node public public
COPY --chown=node:node vendor vendor
ENV HOST=0.0.0.0 PORT=5080
USER node
EXPOSE 5080
CMD ["node", "src/server.mjs"]
