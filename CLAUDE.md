# Arsenal de herramientas — guía para Claude Code

Catálogo personal de Mike: guarda links de herramientas vistas en reels, TikToks, Shorts, GitHub y la web; la IA identifica cada herramienta, qué resuelve y la clasifica. Solo se usa pegando el link en la plataforma (no hay bots de WhatsApp ni Telegram).

## Reglas
- Responde y escribe en español. Sé conciso.
- Node 20+, **sin dependencias de npm**: usa solo la librería estándar. No agregues paquetes sin preguntar.
- La interfaz es un solo archivo, `public/index.html` (HTML + CSS + JS, sin build). Todo valor que venga del servidor se escapa con `esc()` antes de insertarlo.
- Nunca subas claves: van en variables de entorno (ver `.env.example`).
- Antes de hacer commit: `npm test` debe pasar.

## Estructura
- `src/server.js` HTTP, autenticación (`ARSENAL_KEY`) y acciones de la API (`POST /api` con `action`)
- `src/arsenal.js` cola en segundo plano, unión de duplicados
- `src/extract.js` lectura de páginas, README de GitHub, yt-dlp, transcripción, protección SSRF
- `src/analyze.js` prompts a la IA y búsqueda; `src/ai.js` cliente compatible con OpenAI
- `src/store.js` datos en `DATA_DIR/items.json`, migraciones y respaldos diarios
- `test/` pruebas con `node:test` e IA simulada (`AI_MOCK=true`)

## Correr en local
```bash
npm run dev    # IA simulada, clave "demo", http://localhost:3000
npm test
```

## Producción
- Servicio `arsenal` en Easypanel, proyecto `personaldev`, construido desde este repo (rama `main`, `Dockerfile`) con volumen `arsenal-data` en `/data`.
- Para publicar un cambio: commit + push a `main` y luego *Deploy* en Easypanel.
