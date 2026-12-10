'use strict';
// Lógica central: guardar links, procesarlos en una cola y unir duplicados.
const config = require('./config');
const { gather } = require('./extract');
const { analyzeLink, fallbackTool } = require('./analyze');
const { uid, now, toolKey, platformOf, normalizeUrl, clip } = require('./util');
const { assertPublicUrl } = require('./extract');

class Arsenal {
  constructor(store) {
    this.store = store;
    this.queue = [];
    this.running = 0;
    this.waiters = new Map(); // id -> [callback]
    for (const it of store.all()) if (it.state === 'queued') this.queue.push(it.id);
    setImmediate(() => this.pump());
  }

  // Guarda un link nuevo. Devuelve la ficha (en cola) o la existente si ya estaba.
  async capture({ url, copy = '', note = '', force = false, origin = 'web' }) {
    const clean = normalizeUrl(String(url || '').trim());
    await assertPublicUrl(clean);
    const existing = this.store.findByUrl(clean);
    if (existing && !force) return { item: existing, duplicate: true };
    const item = this.store.insert({
      id: uid(), url: clean, platform: platformOf(clean), sources: [{ url: clean, platform: platformOf(clean), addedAt: now(), origin }],
      toolName: '', summary: '', copyText: clip(copy, 3000), note: clip(note, 1000), state: 'queued', createdAt: now()
    });
    await this.store.save();
    this.enqueue(item.id);
    return { item, duplicate: false };
  }

  reanalyze(id, copy) {
    const it = this.store.get(id);
    if (!it) return null;
    if (typeof copy === 'string') it.copyText = clip(copy, 3000);
    it.state = 'queued'; it.error = ''; it.updatedAt = now();
    this.store.save();
    this.enqueue(id);
    return it;
  }

  // Avisa cuando una ficha termina de procesarse (lo usan los bots)
  onDone(id, cb) { if (!this.waiters.has(id)) this.waiters.set(id, []); this.waiters.get(id).push(cb); }

  enqueue(id) { if (!this.queue.includes(id)) this.queue.push(id); this.pump(); }

  pump() {
    while (this.running < config.concurrency && this.queue.length) {
      const id = this.queue.shift();
      this.running++;
      this.process(id).catch(e => console.error('[cola]', e)).finally(() => { this.running--; this.pump(); });
    }
  }

  pending() { return this.queue.length + this.running; }

  async process(id) {
    const item = this.store.get(id);
    if (!item) return;
    item.state = 'processing'; item.updatedAt = now();
    let tools, error = '';
    let gathered = null;
    try {
      gathered = await gather(item.url);
      tools = await analyzeLink({ url: item.url, copy: item.copyText, note: item.note, gathered });
    } catch (e) {
      error = e.message || 'Error al analizar';
      tools = [fallbackTool(gathered)];
      console.error('[analizar]', item.url, error);
    }
    const results = [];
    const [first, ...rest] = tools;
    const target = this.mergeOrFill(item, first, error);
    results.push(target);
    for (const t of rest) {
      const twin = this.findTwin(t.toolName, null);
      if (twin) { this.addSource(twin, item); results.push(twin); continue; }
      const extra = this.store.insert({ ...t, id: uid(), url: item.url, platform: item.platform, sources: item.sources.slice(), copyText: item.copyText, state: 'ready', createdAt: now() });
      results.push(extra);
    }
    await this.store.save();
    const cbs = this.waiters.get(id) || [];
    this.waiters.delete(id);
    for (const cb of cbs) { try { cb(results, error); } catch (e) { console.error(e); } }
  }

  findTwin(name, exceptId) {
    const k = toolKey(name);
    if (!k || k === toolKey('Recurso sin identificar') || k === toolKey('Sin nombre')) return null;
    return this.store.all().find(x => x.id !== exceptId && x.state === 'ready' && toolKey(x.toolName) === k);
  }

  addSource(target, from) {
    for (const s of from.sources) if (!target.sources.some(x => normalizeUrl(x.url) === normalizeUrl(s.url))) target.sources.push(s);
    if (from.copyText && !target.copyText.includes(from.copyText)) target.copyText = clip((target.copyText + '\n' + from.copyText).trim(), 3000);
    if (from.note && !target.note.includes(from.note)) target.note = clip((target.note + '\n' + from.note).trim(), 1000);
    target.updatedAt = now();
  }

  // Si la herramienta ya existe (vista en otro video), se une a esa ficha
  mergeOrFill(item, tool, error) {
    const twin = !error && this.findTwin(tool.toolName, item.id);
    if (twin) {
      this.addSource(twin, item);
      for (const k of ['summary', 'solves', 'officialUrl']) if (!twin[k] && tool[k]) twin[k] = tool[k];
      twin.tags = [...new Set([...twin.tags, ...tool.tags])].slice(0, 8);
      this.store.remove(item.id);
      return twin;
    }
    Object.assign(item, tool, { state: error ? 'error' : 'ready', error, updatedAt: now() });
    return item;
  }
}

module.exports = Arsenal;
