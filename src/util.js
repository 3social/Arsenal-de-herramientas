'use strict';
const crypto = require('crypto');

const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();

// Clave para detectar la misma herramienta guardada desde varios videos
const toolKey = name => String(name || '')
  .toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/\b(the|el|la|app|ai|ia|io)\b/g, ' ')
  .replace(/[^a-z0-9]+/g, '');

const platformOf = url => {
  const u = String(url || '').toLowerCase();
  if (/instagram\.com/.test(u)) return 'instagram';
  if (/facebook\.com|fb\.watch/.test(u)) return 'facebook';
  if (/tiktok\.com/.test(u)) return 'tiktok';
  if (/youtube\.com|youtu\.be/.test(u)) return 'youtube';
  if (/github\.com/.test(u)) return 'github';
  if (/\/\/(www\.)?(x|twitter)\.com/.test(u)) return 'x';
  if (/linkedin\.com/.test(u)) return 'linkedin';
  if (/threads\.(net|com)/.test(u)) return 'threads';
  return 'web';
};

// Saca todos los links de un texto (mensaje, chat exportado de WhatsApp, etc.)
const extractUrls = text => {
  const found = String(text || '').match(/https?:\/\/[^\s<>"'`]+/gi) || [];
  const clean = found.map(u => u.replace(/[)\]}>.,;:!?¡¿"']+$/, ''));
  return [...new Set(clean)].filter(u => { try { new URL(u); return true; } catch (e) { return false; } });
};

// Quita parámetros de rastreo para no duplicar el mismo link
const normalizeUrl = url => {
  try {
    const u = new URL(url);
    const drop = ['igsh', 'igshid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'mibextid', 'si', 'is_from_webapp', 'sender_device', 'dmpr', 'ref', 'rdid', 'share_url', 'share_app_id', 'feature'];
    for (const k of drop) u.searchParams.delete(k);
    u.hash = '';
    let s = u.toString();
    if (s.endsWith('?')) s = s.slice(0, -1);
    return s;
  } catch (e) { return String(url || ''); }
};

const decodeEntities = t => String(t || '')
  .replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y);
};

module.exports = { clip, uid, now, toolKey, platformOf, extractUrls, normalizeUrl, decodeEntities, safeEqual };
