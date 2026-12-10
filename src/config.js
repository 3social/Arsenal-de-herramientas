'use strict';
// Toda la configuración sale de variables de entorno. Ver .env.example.

const list = v => String(v || '').split(',').map(s => s.trim()).filter(Boolean);
const bool = (v, d = false) => (v == null || v === '' ? d : /^(1|true|yes|si|sí|on)$/i.test(String(v)));
const num = (v, d) => (Number.isFinite(Number(v)) && v !== '' && v != null ? Number(v) : d);

const env = process.env;

const config = {
  version: '1.0.0',
  port: num(env.PORT, 3000),
  dataDir: env.DATA_DIR || './data',
  publicDir: env.PUBLIC_DIR || require('path').join(__dirname, '..', 'public'),
  // Clave de acceso a la app (obligatoria en producción)
  key: env.ARSENAL_KEY || '',
  // Nombre que se muestra en la app
  appName: env.APP_NAME || 'Arsenal de herramientas',
  // Para quién se analiza: ajusta los usos sugeridos por la IA
  context: env.ARSENAL_CONTEXT || 'una persona o equipo que trabaja con tecnología, inteligencia artificial y automatización',
  // IA compatible con OpenAI (OpenAI, OpenRouter, Groq, Together, Ollama, LM Studio...)
  ai: {
    baseUrl: (env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
    apiKey: env.OPENAI_API_KEY || '',
    model: env.OPENAI_MODEL || 'gpt-4.1-mini',
    jsonMode: bool(env.OPENAI_JSON_MODE, true),
    mock: bool(env.AI_MOCK, false)
  },
  // Lectura del video con yt-dlp (caption gratis) y transcripción opcional del audio
  ytdlp: {
    enabled: bool(env.YTDLP, true),
    bin: env.YTDLP_BIN || 'yt-dlp',
    cookiesFile: env.YTDLP_COOKIES || ''
  },
  transcribe: {
    enabled: bool(env.TRANSCRIBE, false),
    baseUrl: (env.TRANSCRIBE_BASE_URL || env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
    apiKey: env.TRANSCRIBE_API_KEY || env.OPENAI_API_KEY || '',
    model: env.TRANSCRIBE_MODEL || 'whisper-1',
    maxSeconds: num(env.TRANSCRIBE_MAX_SECONDS, 600)
  },
  // Captura por Telegram (long polling, no necesita dominio público)
  telegram: {
    token: env.TELEGRAM_BOT_TOKEN || '',
    allowed: list(env.TELEGRAM_ALLOWED_IDS)
  },
  // Captura por WhatsApp con Evolution API
  whatsapp: {
    secret: env.WHATSAPP_WEBHOOK_SECRET || '',
    allowed: list(env.WHATSAPP_ALLOWED_NUMBERS).map(n => n.replace(/\D/g, '')),
    evolutionUrl: (env.EVOLUTION_API_URL || '').replace(/\/+$/, ''),
    evolutionKey: env.EVOLUTION_API_KEY || '',
    instance: env.EVOLUTION_INSTANCE || ''
  },
  // Permite leer links a IPs privadas (solo para pruebas locales)
  allowPrivateUrls: bool(env.ALLOW_PRIVATE_URLS, false),
  backupsToKeep: num(env.BACKUPS_TO_KEEP, 14),
  concurrency: Math.max(1, num(env.QUEUE_CONCURRENCY, 2))
};

module.exports = config;
