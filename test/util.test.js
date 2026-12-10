'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { extractUrls, normalizeUrl, toolKey, platformOf } = require('../src/util');
const { isPrivateIp } = require('../src/extract');
const { parseJson } = require('../src/ai');
const { parseEvolution } = require('../src/channels/whatsapp');
const Store = require('../src/store');

test('extrae links de un chat de WhatsApp', () => {
  const chat = '9/12/26, 23:40 - Mike: mira esto https://www.instagram.com/reel/DgafaESxXTn/?igsh=abc.\n' +
    '9/12/26, 23:41 - Mike: (https://github.com/n8n-io/n8n) y https://github.com/n8n-io/n8n';
  assert.deepStrictEqual(extractUrls(chat), ['https://www.instagram.com/reel/DgafaESxXTn/?igsh=abc', 'https://github.com/n8n-io/n8n']);
});

test('normaliza links quitando parámetros de rastreo', () => {
  assert.strictEqual(normalizeUrl('https://www.instagram.com/reel/X/?igsh=1&utm_source=ig'), 'https://www.instagram.com/reel/X/');
  assert.strictEqual(normalizeUrl('https://youtube.com/watch?v=abc&si=zz'), 'https://youtube.com/watch?v=abc');
});

test('detecta la misma herramienta escrita distinto', () => {
  assert.strictEqual(toolKey('n8n'), toolKey('N8N'));
  assert.strictEqual(toolKey('Claude Code'), toolKey('claude-code'));
  assert.notStrictEqual(toolKey('Make'), toolKey('Zapier'));
});

test('detecta la plataforma', () => {
  assert.strictEqual(platformOf('https://vm.tiktok.com/abc'), 'tiktok');
  assert.strictEqual(platformOf('https://www.facebook.com/share/r/1MeABhGzuA/'), 'facebook');
  assert.strictEqual(platformOf('https://x.com/a/status/1'), 'x');
  assert.strictEqual(platformOf('https://example.com'), 'web');
});

test('bloquea IPs internas', () => {
  for (const ip of ['127.0.0.1', '10.0.0.5', '192.168.1.1', '172.20.0.1', '169.254.169.254', '::1', 'fd00::1', '::ffff:10.0.0.1']) assert.ok(isPrivateIp(ip), ip);
  for (const ip of ['8.8.8.8', '1.1.1.1', '2606:4700::1111']) assert.ok(!isPrivateIp(ip), ip);
});

test('lee JSON aunque venga envuelto', () => {
  assert.deepStrictEqual(parseJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepStrictEqual(parseJson('Claro: {"a":2} listo'), { a: 2 });
});

test('entiende el webhook de Evolution API', () => {
  const p = parseEvolution({ event: 'messages.upsert', data: { key: { remoteJid: '50688887777@s.whatsapp.net', fromMe: false }, message: { extendedTextMessage: { text: 'https://github.com/a/b' } } } });
  assert.deepStrictEqual(p, { number: '50688887777', text: 'https://github.com/a/b', fromMe: false, event: 'messages.upsert' });
  assert.strictEqual(parseEvolution({ data: { key: { remoteJid: '123@g.us' }, message: { conversation: 'x' } } }), null);
});

test('migra fichas de la versión anterior', () => {
  const it = Store.migrate({ id: 'a', url: 'https://github.com/a/b', toolName: 'B', tags: 'x, y', useCases: 'u1 | u2', area: 'Inventada' });
  assert.deepStrictEqual(it.tags, ['x', 'y']);
  assert.deepStrictEqual(it.useCases, ['u1', 'u2']);
  assert.strictEqual(it.area, 'Otro');
  assert.strictEqual(it.status, 'por_probar');
  assert.strictEqual(it.state, 'ready');
  assert.strictEqual(it.sources.length, 1);
});
