#!/bin/sh
# Los volúmenes suelen crearse como root: se le da la carpeta de datos al usuario node
# y la app corre sin privilegios.
set -e
if [ "$(id -u)" = "0" ]; then
  mkdir -p "${DATA_DIR:-/data}"
  chown -R node:node "${DATA_DIR:-/data}" 2>/dev/null || true
  exec su-exec node "$@"
fi
exec "$@"
