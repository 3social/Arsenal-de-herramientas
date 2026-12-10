'use strict';
// Lógica común de los bots: un mensaje entra, se guarda o se busca, y se responde.
const { extractUrls } = require('../util');
const { searchCatalog } = require('../analyze');
const { savedText, duplicateText, searchText, HELP } = require('./messages');

// Todas las respuestas empiezan con esta marca: así el bot nunca se responde a sí mismo
const MARK = '🧰 ';

async function handleIncoming(arsenal, text, rawReply, origin) {
  const reply = t => rawReply(MARK + t);
  const msg = String(text || '').trim();
  if (msg.startsWith(MARK.trim())) return;
  if (!msg) return;
  const search = msg.match(/^(?:buscar|busca|\/buscar|\/search)\s+(.+)/is);
  if (search) {
    try { await reply(searchText(await searchCatalog(search[1], arsenal.store.all()), arsenal.store.all())); }
    catch (e) { await reply('⚠️ No pude buscar: ' + e.message); }
    return;
  }
  const urls = extractUrls(msg);
  if (!urls.length) { await reply(HELP); return; }
  const copy = urls.length === 1 ? msg.replace(urls[0], '').trim() : '';
  for (const url of urls.slice(0, 20)) {
    try {
      const { item, duplicate } = await arsenal.capture({ url, copy, origin });
      if (duplicate) { await reply(duplicateText(item)); continue; }
      arsenal.onDone(item.id, (results, error) => reply(savedText(results, error)).catch(e => console.error('[bot]', e.message)));
    } catch (e) {
      await reply('⚠️ ' + url + '\n' + e.message);
    }
  }
  if (urls.length > 1) await reply(`⏳ Analizando ${Math.min(urls.length, 20)} links…`);
}

module.exports = { handleIncoming, MARK };
