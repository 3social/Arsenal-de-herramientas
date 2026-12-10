'use strict';
// Arsenal de herramientas — servidor HTTP sin dependencias externas (Node 20+).
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');
const Store = require('./store');
const Arsenal = require('./arsenal');
const { searchCatalog } = require('./analyze');
const { STATUSES, AREAS, PRICES } = require('./constants');
const { clip, extractUrls, safeEqual, now, uid } = require('./util');
const { makeIcon } = require('./icon');
const whatsapp = require('./channels/whatsapp');
const { startTelegram } = require('./channels/telegram');

function createApp() {
  if (!config.key) {
    config.key = crypto.randomBytes(9).toString('base64url');
    console.warn('[arsenal] ARSENAL_KEY no está definida. Clave temporal para esta ejecución: ' + config.key);
  }
  const store = new Store(config.dataDir, config.backupsToKeep);
  const arsenal = new Arsenal(store);
  const icons = { 192: makeIcon(192), 512: makeIcon(512) };
  const indexHtml = () => fs.readFileSync(path.join(config.publicDir, 'index.html'), 'utf8').replace(/__APP_NAME__/g, config.appName.replace(/[<>&"]/g, ''));
  const manifest = JSON.stringify({
    name: config.appName, short_name: 'Arsenal', start_url: '/', display: 'standalone', background_color: '#111111', theme_color: '#111111', lang: 'es',
    icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
    share_target: { action: '/', method: 'GET', params: { title: 'title', text: 'text', url: 'url' } }
  });
  const features = () => ({
    ai: config.ai.mock ? 'simulada' : config.ai.model,
    ytdlp: config.ytdlp.enabled, transcribe: config.transcribe.enabled,
    telegram: !!config.telegram.token, whatsapp: whatsapp.enabled()
  });

  // ---------- acciones de la API ----------
  const EDITABLE = ['toolName', 'area', 'summary', 'solves', 'tags', 'useCases', 'pricing', 'officialUrl', 'note', 'fav', 'status'];
  async function action(b) {
    switch (b.action) {
      case 'list':
        return { items: store.all(), pending: arsenal.pending(), features: features(), version: config.version, appName: config.appName };
      case 'add': {
        const urls = extractUrls(b.url);
        if (!urls.length) return { status: 400, error: 'No encontré un link válido' };
        const r = await arsenal.capture({ url: urls[0], copy: b.copy, note: b.note, force: !!b.force, origin: 'web' });
        return { item: r.item, duplicate: r.duplicate };
      }
      case 'bulk': {
        const urls = extractUrls(b.text).slice(0, 300);
        let added = 0, dup = 0; const errors = [];
        for (const url of urls) {
          try { const r = await arsenal.capture({ url, origin: 'import' }); r.duplicate ? dup++ : added++; }
          catch (e) { errors.push(url + ': ' + e.message); }
        }
        return { found: urls.length, added, duplicates: dup, errors: errors.slice(0, 20) };
      }
      case 'reanalyze': {
        const it = arsenal.reanalyze(String(b.id), typeof b.copy === 'string' ? b.copy : undefined);
        return it ? { item: it } : { status: 404, error: 'No existe' };
      }
      case 'update': {
        const it = store.get(String(b.id));
        if (!it) return { status: 404, error: 'No existe' };
        const f = b.fields || {};
        for (const k of EDITABLE) {
          if (!(k in f)) continue;
          if (k === 'fav') it.fav = !!f.fav;
          else if (k === 'tags' || k === 'useCases') it[k] = (Array.isArray(f[k]) ? f[k] : String(f[k] || '').split(k === 'tags' ? ',' : '|')).map(x => clip(x, 220).trim()).filter(Boolean).slice(0, 8);
          else if (k === 'area') it.area = AREAS.includes(f.area) ? f.area : it.area;
          else if (k === 'pricing') it.pricing = PRICES.includes(f.pricing) ? f.pricing : it.pricing;
          else if (k === 'status') it.status = STATUSES.includes(f.status) ? f.status : it.status;
          else if (k === 'officialUrl') it.officialUrl = /^https?:\/\//.test(String(f.officialUrl || '')) ? clip(f.officialUrl, 300) : '';
          else it[k] = clip(f[k], 3000);
        }
        it.updatedAt = now();
        await store.save();
        return { item: it };
      }
      case 'delete': {
        const ok = store.remove(String(b.id));
        await store.save();
        return { ok };
      }
      case 'search':
        if (!String(b.query || '').trim()) return { status: 400, error: 'Escribe qué necesitas' };
        return await searchCatalog(String(b.query), store.all());
      case 'import': {
        const arr = Array.isArray(b.items) ? b.items : [];
        let n = 0;
        for (const o of arr.slice(0, 20000)) {
          if (!o || typeof o !== 'object' || !(o.url || (o.sources && o.sources.length))) continue;
          const id = String(o.id || uid());
          store.remove(id);
          store.insert({ ...o, id, state: 'ready' }, false);
          n++;
        }
        await store.save();
        return { imported: n };
      }
      default:
        return { status: 400, error: 'Acción desconocida' };
    }
  }

  // ---------- HTTP ----------
  const fails = new Map();
  const send = (res, code, body, type, extra) => {
    res.writeHead(code, {
      'Content-Type': type || 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Frame-Options': 'DENY',
      ...(extra || {})
    });
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };
  const readBody = req => new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 8e6) { reject(new Error('Demasiado grande')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(new Error('JSON inválido')); } });
    req.on('error', reject);
  });
  const clientIp = req => String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";

  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://localhost');
    try {
      if (req.method === 'GET') {
        if (u.pathname === '/health') return send(res, 200, { ok: true, version: config.version, items: store.all().length, pending: arsenal.pending() });
        if (u.pathname === '/manifest.webmanifest') return send(res, 200, manifest, 'application/manifest+json');
        if (u.pathname === '/icon-192.png') return send(res, 200, icons[192], 'image/png', { 'Cache-Control': 'public, max-age=86400' });
        if (u.pathname === '/icon-512.png') return send(res, 200, icons[512], 'image/png', { 'Cache-Control': 'public, max-age=86400' });
        if (u.pathname === '/' || u.pathname === '/index.html') return send(res, 200, indexHtml(), 'text/html; charset=utf-8', { 'Content-Security-Policy': CSP });
        return send(res, 404, { error: 'No encontrado' });
      }
      if (req.method === 'POST' && u.pathname === '/hook/whatsapp') {
        const body = await readBody(req);
        const r = await whatsapp.handleWebhook(arsenal, req, body, u.searchParams);
        return send(res, r.status, r.body);
      }
      if (req.method === 'POST' && u.pathname === '/api') {
        const ip = clientIp(req);
        const f = fails.get(ip) || { n: 0, at: 0 };
        if (f.n >= 10 && Date.now() - f.at < 15 * 60e3) return send(res, 429, { error: 'Demasiados intentos fallidos. Espera 15 minutos.' });
        const b = await readBody(req);
        const bearer = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
        if (!safeEqual(b.key || bearer, config.key)) { fails.set(ip, { n: f.n + 1, at: Date.now() }); return send(res, 401, { error: 'Clave incorrecta' }); }
        fails.delete(ip);
        const out = await action(b);
        const code = out.status || 200;
        delete out.status;
        return send(res, code, out);
      }
      return send(res, 404, { error: 'No encontrado' });
    } catch (e) {
      console.error('[http]', e);
      return send(res, 400, { error: e.message || 'Error' });
    }
  });

  return { server, store, arsenal };
}

if (require.main === module) {
  const { server, arsenal, store } = createApp();
  server.listen(config.port, () => {
    console.log(`[arsenal] ${config.appName} v${config.version} en http://localhost:${config.port} · ${store.all().length} herramientas · IA: ${config.ai.mock ? 'simulada' : config.ai.model}`);
  });
  startTelegram(arsenal);
  const stop = () => { store.save().finally(() => process.exit(0)); };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

module.exports = { createApp };
