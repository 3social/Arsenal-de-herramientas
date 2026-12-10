'use strict';
// Captura por WhatsApp con Evolution API (webhook del evento MESSAGES_UPSERT).
const config = require('../config');
const { safeEqual } = require('../util');
const { handleIncoming, MARK } = require('./handle');

const enabled = () => !!(config.whatsapp.secret && config.whatsapp.evolutionUrl && config.whatsapp.evolutionKey && config.whatsapp.instance);

async function sendText(number, text) {
  const w = config.whatsapp;
  const r = await fetch(`${w.evolutionUrl}/message/sendText/${encodeURIComponent(w.instance)}`, {
    method: 'POST', signal: AbortSignal.timeout(20000),
    headers: { 'Content-Type': 'application/json', apikey: w.evolutionKey },
    body: JSON.stringify({ number, text })
  });
  if (!r.ok) throw new Error('Evolution API respondió ' + r.status);
}

// Extrae número y texto de los formatos que manda Evolution API v2
function parseEvolution(body) {
  const d = body && (body.data || body);
  const msg = Array.isArray(d) ? d[0] : d;
  if (!msg || !msg.key) return null;
  const jid = String(msg.key.remoteJid || '');
  if (jid.endsWith('@g.us') || jid === 'status@broadcast') return null; // ignora grupos y estados
  const m = msg.message || {};
  const text = m.conversation || (m.extendedTextMessage && m.extendedTextMessage.text) ||
    (m.imageMessage && m.imageMessage.caption) || (m.videoMessage && m.videoMessage.caption) || '';
  const number = (jid.split('@')[0] || '').replace(/\D/g, '');
  return { number, text, fromMe: !!msg.key.fromMe, event: String(body.event || '') };
}

async function handleWebhook(arsenal, req, body, query) {
  if (!enabled()) return { status: 404, body: { error: 'WhatsApp no está configurado' } };
  const secret = query.get('secret') || req.headers['x-arsenal-secret'] || '';
  if (!safeEqual(secret, config.whatsapp.secret)) return { status: 401, body: { error: 'Secreto inválido' } };
  const p = parseEvolution(body);
  if (!p || !p.text) return { status: 200, body: { ok: true, ignored: true } };
  if (p.event && !/messages[._]upsert/i.test(p.event)) return { status: 200, body: { ok: true, ignored: true } };
  // Mensajes que tú mismo envías se procesan solo si van al chat contigo mismo; evita bucles con las respuestas del bot
  if (p.fromMe && !config.whatsapp.allowed.includes(p.number)) return { status: 200, body: { ok: true, ignored: true } };
  if (p.text.startsWith(MARK.trim())) return { status: 200, body: { ok: true, ignored: true } };
  if (!config.whatsapp.allowed.includes(p.number)) return { status: 200, body: { ok: true, ignored: true } };
  handleIncoming(arsenal, p.text, t => sendText(p.number, t), 'whatsapp').catch(e => console.error('[whatsapp]', e.message));
  return { status: 200, body: { ok: true } };
}

module.exports = { handleWebhook, parseEvolution, enabled };
