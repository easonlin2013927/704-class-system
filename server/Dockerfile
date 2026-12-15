FROM node:22-alpine
WORKDIR /app
COPY --chmod=644 package.json package-lock.json ./
RUN npm ci --omit=dev
COPY --chmod=644 *.mjs ./
RUN mkdir -p /data/chat-files && chown -R node:node /data/chat-files
USER node
EXPOSE 7040
CMD ["node", "index.mjs"]
