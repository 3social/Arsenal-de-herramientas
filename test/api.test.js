'use strict';
// Prueba la API completa con IA simulada y un sitio web local.
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arsenal-test-'));
Object.assign(process.env, { AI_MOCK: 'true', ARSENAL_KEY: 'clave-de-prueba', DATA_DIR: dir, ALLOW_PRIVATE_URLS: 'true', YTDLP: 'false', TRANSCRIBE: 'false' });
const { createApp } = require('../src/server');

let base, site, app;
const post = (body, key = 'clave-de-prueba') => fetch(base + '/api', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, ...body }) })
  .then(async r => ({ status: r.status, body: await r.json() }));
const waitIdle = async () => { for (let i = 0; i < 100; i++) { if (!app.arsenal.pending()) return; await new Promise(r => setTimeout(r, 50)); } throw new Error('la cola no terminó'); };

test.before(async () => {
  site = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(`<html><head><title>Página ${req.url}</title><meta property="og:description" content="Descripción de ${req.url}"></head><body>Hola</body></html>`);
  });
  await new Promise(r => site.listen(0, r));
  app = createApp();
  await new Promise(r => app.server.listen(0, r));
  base = 'http://127.0.0.1:' + app.server.address().port;
});
test.after(() => { app.server.close(); site.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const siteUrl = p => 'http://127.0.0.1:' + site.address().port + p;

test('rechaza una clave incorrecta', async () => {
  const r = await post({ action: 'list' }, 'mala');
  assert.strictEqual(r.status, 401);
});

test('sirve la página, el manifiesto y la salud', async () => {
  assert.match(await fetch(base + '/').then(r => r.text()), /Arsenal/);
  assert.strictEqual((await fetch(base + '/manifest.webmanifest').then(r => r.json())).share_target.action, '/');
  assert.strictEqual((await fetch(base + '/icon-192.png')).headers.get('content-type'), 'image/png');
  assert.strictEqual((await fetch(base + '/health').then(r => r.json())).ok, true);
});

test('guarda un link, lo analiza y detecta el repetido', async () => {
  const r = await post({ action: 'add', url: 'mira ' + siteUrl('/herramienta-uno') + '?utm_source=x' });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.duplicate, false);
  await waitIdle();
  const list = (await post({ action: 'list' })).body.items;
  assert.strictEqual(list.length, 1);
  assert.strictEqual(list[0].toolName, 'herramienta-uno');
  assert.strictEqual(list[0].state, 'ready');
  const again = await post({ action: 'add', url: siteUrl('/herramienta-uno') });
  assert.strictEqual(again.body.duplicate, true);
});

test('une la misma herramienta vista en dos videos', async () => {
  await post({ action: 'add', url: siteUrl('/a'), copy: 'mismo' });
  await waitIdle();
  await post({ action: 'add', url: siteUrl('/b'), copy: 'mismo' });
  await waitIdle();
  const list = (await post({ action: 'list' })).body.items.filter(i => i.toolName === 'Herramienta Repetida');
  assert.strictEqual(list.length, 1);
  assert.strictEqual(list[0].sources.length, 2);
});

test('separa un video que muestra varias herramientas', async () => {
  await post({ action: 'add', url: siteUrl('/lista'), copy: 'lista de varias' });
  await waitIdle();
  const names = (await post({ action: 'list' })).body.items.map(i => i.toolName);
  assert.ok(names.includes('Herramienta Alfa') && names.includes('Herramienta Beta'));
});

test('importa en bloque desde un chat', async () => {
  const r = await post({ action: 'bulk', text: `- ${siteUrl('/c1')}\n- ${siteUrl('/c2')}\n- ${siteUrl('/c1')}` });
  assert.strictEqual(r.body.found, 2);
  assert.strictEqual(r.body.added, 2);
  await waitIdle();
});

test('edita, cambia estado, busca y borra', async () => {
  const list = (await post({ action: 'list' })).body.items;
  const id = list[0].id;
  const u = await post({ action: 'update', id, fields: { status: 'en_uso', note: 'para el cliente X', tags: 'a, b', fav: true, area: 'Área falsa' } });
  assert.strictEqual(u.body.item.status, 'en_uso');
  assert.deepStrictEqual(u.body.item.tags, ['a', 'b']);
  assert.strictEqual(u.body.item.area, list[0].area);
  const s = await post({ action: 'search', query: 'algo para automatizar' });
  assert.ok(Array.isArray(s.body.matches));
  const d = await post({ action: 'delete', id });
  assert.strictEqual(d.body.ok, true);
});

test('rechaza links que no son http', async () => {
  const r = await post({ action: 'add', url: 'ftp://servidor/archivo' });
  assert.strictEqual(r.status, 400);
});

test('guarda en disco y respaldo', async () => {
  await app.store.save();
  assert.ok(fs.existsSync(path.join(dir, 'items.json')));
  assert.ok(fs.readdirSync(dir).some(f => f.startsWith('backup-')));
});
