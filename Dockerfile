# Arsenal de herramientas — imagen de producción
FROM node:22-alpine

# ffmpeg + yt-dlp: leen el texto del video y bajan el audio para transcribirlo
RUN apk add --no-cache ffmpeg python3 py3-pip su-exec \
 && pip install --no-cache-dir --break-system-packages yt-dlp \
 && apk del py3-pip

WORKDIR /app
COPY package.json ./
COPY src ./src
COPY public ./public
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh && mkdir -p /data && chown node:node /data

ENV NODE_ENV=production \
    PORT=3000 \
    DATA_DIR=/data \
    YTDLP=true

EXPOSE 3000
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health >/dev/null || exit 1

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "src/server.js"]
