'use strict';
// Almacenamiento en un archivo JSON con escritura atómica y respaldos diarios.
// Suficiente para miles de herramientas en una instancia personal o de equipo.
const fs = require('fs');
const path = require('path');
const { AREAS, PRICES, STATUSES, STATES } = require('./constants');
const { uid, now, platformOf, normalizeUrl } = require('./util');

class Store {
  constructor(dir, backupsToKeep = 14) {
    this.dir = dir;
    this.file = path.join(dir, 'items.json');
    this.backupsToKeep = backupsToKeep;
    fs.mkdirSync(dir, { recursive: true });
    let raw = [];
    try { raw = JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch (e) {
      if (e.code !== 'ENOENT') {
        // Archivo dañado: se aparta para no perderlo y se empieza de cero
        const bad = this.file + '.corrupt-' + Date.now();
        try { fs.renameSync(this.file, bad); } catch (_) { /* nada */ }
        console.error('[store] items.json ilegible, movido a', bad);
      }
    }
    this.items = (Array.isArray(raw) ? raw : []).map(Store.migrate);
    this.chain = Promise.resolve();
  }

  // Lleva cualquier registro (incluidas versiones anteriores) al formato actual
  static migrate(it) {
    const o = { ...it };
    o.id = String(o.id || uid());
    o.url = String(o.url || '');
    o.platform = o.platform || platformOf(o.url);
    if (!Array.isArray(o.sources) || !o.sources.length) o.sources = o.url ? [{ url: o.url, platform: o.platform, addedAt: o.createdAt || now() }] : [];
    o.toolName = String(o.toolName || '');
    o.summary = String(o.summary || '');
    o.solves = String(o.solves || '');
    o.area = AREAS.includes(o.area) ? o.area : 'Otro';
    o.tags = Array.isArray(o.tags) ? o.tags.map(String) : String(o.tags || '').split(',').map(s => s.trim()).filter(Boolean);
    o.useCases = Array.isArray(o.useCases) ? o.useCases.map(String) : String(o.useCases || '').split(' | ').filter(Boolean);
    o.pricing = PRICES.includes(o.pricing) ? o.pricing : 'Desconocido';
    o.officialUrl = /^https?:\/\//.test(String(o.officialUrl || '')) ? String(o.officialUrl) : '';
    o.confidence = ['alta', 'media', 'baja'].includes(o.confidence) ? o.confidence : 'media';
    o.copyText = String(o.copyText || '');
    o.note = String(o.note || '');
    o.fav = !!o.fav;
    o.status = STATUSES.includes(o.status) ? o.status : 'por_probar';
    o.state = STATES.includes(o.state) ? o.state : 'ready';
    if (o.state === 'processing') o.state = 'queued'; // se cortó a medias: volver a la cola
    o.error = String(o.error || '');
    o.createdAt = o.createdAt || now();
    o.updatedAt = o.updatedAt || o.createdAt;
    return o;
  }

  all() { return this.items; }
  get(id) { return this.items.find(x => x.id === id); }
  findByUrl(url) { const n = normalizeUrl(url); return this.items.find(x => x.sources.some(s => normalizeUrl(s.url) === n)); }

  insert(item, atStart = true) { const it = Store.migrate(item); atStart ? this.items.unshift(it) : this.items.push(it); return it; }
  remove(id) { const n = this.items.length; this.items = this.items.filter(x => x.id !== id); return n !== this.items.length; }

  // Guarda en disco: escribe a un temporal y lo renombra, así nunca queda a medias
  save() {
    const snapshot = JSON.stringify(this.items);
    this.chain = this.chain.then(async () => {
      const tmp = this.file + '.tmp';
      await fs.promises.writeFile(tmp, snapshot);
      await fs.promises.rename(tmp, this.file);
      await this.backup(snapshot);
    }).catch(e => console.error('[store] error al guardar', e));
    return this.chain;
  }

  async backup(snapshot) {
    const day = new Date().toISOString().slice(0, 10);
    const file = path.join(this.dir, 'backup-' + day + '.json');
    if (fs.existsSync(file)) return;
    await fs.promises.writeFile(file, snapshot);
    const old = fs.readdirSync(this.dir).filter(f => /^backup-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
    for (const f of old.slice(0, Math.max(0, old.length - this.backupsToKeep))) fs.unlinkSync(path.join(this.dir, f));
  }
}

module.exports = Store;
