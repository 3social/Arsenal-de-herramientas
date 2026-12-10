'use strict';
// Convierte lo leído de un link en fichas de herramientas, y responde búsquedas.
const config = require('./config');
const { AREAS, PRICES } = require('./constants');
const { chatJson } = require('./ai');
const { clip } = require('./util');

const SYSTEM = () => `Eres el curador de un catálogo personal de herramientas tecnológicas para ${config.context}. ` +
  'Respondes solo JSON válido, en español, sin texto adicional.';

function buildPrompt({ url, copy, note, gathered }) {
  const g = gathered || {};
  const p = g.page || {};
  const v = g.video || {};
  const lines = [
    'Analiza este recurso que se guardó desde redes sociales o la web.',
    'URL: ' + url,
    'Plataforma: ' + (g.platform || 'web'),
    'Copy o descripción pegada por la persona: ' + (copy || '(vacío)'),
    'Nota de la persona: ' + (note || '(vacío)'),
    'Título de la página: ' + (p.title || '(no disponible)'),
    'Descripción de la página: ' + (p.description || '(no disponible)')
  ];
  if (v.description || v.title) lines.push('Texto del video (caption): ' + clip([v.title, v.description].filter(Boolean).join(' — '), 3000));
  if (v.uploader) lines.push('Publicado por: ' + v.uploader);
  if (g.transcript) lines.push('Transcripción de lo que se dice en el video: ' + clip(g.transcript, 6000));
  if (g.readme) lines.push('README del repositorio: ' + clip(g.readme, 5000));
  if ((g.platform === 'web' || g.platform === 'github') && p.text) lines.push('Texto de la página (puede traer ruido): ' + clip(p.text, 2500));
  lines.push('',
    'Tarea: identifica la herramienta, plataforma, repositorio, prompt o recurso que el video o post recomienda (no a la persona que lo publicó). ' +
    'Si presenta varias herramientas distintas (por ejemplo "5 IAs para..."), devuelve una entrada por cada una. ' +
    'Si la información no alcanza, infiere desde la URL (por ejemplo github.com/dueño/repo) y tu conocimiento; si aun así no se puede saber, ' +
    'devuelve una sola entrada con toolName "Recurso sin identificar", explica en summary qué falta (sugiere pegar el copy del video) y confidence "baja". ' +
    'No inventes enlaces: officialUrl solo si lo conoces con certeza (https), si no "". ' +
    `Los usos sugeridos deben servirle a ${config.context}.`,
    '',
    'Formato: {"items":[{"toolName":"nombre corto","summary":"qué es, 1-2 frases","solves":"qué problema concreto resuelve, 1 frase",' +
    `"area":"una de: ${AREAS.join(' | ')}","tags":["3 a 6 palabras clave en minúscula"],"useCases":["2 o 3 usos concretos"],` +
    `"pricing":"una de: ${PRICES.join(' | ')}","officialUrl":"https://... o vacío","confidence":"alta | media | baja"}]}`);
  return lines.join('\n');
}

function normalizeTool(o) {
  o = o || {};
  return {
    toolName: clip(o.toolName || 'Sin nombre', 80).trim() || 'Sin nombre',
    summary: clip(o.summary, 600),
    solves: clip(o.solves, 400),
    area: AREAS.includes(o.area) ? o.area : 'Otro',
    tags: (Array.isArray(o.tags) ? o.tags : []).map(x => clip(x, 30).toLowerCase().trim()).filter(Boolean).slice(0, 6),
    useCases: (Array.isArray(o.useCases) ? o.useCases : []).map(x => clip(x, 220)).filter(Boolean).slice(0, 3),
    pricing: PRICES.includes(o.pricing) ? o.pricing : 'Desconocido',
    officialUrl: /^https:\/\/[^\s]+$/.test(String(o.officialUrl || '')) ? clip(o.officialUrl, 300) : '',
    confidence: ['alta', 'media', 'baja'].includes(o.confidence) ? o.confidence : 'media'
  };
}

async function analyzeLink(input) {
  const out = await chatJson(SYSTEM(), buildPrompt(input));
  const list = Array.isArray(out.items) ? out.items : [out];
  const tools = list.slice(0, 8).map(normalizeTool);
  if (!tools.length) throw new Error('La IA no identificó ninguna herramienta');
  return tools;
}

// Si la IA falla, al menos queda algo útil con el título y la descripción de la página
function fallbackTool(gathered) {
  const p = (gathered && gathered.page) || {};
  const v = (gathered && gathered.video) || {};
  return normalizeTool({
    toolName: p.title || v.title || 'Recurso sin identificar',
    summary: p.description || v.description || 'No se pudo analizar automáticamente. Edítalo o reanalízalo con el copy del video.',
    area: 'Otro', confidence: 'baja'
  });
}

async function searchCatalog(query, items) {
  const cat = items.filter(i => i.state === 'ready' && i.status !== 'descartada')
    .map(r => [r.id, r.toolName, r.area, r.summary, 'resuelve: ' + r.solves, r.tags.join(', '), r.note ? 'nota: ' + r.note : '', 'estado: ' + r.status].join(' | '))
    .join('\n').slice(0, 90000);
  const user = `El usuario necesita: "${clip(query, 500)}"\n\nCatálogo guardado (id | nombre | área | qué es | qué resuelve | etiquetas | nota | estado):\n${cat || '(vacío)'}\n\n` +
    'Elige SOLO del catálogo las herramientas que sirvan para esa necesidad, de la más a la menos útil (máximo 6). ' +
    'Si varias se complementan, menciónalo en answer como un combo. Para cada una di por qué sirve y cómo usarla en 1 frase práctica. ' +
    'Si ninguna sirve bien, devuelve matches vacío y en gap describe qué tipo de herramienta falta (sin decir que está guardada).\n' +
    'Responde SOLO JSON: {"answer":"1 o 2 frases directas","matches":[{"id":"...","why":"...","how":"..."}],"gap":"opcional"}';
  const o = await chatJson('Eres el asistente de un catálogo personal de herramientas tecnológicas. Respondes solo JSON válido en español.', user);
  const ids = new Set(items.map(i => i.id));
  return {
    answer: clip(o.answer, 400),
    matches: (Array.isArray(o.matches) ? o.matches : []).filter(m => m && ids.has(String(m.id))).slice(0, 6)
      .map(m => ({ id: String(m.id), why: clip(m.why, 300), how: clip(m.how, 300) })),
    gap: clip(o.gap, 300)
  };
}

module.exports = { analyzeLink, fallbackTool, searchCatalog, buildPrompt, normalizeTool };
