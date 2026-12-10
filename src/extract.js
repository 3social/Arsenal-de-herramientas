'use strict';
// Lee lo que se pueda de un link: metadatos de la página, README de GitHub,
// caption del video con yt-dlp y, si está activado, la transcripción del audio.
const dns = require('dns').promises;
const net = require('net');
const os = require('os');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const config = require('./config');
const { decodeEntities, platformOf, clip } = require('./util');

const UA = 'Mozilla/5.0 (compatible; ArsenalPreview/1.0; +https://github.com/3social/arsenal-de-herramientas)';

// ---------- Protección SSRF: no leer direcciones internas del servidor ----------
function isPrivateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
  }
  const v = ip.toLowerCase();
  if (v.startsWith('::ffff:')) return isPrivateIp(v.slice(7));
  return v === '::' || v === '::1' || v.startsWith('fc') || v.startsWith('fd') || /^fe[89ab]/.test(v);
}

async function assertPublicUrl(raw) {
  let u;
  try { u = new URL(raw); } catch (e) { throw new Error('Link inválido'); }
  if (!/^https?:$/.test(u.protocol)) throw new Error('Solo se aceptan links http o https');
  if (config.allowPrivateUrls) return u;
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (/^localhost$/i.test(host) || host.endsWith('.local') || host.endsWith('.internal')) throw new Error('Ese link apunta a una dirección interna');
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true });
  if (!addrs.length || addrs.some(a => isPrivateIp(a.address))) throw new Error('Ese link apunta a una dirección interna');
  return u;
}

// fetch que revisa cada redirección y corta respuestas enormes
async function safeFetch(url, { timeoutMs = 15000, maxBytes = 800000, headers = {} } = {}) {
  let current = url;
  for (let hop = 0; hop < 6; hop++) {
    await assertPublicUrl(current);
    const r = await fetch(current, { redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers: { 'User-Agent': UA, 'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8', ...headers } });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { current = new URL(r.headers.get('location'), current).toString(); continue; }
    const reader = r.body && r.body.getReader ? r.body.getReader() : null;
    let received = 0; const chunks = [];
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.length; chunks.push(value);
        if (received > maxBytes) { try { await reader.cancel(); } catch (e) { /* nada */ } break; }
      }
    }
    return { status: r.status, url: current, text: Buffer.concat(chunks.map(c => Buffer.from(c))).toString('utf8') };
  }
  throw new Error('Demasiadas redirecciones');
}

// ---------- Página web ----------
function parseHtml(html) {
  const meta = p => {
    const re1 = new RegExp('<meta[^>]+(?:property|name)=["\']' + p + '["\'][^>]*content=["\']([^"\']*)["\']', 'i');
    const re2 = new RegExp('<meta[^>]+content=["\']([^"\']*)["\'][^>]*(?:property|name)=["\']' + p + '["\']', 'i');
    const m = html.match(re1) || html.match(re2);
    return m ? decodeEntities(m[1]).trim() : '';
  };
  const t = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  return {
    title: meta('og:title') || meta('twitter:title') || (t ? decodeEntities(t[1]).trim() : ''),
    description: meta('og:description') || meta('twitter:description') || meta('description'),
    siteName: meta('og:site_name'),
    text: decodeEntities(text).trim().slice(0, 3000)
  };
}

async function readPage(url) {
  try {
    const r = await safeFetch(url);
    return { ...parseHtml(r.text), finalUrl: r.url, ok: r.status < 400 };
  } catch (e) {
    return { title: '', description: '', siteName: '', text: '', finalUrl: url, ok: false, error: e.message };
  }
}

// ---------- GitHub: el README dice mucho más que la página ----------
async function readGithubReadme(url) {
  const m = String(url).match(/github\.com\/([\w.-]+)\/([\w.-]+)/i);
  if (!m) return '';
  const repo = m[2].replace(/\.git$/, '');
  for (const file of ['README.md', 'readme.md', 'README.MD', 'Readme.md']) {
    try {
      const r = await safeFetch(`https://raw.githubusercontent.com/${m[1]}/${repo}/HEAD/${file}`, { maxBytes: 200000 });
      if (r.status === 200 && r.text) return r.text.replace(/<[^>]+>/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\s+/g, ' ').slice(0, 5000);
    } catch (e) { /* intenta el siguiente */ }
  }
  return '';
}

// ---------- yt-dlp ----------
function run(bin, args, timeoutMs) {
  return new Promise(resolve => {
    let out = '', err = '', done = false;
    let p;
    try { p = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return resolve({ code: -1, out: '', err: e.message }); }
    const timer = setTimeout(() => { if (!done) { try { p.kill('SIGKILL'); } catch (e) { /* nada */ } } }, timeoutMs);
    p.stdout.on('data', d => { if (out.length < 5e6) out += d; });
    p.stderr.on('data', d => { if (err.length < 20000) err += d; });
    p.on('error', e => { done = true; clearTimeout(timer); resolve({ code: -1, out, err: e.message }); });
    p.on('close', code => { done = true; clearTimeout(timer); resolve({ code, out, err }); });
  });
}

const baseYtArgs = () => ['--no-playlist', '--no-warnings', '--socket-timeout', '20', ...(config.ytdlp.cookiesFile ? ['--cookies', config.ytdlp.cookiesFile] : [])];

async function videoInfo(url) {
  if (!config.ytdlp.enabled) return null;
  await assertPublicUrl(url);
  const r = await run(config.ytdlp.bin, [...baseYtArgs(), '-J', '--skip-download', url], 45000);
  if (r.code !== 0) return null;
  try {
    const j = JSON.parse(r.out);
    return { title: clip(j.title, 300), description: clip(j.description, 4000), uploader: clip(j.uploader || j.channel, 120), duration: Number(j.duration) || 0, subtitles: '' };
  } catch (e) { return null; }
}

async function transcribe(url, info) {
  const t = config.transcribe;
  if (!t.enabled || !config.ytdlp.enabled) return '';
  if (info && info.duration && info.duration > t.maxSeconds) return '';
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arsenal-'));
  try {
    const r = await run(config.ytdlp.bin, [...baseYtArgs(), '-f', 'ba[ext=m4a]/ba[filesize<24M]/ba/worst', '--max-filesize', '24M', '-o', path.join(dir, 'audio.%(ext)s'), url], 120000);
    const file = fs.readdirSync(dir).map(f => path.join(dir, f)).find(f => fs.statSync(f).size > 0);
    if (r.code !== 0 || !file) return '';
    const form = new FormData();
    form.append('model', t.model);
    form.append('file', new Blob([fs.readFileSync(file)]), path.basename(file));
    const res = await fetch(t.baseUrl + '/audio/transcriptions', { method: 'POST', body: form, signal: AbortSignal.timeout(120000), headers: t.apiKey ? { Authorization: 'Bearer ' + t.apiKey } : {} });
    const j = await res.json().catch(() => ({}));
    return res.ok ? clip(j.text, 8000) : '';
  } catch (e) {
    return '';
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// Junta todo lo que se pudo leer del link
async function gather(url) {
  const platform = platformOf(url);
  const page = await readPage(url);
  const out = { platform, page, readme: '', video: null, transcript: '' };
  if (platform === 'github') out.readme = await readGithubReadme(url);
  if (platform !== 'github' && platform !== 'web') {
    try { out.video = await videoInfo(url); } catch (e) { out.video = null; }
    try { out.transcript = await transcribe(url, out.video); } catch (e) { out.transcript = ''; }
  }
  return out;
}

module.exports = { gather, readPage, parseHtml, safeFetch, assertPublicUrl, isPrivateIp, readGithubReadme, videoInfo, transcribe };
