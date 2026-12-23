'use strict';
/* Kumandayla gezinme: yön tuşları odağı en yakın öğeye taşır; uzun listeler yalnızca görünen satırları çizer. */
(function () {
  S.KEY = { 37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'ok', 10009: 'back', 8: 'back', 27: 'back', 415: 'play', 19: 'pause', 10252: 'toggle', 413: 'stop', 412: 'rewind', 417: 'forward', 427: 'chup', 428: 'chdown', 33: 'chup', 34: 'chdown', 10221: 'caption', 403: 'red', 404: 'green', 405: 'yellow', 406: 'blue' };

  /* 1rem kaç piksel: her tuşta ölçmek yerleşimi zorluyor, pencere boyu değişmedikçe aynıdır. */
  S.rem = () => S.rem.px || (S.rem.px = parseFloat(getComputedStyle(document.documentElement).fontSize)); S.rem.turn = 0;
  window.addEventListener('resize', () => { S.rem.px = 0; S.rem.turn++; });

  S.focus = function (e) { if (e) e.focus({ preventScroll: true }); return !!e; };

  S.move = function (root, dir) {
    const cur = document.activeElement;
    if (!cur || !root.contains(cur)) return S.focus(root.querySelector('.f'));
    const a = cur.getBoundingClientRect();
    let best = null, score = Infinity;
    for (const e of root.querySelectorAll('.f')) {
      if (e === cur || e.offsetParent === null) continue;
      const b = e.getBoundingClientRect();
      const horiz = dir === 'left' || dir === 'right';
      const ahead = { left: a.left - b.right, right: b.left - a.right, up: a.top - b.bottom, down: b.top - a.bottom }[dir];
      if (ahead < -4) continue;
      const overlap = horiz ? Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) : Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const off = horiz ? Math.abs((a.top + a.bottom) - (b.top + b.bottom)) / 2 : Math.abs((a.left + a.right) - (b.left + b.right)) / 2;
      const s = ahead + off * (overlap > 0 ? 0.3 : 3);
      if (s < score) { score = s; best = e; }
    }
    return S.focus(best);
  };

  /* opts: items, cols, rowH (rem), draw(item, i) → öğe, pick(item, i), onFocus(item, i) */
  S.VList = class {
    constructor(opts) {
      Object.assign(this, { cols: 1, items: [] }, opts);
      this.at = 0; this.cells = new Map();
      this.track = S.el('div', { class: 'track' });
      this.el = S.el('div', { class: 'vlist' }, this.track);
    }
    px() { return this.rowH * S.rem(); }
    set(items, at) {
      this.items = items; this.at = Math.max(0, Math.min(at || 0, items.length - 1));
      this.cells.forEach(c => c.remove()); this.cells.clear(); this.draw_();
    }
    draw_() {
      const h = this.px(), view = this.el.clientHeight || window.innerHeight;
      const rows = Math.ceil(this.items.length / this.cols), row = Math.floor(this.at / this.cols);
      const fit = view / h;
      const top = Math.max(0, Math.min(row - Math.floor((fit - 1) / 2), rows - Math.floor(fit)));
      this.track.style.transform = 'translateY(' + -top * h + 'px)';
      const from = Math.max(0, top - 2) * this.cols, to = Math.min(this.items.length, (Math.ceil(top + fit) + 2) * this.cols);
      this.cells.forEach((c, i) => { if (i < from || i >= to) { c.remove(); this.cells.delete(i); } });
      for (let i = from; i < to; i++) {
        if (this.cells.has(i)) continue;
        const e = this.draw(this.items[i], i);
        e.run = () => { this.at = i; this.pick(this.items[i], i); };
        const c = S.el('div', { class: 'cell' }, e);
        c.style.cssText = 'top:' + Math.floor(i / this.cols) * h + 'px;height:' + h + 'px;left:' + (i % this.cols) * 100 / this.cols + '%;width:' + 100 / this.cols + '%';
        this.track.appendChild(c); this.cells.set(i, c);
      }
    }
    node(i) { const c = this.cells.get(i); return c && c.firstChild; }
    redraw(i) { const c = this.cells.get(i), had = c && c.contains(document.activeElement); if (c) { c.remove(); this.cells.delete(i); this.draw_(); if (had) S.focus(this.node(i)); } }
    focus(i) {
      if (!this.items.length) return false;
      if (i !== undefined) this.at = Math.max(0, Math.min(i, this.items.length - 1));
      this.draw_(); this.el.scrollTop = 0; S.focus(this.node(this.at));
      if (this.onFocus) this.onFocus(this.items[this.at], this.at);
      return true;
    }
    has() { return this.el.contains(document.activeElement); }
    /* true dönerse tuş listede kullanıldı; false ise ekran karar verir (kenardan çıkış). */
    key(k) {
      const n = this.items.length, c = this.cols, i = this.at;
      if (k === 'down') { if (Math.floor(i / c) >= Math.floor((n - 1) / c)) return true; return this.focus(i + c); }
      if (k === 'up') return i - c < 0 ? false : this.focus(i - c);
      if (k === 'left') return i % c === 0 ? false : this.focus(i - 1);
      if (k === 'right') return i % c === c - 1 || i === n - 1 ? false : this.focus(i + 1);
      if (k === 'chdown') return this.focus(i + c * 8);
      if (k === 'chup') return this.focus(i - c * 8);
      return false;
    }
  };

  S.img = function (src, alt) {
    if (!/^https?:/i.test(src || '')) return null;
    const i = S.el('img', { alt: alt || '', src, decoding: 'async' });
    i.onerror = () => i.remove();
    return i;
  };
  /* Kanal logosu: arşiv, olmazsa sağlayıcınınki, o da açılmazsa harf rozeti. Üç kez açılmayan sunucuya bir daha sorulmaz. */
  const dead = {}, hostOf = u => (/^https?:\/\/([^/]+)/i.exec(u || '') || [])[1];
  S.mark = function (it) {
    const box = S.el('span', { class: 'logo' }), tries = [it.logo, it.logo2].filter(u => hostOf(u) && !(dead[hostOf(u)] > 2));
    const next = () => { box.textContent = ''; const u = tries.shift(); if (!u) { const m = S.mono(it.name), b = S.el('b', { class: 'mono', text: m.t }); b.style.background = 'linear-gradient(155deg, hsl(' + m.h + ', 46%, 44%), hsl(' + (m.h + 28) % 360 + ', 52%, 27%))'; return box.appendChild(b); }
      const i = S.el('img', { alt: '', src: u, decoding: 'async' }); i.onerror = () => { const h = hostOf(u); dead[h] = (dead[h] || 0) + 1; next(); }; i.onload = () => { dead[hostOf(u)] = 0; }; box.appendChild(i); };
    next(); return box;
  };
})();

/* Satırın kimliği: içeriği ve izleme kayıtları aynıysa ekran yeniden kurulduğunda satır silinip baştan çizilmez, yerinde kalır. */
S.stamp = r => JSON.stringify([r.id, r.title, r.name, r.n, r.w, r.h, r.cap, r.cols, r.gap, r.tag, r.items || 0, S.lib.rev]);

/* Raflar: dikeyde kayan, her biri yatayda gezilen sıralar. Yalnızca ekrandaki kartlar DOM'da durur.
   rows: [{ title, items | load(), card(item, i) → öğe, w, h, cap, cols, pick(item, i, row) }] ölçüler rem. cols verilirse raf yana kaymaz, alta satır açar. */
S.Rows = class {
  constructor(opts) {
    Object.assign(this, { gap: 2.6, pad: 9, peek: 0 }, opts);
    this.at = 0; this.rows = []; this.track = S.el('div', { class: 'rows-track' });
    this.el = S.el('div', { class: 'rows' }, this.track);
  }
  rem() { return S.rem(); }
  /* Rafların boyu yalnızca pencereyle değişir. */
  tall() { if (!this.h || this.turn !== S.rem.turn) { this.turn = S.rem.turn; this.h = this.el.clientHeight; } return this.h; }
  set(rows, keep) {
    const was = keep && this.rows[this.at] && this.rows[this.at].id;
    const old = {}; this.rows.forEach(r => { old[r.id] = r; });
    this.rows = rows.map(r => {
      const o = (keep && old[r.id]) || {}, stamp = S.stamp(r); if (o.stamp === stamp) { delete old[r.id]; return Object.assign(o, r); }
      return Object.assign({ x: o.x || 0, items: r.load && o.items, cells: new Map(), el: null }, r, { stamp });
    });
    Object.keys(old).forEach(id => { if (old[id].el) old[id].el.remove(); });
    this.at = Math.max(0, was ? this.rows.findIndex(r => r.id === was) : 0);
    this.paint();
  }
  height(r) { return this.body(r) + (r.title ? 6.4 : 0) + (r.cols ? 1 : 4.4); }
  body(r) { return (r.h + (r.cap || 0)) * (r.cols ? Math.ceil(r.items.length / r.cols) : 1); }
  top(n) { let y = 0; for (let i = 0; i < n; i++) y += this.height(this.rows[i]); return y; }
  paint() {
    const rem = this.rem(), view = this.tall() / rem || 60;
    let y = this.top(this.at), end = this.rows.length ? this.top(this.rows.length) : 0;
    y = Math.max(0, Math.min(y - this.peek, Math.max(0, end - view)));
    this.track.style.transform = 'translateY(' + -y * rem + 'px)';
    let t = 0;
    this.rows.forEach((r, n) => {
      const h = this.height(r), seen = t + h > y - 45 && t < y + view + 45;
      if (seen && !r.el) this.mount(r, n);
      if (!seen && r.el) { r.el.remove(); r.el = null; r.cells.clear(); }
      if (r.el) { r.el.style.top = t + 'rem'; r.el.classList.toggle('dim', n < this.at); }
      t += h;
    });
  }
  mount(r, n) {
    r.strip = S.el('div', { class: 'strip' });
    r.el = S.el('section', { class: 'shelf' }, [r.title ? S.el('h2', {}, [r.icon ? S.icon(r.icon) : null, S.el('span', { text: r.title })]) : null, r.strip]);
    r.strip.style.height = this.body(r) + 'rem';
    this.track.appendChild(r.el);
    if (r.items) return this.cells(r);
    for (let i = 0; i < 9; i++) { const g = S.el('div', { class: 'ghost' }); g.style.cssText = 'left:' + (this.pad + i * (r.w + (r.gap || this.gap))) + 'rem;width:' + r.w + 'rem;height:' + r.h + 'rem'; r.strip.appendChild(g); }
    if (!r.busy) r.busy = r.load().then(items => {
      r.items = items;
      if (!items.length) return this.drop(r);
      if (r.el) { r.strip.textContent = ''; this.cells(r); if (this.rows[this.at] === r && this.waiting) this.focus(); }
    }).catch(e => { console.warn(e); this.drop(r); });
  }
  drop(r) {
    const i = this.rows.indexOf(r); if (i < 0) return;
    if (r.el) r.el.remove();
    this.rows.splice(i, 1); if (this.at > i) this.at--; this.at = Math.max(0, Math.min(this.at, this.rows.length - 1));
    this.paint(); if (this.waiting) this.focus();
    if (!this.rows.length && this.onEmpty) this.onEmpty();
  }
  cells(r) {
    const rem = this.rem(), gap = r.gap || this.gap, step = r.w + gap, fit = Math.floor((192 - this.pad * 2 + gap + .01) / step), n = r.items.length, g = r.cols;
    const from = g ? 0 : Math.max(0, Math.min(r.x - Math.floor((fit - 1) / 2), n - fit));
    r.strip.style.transform = 'translateX(' + -from * step * rem + 'px)';
    const a = Math.max(0, from - 2), b = g ? n : Math.min(n, from + fit + 3);
    r.cells.forEach((c, i) => { if (i < a || i >= b) { c.remove(); r.cells.delete(i); } });
    for (let i = a; i < b; i++) {
      if (r.cells.has(i)) continue;
      const c = r.card(r.items[i], i); c.style.cssText += ';position:absolute;top:' + (g ? Math.floor(i / g) * (r.h + (r.cap || 0)) : 0) + 'rem;left:' + (this.pad + (g ? i % g : i) * step) + 'rem;width:' + r.w + 'rem;--h:' + r.h + 'rem';
      c.run = () => { this.at = this.rows.indexOf(r); r.x = i; r.pick(r.items[i], i, r); };
      r.strip.appendChild(c); r.cells.set(i, c);
    }
  }
  get row() { return this.rows[this.at]; }
  get item() { const r = this.row; return r && r.items && r.items[r.x]; }
  focus() {
    const r = this.row; if (!r) return false;
    this.paint();
    if (!r.items) { this.waiting = true; return true; }
    this.waiting = false; r.x = Math.max(0, Math.min(r.x, r.items.length - 1)); this.cells(r);
    S.focus(r.cells.get(r.x)); this.el.scrollTop = 0; r.strip.parentNode.scrollLeft = 0;
    if (this.onFocus) this.onFocus(r.items[r.x], r);
    return true;
  }
  has() { return this.waiting || this.el.contains(document.activeElement); }
  key(k) {
    const r = this.row; if (!r) return false;
    if (k === 'left' || k === 'right') { if (!r.items) return true; const x = r.x + (k === 'left' ? -1 : 1); if (x < 0) return false; if (x >= r.items.length) return true; r.x = x; return this.focus(); }
    if (r.cols && (k === 'up' || k === 'down')) { const c = r.cols, n = r.items.length, x = r.x + (k === 'up' ? -c : c), last = Math.floor((n - 1) / c); if (x >= 0 && Math.floor(x / c) <= last) { r.x = Math.min(x, n - 1); return this.focus(); } }
    if (k === 'up' || k === 'down') { const n = this.at + (k === 'up' ? -1 : 1); if (n < 0) return false; if (n >= this.rows.length) return true; this.at = n; return this.focus(); }
    if (k === 'chup' || k === 'chdown') { this.at = Math.max(0, Math.min(this.rows.length - 1, this.at + (k === 'chup' ? -4 : 4))); return this.focus(); }
    if (k === 'ok') { const c = r.items && r.cells.get(r.x); if (c) c.run(); return true; }
    return false;
  }
};
