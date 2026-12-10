'use strict';
// IA simulada para pruebas y demos sin clave (AI_MOCK=true). Respuestas deterministas.

module.exports = function mockAi(system, user) {
  if (/El usuario necesita/.test(user)) {
    const ids = [...user.matchAll(/^([0-9a-f-]{36}) \|/gm)].map(m => m[1]);
    return { answer: 'Respuesta simulada.', matches: ids.slice(0, 2).map(id => ({ id, why: 'Coincide con la búsqueda.', how: 'Pruébala en un proyecto pequeño.' })), gap: ids.length ? '' : 'No hay herramientas guardadas todavía.' };
  }
  const url = (user.match(/^URL: (.+)$/m) || [])[1] || '';
  const copy = (user.match(/^Copy o descripción pegada por la persona: (.+)$/m) || [])[1] || '';
  if (/varias|lista/i.test(copy)) {
    return { items: [
      { toolName: 'Herramienta Alfa', summary: 'Primera de la lista.', solves: 'Resuelve A.', area: 'IA y agentes', tags: ['uno'], useCases: ['Uso A'], pricing: 'Gratis', officialUrl: 'https://uno.example.com', confidence: 'alta' },
      { toolName: 'Herramienta Beta', summary: 'Segunda de la lista.', solves: 'Resuelve B.', area: 'Automatización', tags: ['dos'], useCases: ['Uso B'], pricing: 'Pago', officialUrl: '', confidence: 'media' }
    ] };
  }
  let name = 'Recurso sin identificar';
  try { const p = new URL(url).pathname.split('/').filter(Boolean); name = p[p.length - 1] || new URL(url).hostname; } catch (e) { /* nada */ }
  if (/^(mismo|same)$/i.test(copy)) name = 'Herramienta Repetida';
  return { items: [{ toolName: name, summary: 'Resumen simulado de ' + name + '.', solves: 'Problema simulado.', area: 'Desarrollo y código', tags: ['prueba', 'simulado'], useCases: ['Probarla en un demo'], pricing: 'Open source', officialUrl: '', confidence: 'media' }] };
};
