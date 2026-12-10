'use strict';
// Textos de respuesta para los bots (WhatsApp y Telegram).

function savedText(results, error) {
  if (!results || !results.length) return '⚠️ No pude guardar ese link.';
  const lines = results.map(it => {
    const head = `✅ *${it.toolName}* · ${it.area}`;
    const body = it.solves ? `\n${it.solves}` : (it.summary ? `\n${it.summary}` : '');
    const extra = it.sources && it.sources.length > 1 ? `\n(ya la tenías: ahora suma ${it.sources.length} videos)` : '';
    return head + body + extra;
  });
  if (error) lines.push('\n⚠️ La IA tuvo un problema; quedó guardado con lo que se pudo leer. Puedes reanalizarlo desde la app.');
  return lines.join('\n\n');
}

function duplicateText(it) {
  return `ℹ️ Ya lo tenías guardado: *${it.toolName || it.url}*${it.area ? ' · ' + it.area : ''}`;
}

function searchText(res, items) {
  const byId = new Map(items.map(i => [i.id, i]));
  const rows = (res.matches || []).map((m, i) => {
    const it = byId.get(m.id);
    if (!it) return '';
    return `${i + 1}. *${it.toolName}* — ${m.why}${it.officialUrl ? '\n' + it.officialUrl : ''}`;
  }).filter(Boolean);
  return [res.answer, ...rows, res.gap ? '\nTe falta: ' + res.gap : ''].filter(Boolean).join('\n\n') || 'No encontré nada para eso.';
}

const HELP = 'Mándame un link (reel, TikTok, Short, GitHub o web) y lo guardo y clasifico.\n' +
  'Puedes agregar texto junto al link para dar contexto.\n' +
  'Para buscar escribe: buscar <lo que necesitas>\nEjemplo: buscar clonar voz para un agente';

module.exports = { savedText, duplicateText, searchText, HELP };
