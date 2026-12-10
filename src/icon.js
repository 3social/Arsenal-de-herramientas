'use strict';
const zlib = require('zlib');

// Ícono generado en memoria: líneas de metro de colores sobre negro
function makeIcon(n) {
  const px = Buffer.alloc(n * n * 3);
  const put = (x, y, c) => { if (x < 0 || y < 0 || x >= n || y >= n) return; const i = (y * n + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; };
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) put(x, y, [17, 17, 17]);
  const cols = ['#0a5cff', '#e6261f', '#00a05a', '#ffb400'].map(hex), w = n * 0.09, r = w / 2;
  cols.forEach((c, i) => {
    const cy = n * 0.28 + i * n * 0.13 + r, x0 = n * 0.2 + r, x1 = n * 0.8 - r, sx = (i % 2 ? n * 0.62 : n * 0.26);
    for (let y = Math.floor(cy - w * 1.2); y <= cy + w * 1.2; y++) for (let x = Math.floor(n * 0.15); x <= n * 0.85; x++) {
      const dx = Math.max(x0 - x, 0, x - x1), dy = y - cy;
      if (dx * dx + dy * dy <= r * r) put(x, y, c);
      const ds = Math.hypot(x - sx, y - cy);
      if (ds <= w * 0.95) put(x, y, ds <= w * 0.6 ? [255, 255, 255] : c);
    }
  });
  const raw = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) { raw[y * (n * 3 + 1)] = 0; px.copy(raw, y * (n * 3 + 1) + 1, y * n * 3, (y + 1) * n * 3); }
  const crcT = Array.from({ length: 256 }, (_, k) => { let c = k; for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xffffffff; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(n, 0); ih.writeUInt32BE(n, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

module.exports = { makeIcon };
