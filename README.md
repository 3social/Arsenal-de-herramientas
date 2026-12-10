# 🧰 Arsenal de herramientas

**Deja de guardar links en WhatsApp para nunca volver a verlos.** Pega (o comparte) el link del reel, TikTok, Short, repo de GitHub o página web donde viste una herramienta. La IA entiende qué es, qué problema resuelve y lo clasifica. Después buscas por tema o describes tu problema —*"necesito clonar voz para un agente"*— y te dice cuáles de tus herramientas guardadas sirven y cómo usarlas.

Código abierto, en español, se instala en tu propio servidor en minutos y tus datos son tuyos.

![Arsenal de herramientas en escritorio](docs/captura-escritorio.png)

<details>
<summary>Ver en celular</summary>

![Arsenal de herramientas en celular](docs/captura-celular.png)

</details>

> *English summary:* self-hosted, Spanish-first catalog for the tools you discover while scrolling. Share a Reel/TikTok/Short/GitHub/web link and an LLM (any OpenAI-compatible API) identifies the tool, what it solves, and files it. Search by problem in natural language. Docker image, zero npm dependencies, optional WhatsApp (Evolution API) and Telegram capture. MIT.

---

## Qué hace

- **Entiende el link, no solo lo guarda.** Lee la página, el caption del video (con `yt-dlp`), el README si es GitHub y, si lo activas, transcribe el audio del video. Con eso identifica la herramienta, qué es, qué resuelve, precio (gratis, freemium, pago, open source), etiquetas y 2–3 usos concretos.
- **Un video con 5 herramientas = 5 fichas.** Si el reel es tipo “5 IAs para…”, crea una ficha por cada una.
- **Une duplicados.** Si tres videos distintos hablan de la misma herramienta, quedan en una sola ficha con los tres links como fuentes.
- **Búsqueda con IA.** Escribe el problema y te responde con las herramientas de tu catálogo que sirven, por qué y cómo usarlas (incluso combos). También te dice qué tipo de herramienta te falta.
- **Estados:** por probar, probada, en uso, descartada. Más favoritas y notas por cliente o proyecto.
- **Captura desde donde estés:** botón *Compartir* en Android, atajo en iPhone, botón en la barra de favoritos de la computadora, **WhatsApp** (Evolution API) o **Telegram**.
- **Importa tu historial:** pega un chat de WhatsApp exportado completo y saca todos los links solo.
- **Sin dependencias de npm,** respaldos diarios automáticos, exportación a JSON y CSV.
- **Cualquier IA compatible con OpenAI:** OpenAI, OpenRouter, Groq, Together, Ollama o LM Studio.

## Cómo funciona

```
Link (app, WhatsApp, Telegram, Compartir)
        │
        ▼
   Cola en segundo plano ──► lee página + caption (yt-dlp) + README + transcripción (opcional)
        │
        ▼
   IA: identifica herramientas ──► une duplicados ──► guarda en /data/items.json
        │
        ▼
   App web: filtra por área y estado · busca con IA · edita · exporta
```

---

## Instalación

Necesitas un servidor con Docker (cualquier VPS de 5 USD sirve) y una API key de un proveedor de IA compatible con OpenAI.

### Opción A — Docker Compose (5 minutos)

```bash
git clone https://github.com/3social/arsenal-de-herramientas.git
cd arsenal-de-herramientas
cp .env.example .env
nano .env            # cambia ARSENAL_KEY y pon tu OPENAI_API_KEY
docker compose up -d
```

Abre `http://IP-DE-TU-SERVIDOR:3000`, escribe tu `ARSENAL_KEY` y listo.

> Para usarlo desde el celular y que funcione *Compartir* necesitas **HTTPS**. Ponlo detrás de un proxy con certificado (Caddy, Traefik, Nginx Proxy Manager, Easypanel, Coolify…).

### Opción B — Easypanel

1. En tu proyecto: **+ Service → App**. Nómbralo `arsenal`.
2. **Source → GitHub**: repositorio `3social/arsenal-de-herramientas` (o tu fork), rama `main`, ruta `/`. **Build → Dockerfile**.
3. **Environment**: copia lo de `.env.example` y completa al menos `ARSENAL_KEY` y `OPENAI_API_KEY`.
4. **Mounts → Volume**: nombre `arsenal-data`, ruta `/data`. *(Sin esto pierdes los datos en cada despliegue.)*
5. **Domains**: agrega tu dominio y apunta al puerto `3000`. Easypanel pone el HTTPS.
6. **Deploy.**

En Coolify, Dokploy, CapRover o Railway es igual: imagen desde el `Dockerfile`, volumen persistente en `/data`, puerto `3000`.

### Opción C — Node.js sin Docker

Requiere Node 20 o superior. `yt-dlp` y `ffmpeg` son opcionales (sin ellos no lee el caption ni transcribe).

```bash
git clone https://github.com/3social/arsenal-de-herramientas.git
cd arsenal-de-herramientas
ARSENAL_KEY=tu-clave OPENAI_API_KEY=sk-... DATA_DIR=./data npm start
```

¿Solo quieres verlo funcionar sin API key? `npm run dev` arranca con una IA simulada y la clave `demo`.

---

## Guardar links desde cualquier lado

| Dónde | Cómo |
|---|---|
| **App web** | Pega el link y toca *Guardar*. Opcional: “+ Añadir lo que dice el video” mejora mucho el análisis cuando Instagram o Facebook no dejan leer la página. |
| **Android** | Abre tu Arsenal en Chrome → menú ⋮ → **Instalar app**. Desde Instagram, TikTok o YouTube: **Compartir → Arsenal**. Se guarda solo. |
| **iPhone** | Ver [atajo de iPhone](#atajo-de-iphone) abajo. |
| **Computadora** | En *Ayuda y ajustes* arrastra el botón **+ Arsenal** a la barra de favoritos. Tócalo en cualquier página para guardarla. |
| **WhatsApp** | Le mandas el link a un número y te responde con la ficha. Ver [WhatsApp](#whatsapp-con-evolution-api). |
| **Telegram** | Igual, con un bot. Ver [Telegram](#telegram). |
| **Historial** | *Importar varios* → pega un chat de WhatsApp exportado (Chat → Más → Exportar chat → Sin archivos). |

### Atajo de iPhone

1. Abre tu Arsenal en **Safari** e inicia sesión una vez.
2. App **Atajos** → **+** → nombre “Arsenal”.
3. Toca **ⓘ** y activa **Mostrar en hoja para compartir**. En tipos acepta **URLs** y **Texto**.
4. Agrega la acción **URL** con: `https://TU-DOMINIO/?url=` y al final inserta la variable **Entrada del atajo**.
5. Agrega la acción **Abrir URLs**.
6. Desde Instagram o TikTok: **Compartir → Arsenal**. Se abre tu Arsenal y lo guarda.

---

## Configuración

Todo se configura con variables de entorno (ver [`.env.example`](.env.example)).

| Variable | Por defecto | Para qué |
|---|---|---|
| `ARSENAL_KEY` | *(obligatoria)* | Clave para entrar a la app y usar la API. Si falta, se genera una temporal y se muestra en los logs. |
| `OPENAI_API_KEY` | — | API key de tu proveedor de IA. |
| `OPENAI_MODEL` | `gpt-4.1-mini` | Modelo para analizar y buscar. |
| `OPENAI_BASE_URL` | `https://api.openai.com/v1` | Cambia para OpenRouter, Groq, Ollama, etc. |
| `OPENAI_JSON_MODE` | `true` | Ponlo en `false` si tu proveedor no acepta `response_format`. |
| `APP_NAME` | `Arsenal de herramientas` | Nombre que se muestra. |
| `ARSENAL_CONTEXT` | genérico | Para quién son los usos sugeridos. Ej.: *“una agencia de IA que hace agentes de WhatsApp para inmobiliarias”*. |
| `YTDLP` | `true` | Lee el caption del video con yt-dlp (gratis). |
| `YTDLP_COOKIES` | — | Ruta a un `cookies.txt` si Instagram o Facebook exigen sesión. |
| `TRANSCRIBE` | `false` | Transcribe el audio del video con Whisper (consume tokens). |
| `TRANSCRIBE_MODEL` | `whisper-1` | Modelo de transcripción. |
| `TRANSCRIBE_BASE_URL` / `TRANSCRIBE_API_KEY` | los de la IA | Para transcribir con otro proveedor (por ejemplo Groq, más barato). |
| `TRANSCRIBE_MAX_SECONDS` | `600` | No transcribe videos más largos. |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_ALLOWED_IDS` | — | Activa el bot de Telegram. |
| `WHATSAPP_*`, `EVOLUTION_*` | — | Activa la captura por WhatsApp. |
| `DATA_DIR` | `/data` (Docker) | Dónde se guardan los datos y respaldos. |
| `BACKUPS_TO_KEEP` | `14` | Días de respaldos diarios que se conservan. |
| `QUEUE_CONCURRENCY` | `2` | Links que se analizan al mismo tiempo. |

### Ejemplos de proveedores de IA

```bash
# OpenAI
OPENAI_API_KEY=sk-...            OPENAI_MODEL=gpt-4.1-mini
# OpenRouter (cientos de modelos)
OPENAI_BASE_URL=https://openrouter.ai/api/v1   OPENAI_API_KEY=sk-or-...   OPENAI_MODEL=openai/gpt-4.1-mini
# Groq (rápido; también transcribe barato con whisper-large-v3)
OPENAI_BASE_URL=https://api.groq.com/openai/v1 OPENAI_API_KEY=gsk_...    OPENAI_MODEL=llama-3.3-70b-versatile
# Ollama en la misma máquina (sin costo, necesita un modelo bueno siguiendo JSON)
OPENAI_BASE_URL=http://host.docker.internal:11434/v1   OPENAI_MODEL=qwen2.5:14b
```

---

## WhatsApp con Evolution API

Le mandas un link al número del Arsenal y te responde: *“🧰 ✅ n8n · Automatización — Conecta apps y automatiza procesos…”*. También puedes escribir `buscar clonar voz` y te responde con lo que tienes guardado.

> ⚠️ Una instancia de Evolution API tiene **un solo webhook**. Usa una **instancia dedicada** para el Arsenal (con un número secundario) para no romper otros bots que ya tengas.

1. En Evolution API crea una instancia, por ejemplo `arsenal`, y conéctala escaneando el QR.
2. En las variables del Arsenal:
   ```
   WHATSAPP_WEBHOOK_SECRET=una-cadena-larga-al-azar
   WHATSAPP_ALLOWED_NUMBERS=50688887777          # tu número con código de país, sin +
   EVOLUTION_API_URL=https://tu-evolution.ejemplo.com
   EVOLUTION_API_KEY=la-apikey-de-evolution
   EVOLUTION_INSTANCE=arsenal
   ```
3. En Evolution, configura el webhook de la instancia:
   - URL: `https://TU-DOMINIO/hook/whatsapp?secret=una-cadena-larga-al-azar`
   - Evento: `MESSAGES_UPSERT`
4. Desde tu WhatsApp mándale un link al número de la instancia.

Solo responde a los números de `WHATSAPP_ALLOWED_NUMBERS`. Ignora grupos. Si conectas tu propio número, funciona escribiéndote en el chat contigo mismo.

## Telegram

1. Habla con [@BotFather](https://t.me/BotFather) → `/newbot` → copia el token.
2. Pon `TELEGRAM_BOT_TOKEN=...` y reinicia.
3. Escríbele `/start` a tu bot: te responde con tu ID.
4. Pon `TELEGRAM_ALLOWED_IDS=tu-id` y reinicia.

No necesita dominio público ni webhook: el bot pregunta a Telegram cada pocos segundos.

---

## API (para n8n, Make o scripts)

Un solo endpoint: `POST /api` con JSON. La clave va en el cuerpo (`"key"`) o en `Authorization: Bearer TU_CLAVE`.

```bash
# Guardar un link
curl -X POST https://TU-DOMINIO/api -H "Authorization: Bearer TU_CLAVE" \
  -H "Content-Type: application/json" \
  -d '{"action":"add","url":"https://github.com/n8n-io/n8n","copy":"opcional: lo que dice el video"}'

# Buscar con IA
curl -X POST https://TU-DOMINIO/api -H "Authorization: Bearer TU_CLAVE" \
  -H "Content-Type: application/json" -d '{"action":"search","query":"scraping de leads"}'
```

| `action` | Campos | Devuelve |
|---|---|---|
| `list` | — | `items`, `pending`, `features` |
| `add` | `url`, `copy?`, `note?`, `force?` | la ficha (en cola) o `duplicate: true` |
| `bulk` | `text` (cualquier texto con links) | cuántos encontró, agregó y repetidos |
| `update` | `id`, `fields` (`toolName`, `area`, `status`, `pricing`, `summary`, `solves`, `tags`, `useCases`, `officialUrl`, `note`, `fav`) | la ficha |
| `reanalyze` | `id`, `copy?` | la ficha (en cola) |
| `delete` | `id` | `ok` |
| `search` | `query` | `answer`, `matches[{id, why, how}]`, `gap` |
| `import` | `items` (un respaldo JSON) | `imported` |

`GET /health` responde sin clave con el estado del servicio.

---

## Respaldos y actualizaciones

- Todo vive en `/data/items.json`. Cada día se guarda una copia `backup-AAAA-MM-DD.json` (se conservan 14).
- Desde la app: *Ayuda y ajustes → Descargar JSON / CSV* y *Importar JSON*.
- **Actualizar con Docker Compose:** `git pull && docker compose up -d --build`. En Easypanel: *Deploy*. Los datos del volumen no se tocan y las fichas de versiones anteriores se migran solas.

## Seguridad

- Es una instancia **personal o de equipo**: todos los que tengan la clave ven y editan el mismo catálogo. Usa una clave larga y siempre HTTPS.
- Tras 10 intentos fallidos de clave, esa IP queda bloqueada 15 minutos.
- No lee direcciones internas de tu servidor (protección SSRF), ni siquiera si un link redirige a una.
- Solo guarda el link, el texto y el análisis. No descarga ni vuelve a publicar videos (el audio para transcribir se borra al terminar).
- Corre como usuario sin privilegios dentro del contenedor.

## Limitaciones conocidas

- **Instagram y Facebook** a veces no dejan leer la página ni el caption sin sesión. En esos casos el análisis es más pobre: pega el copy del video (o activa `YTDLP_COOKIES`) y toca *Reanalizar*.
- La calidad del análisis depende del modelo. `gpt-4.1-mini` o similares funcionan bien. Los modelos locales pequeños pueden fallar al devolver JSON.
- Pensado para miles de herramientas, no millones (guarda en un archivo JSON).

---

## Desarrollo

```bash
npm run dev     # IA simulada, clave "demo", recarga al guardar
npm test        # pruebas con node:test (sin red, IA simulada)
```

```
src/
  server.js        HTTP, autenticación y acciones de la API
  arsenal.js       cola, unión de duplicados, ciclo de vida de cada link
  extract.js       lectura de páginas, README de GitHub, yt-dlp, transcripción, protección SSRF
  analyze.js       prompts y normalización de lo que devuelve la IA, búsqueda
  ai.js            cliente compatible con OpenAI
  store.js         archivo JSON con escritura atómica, migraciones y respaldos
  channels/        WhatsApp (Evolution API) y Telegram
public/index.html  la app (un solo archivo, sin build)
```

## Hoja de ruta

- [ ] Varios usuarios con cuentas propias (Supabase / Postgres)
- [ ] Búsqueda semántica con embeddings
- [ ] Colecciones públicas para compartir (“Las 20 mejores IAs para inmobiliarias”)
- [ ] Extensión de navegador
- [ ] Resumen semanal: “guardaste 12, estas 3 valen la pena probar”
- [ ] Comparar herramientas lado a lado

¿Ideas o errores? Abre un *issue* o un *pull request*.

## Licencia

[MIT](LICENSE). Hecho por [FLAMIA](https://flamiagroup.com): agentes de IA, automatización y CRM para negocios en Latinoamérica.
