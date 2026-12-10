'use strict';
// Cliente mínimo para cualquier API compatible con OpenAI (chat/completions).
const config = require('./config');

function parseJson(text) {
  const s = String(text || '').trim();
  try { return JSON.parse(s); } catch (e) { /* sigue */ }
  // Algunos modelos envuelven el JSON en ```json ... ``` o agregan texto
  const fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) { try { return JSON.parse(fenced[1]); } catch (e) { /* sigue */ } }
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a >= 0 && b > a) return JSON.parse(s.slice(a, b + 1));
  throw new Error('La IA no devolvió JSON válido');
}

async function chatJson(system, user, { timeoutMs = 90000 } = {}) {
  if (config.ai.mock) return require('./mock-ai')(system, user);
  if (!config.ai.apiKey && !/localhost|127\.0\.0\.1|ollama/.test(config.ai.baseUrl)) throw new Error('Falta OPENAI_API_KEY');
  const body = { model: config.ai.model, temperature: 0.2, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] };
  if (config.ai.jsonMode) body.response_format = { type: 'json_object' };
  const r = await fetch(config.ai.baseUrl + '/chat/completions', {
    method: 'POST',
    signal: AbortSignal.timeout(timeoutMs),
    headers: { 'Content-Type': 'application/json', ...(config.ai.apiKey ? { Authorization: 'Bearer ' + config.ai.apiKey } : {}) },
    body: JSON.stringify(body)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || ('Error de la IA ' + r.status));
  const content = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
  return parseJson(content);
}

module.exports = { chatJson, parseJson };
