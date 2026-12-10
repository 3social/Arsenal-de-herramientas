'use strict';
// Bot de Telegram por long polling: funciona aunque el servidor no tenga dominio público.
const config = require('../config');
const { handleIncoming } = require('./handle');

function startTelegram(arsenal) {
  const { token, allowed } = config.telegram;
  if (!token) return null;
  const api = (method, body) => fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(65000)
  }).then(r => r.json());
  const send = (chatId, text) => api('sendMessage', { chat_id: chatId, text, parse_mode: 'Markdown', disable_web_page_preview: true })
    .then(r => (r.ok ? r : api('sendMessage', { chat_id: chatId, text: text.replace(/\*/g, ''), disable_web_page_preview: true })));

  let offset = 0, stopped = false;
  async function loop() {
    while (!stopped) {
      try {
        const r = await api('getUpdates', { offset, timeout: 50, allowed_updates: ['message'] });
        for (const u of (r && r.result) || []) {
          offset = u.update_id + 1;
          const m = u.message;
          if (!m || !m.chat) continue;
          const chatId = String(m.chat.id), userId = String((m.from && m.from.id) || '');
          const text = m.text || m.caption || '';
          if (/^\/start|^\/id/.test(text)) { await send(chatId, `Tu ID de Telegram es ${userId}.\nAgrégalo a TELEGRAM_ALLOWED_IDS para usar este bot.`); continue; }
          if (allowed.length && !allowed.includes(userId) && !allowed.includes(chatId)) { await send(chatId, 'No tienes acceso a este Arsenal.'); continue; }
          if (!allowed.length) { await send(chatId, `Este bot aún no tiene usuarios permitidos. Tu ID es ${userId}: agrégalo a TELEGRAM_ALLOWED_IDS.`); continue; }
          handleIncoming(arsenal, text, t => send(chatId, t), 'telegram').catch(e => console.error('[telegram]', e.message));
        }
      } catch (e) {
        console.error('[telegram]', e.message);
        await new Promise(r => setTimeout(r, 5000));
      }
    }
  }
  loop();
  console.log('[telegram] bot activo');
  return { stop: () => { stopped = true; } };
}

module.exports = { startTelegram };
