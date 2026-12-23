'use strict';
/* IPTV bölümleri. Canlı TV: yayın tam ekran, rehber üstünde. Filmler: seçili film geniş çerçevede açılan sahne.
   Diziler: platform logoları ve altında rafı. Ayrıca "tümü" ızgarası, film ve dizi sayfaları. */
(function () {
  const el = S.el, V = S.views, { clockOf, hours, go, bar, seen, later } = V.h;
  const count = n => S.num(n);
  const facts = it => el('p', { class: 'facts' }, [it.rating ? el('span', { class: 'score' }, [S.icon('star'), el('b', { text: S.num(it.rating, 1) })]) : null].concat([it.year, it.length ? hours(it.length) : '', S.genres(it.genre)].filter(Boolean).map(t => el('span', { text: t }))));
  const line = (a, b) => (b ? el('p', { class: 'crew' }, [el('b', { text: a }), ' ' + b]) : null);
  /* Ekranın dili ve İngilizce başta, kalanı sayıyla. */
  const langs = l => { const n = Array.from(new Set((l || []).map(S.langName).filter(Boolean))), top = [S.langName(S.lang), S.langName('en')].filter((x, i, a) => n.includes(x) && a.indexOf(x) === i), rest = n.filter(x => !top.includes(x)), show = top.concat(rest).slice(0, top.length || 2), more = n.length - show.length; return show.join(', ') + (more > 0 ? (show.length ? ' ' + S.n(more, 'and {n} more language', 'and {n} more languages') : S.n(more, '{n} language', '{n} languages')) : ''); };
  const wide = it => (it.back ? S.pic(it.back, 'w1280') : S.pic(it.logo, 'w500'));
  const stage = it => S.sky.art(wide(it), !!it.back, S.pic(it.logo, 'w500'));

  Object.assign(V.h, { facts, stage });

  /* ================= Canlı TV ================= */
  const FULL = { x: 0, y: 0, w: 1920, h: 1080 }, DWELL = 2500, REST = 1000;
  V.ownFolders = () => [{ own: 1, icon: 'heart', name: S.t('Favourites'), get: () => S.lib.favs.filter(f => f.kind === 'live'), none: S.t('No favourites yet. While watching a channel, press OK and choose the heart.') }, { own: 1, icon: 'clock', name: S.t('Recently watched'), get: () => S.lib.recent, none: S.t('Channels you watch gather here.') }];
  V.Live = class {
    constructor() {
      this.groups = new S.VList({ rowH: 7, draw: c => this.drawCat(c), pick: () => this.toList(), onFocus: (c, i) => this.pick(i, 220) });
      this.list = new S.VList({ rowH: 11, draw: it => this.draw(it), pick: (it, i) => this.full(it, i), onFocus: (it, i) => this.focused(it, i) });
      this.msg = el('p', { class: 'note', text: S.t('Loading channels…') }); this.air = el('div', { class: 'air' }); this.info = el('div', { class: 'onair' }); this.head = el('h2', {});
      const dusky = el('canvas', { class: 'dusky', width: 480, height: 270 }); // yazıların arkası koyu, yayın sağ üstte açık
      S.sky.shade(dusky, '5,8,26', [['down', [0, .7], [.18, 0]], ['up', [0, .95], [.28, .8], [.46, .4], [.62, 0]], ['right', [0, .95], [.4, .9], [.55, .62], [.7, 0]]]);
      this.el = el('div', { class: 'page live' }, [this.air, dusky, el('div', { class: 'cats' }, this.groups.el), el('div', { class: 'chans' }, [this.head, this.msg, this.list.el]), this.info]); this.catAt = 0;
    }
    /* Sekmeden geçerken yayın açılmaz: burada 2,5 saniye durulunca başlar, kanal değişince de 1 saniye beklenir. */
    show() { S.sky.set('live'); this.since = Date.now(); if (S.app.source.stale('live')) this.cats = null; if (!this.cats) return this.start(); if (this.cat && this.cat.own) this.pick(this.catAt, 0); else this.arm(); }
    hide() { ['t1', 't3', 't4'].forEach(t => clearTimeout(this[t])); this.stop(); }
    /* Nevzat tam ekrana geçince yayın durur; dönünce yine 2,5 saniye beklenir. */
    rest(on) { if (on) return this.stop(); if (S.app.page !== this || !this.cats) return; this.since = Date.now(); this.arm(); }
    stop() { clearTimeout(this.t1); if (S.player.item && S.player.mini) S.player.close(); S.sky.hole(null); this.air.className = 'air'; }
    async start() {
      this.say(S.t('Loading channels…'));
      try {
        const own = V.ownFolders(), cats = await S.app.source.cats('live'); this.cats = own.concat(cats); this.groups.set(this.cats, 0);
        const first = own[0].get().length ? 0 : own[1].get().length ? 1 : 2 + Math.max(0, cats.indexOf(cats.find(c => c.land === S.country && S.hint(c.raw) === 'National') || cats.find(c => c.land === S.country))); this.groups.at = first; this.groups.draw_(); this.pick(first, 0);
        if (this.want) { this.want = false; this.enter(); }
      } catch (e) { this.cats = null; this.say(e.message); }
    }
    say(t) { this.msg.textContent = t; this.msg.hidden = !t; this.list.el.hidden = !!t; }
    drawCat(c) { return S.btn('cat-row' + (c === this.cat ? ' here' : ''), [S.icon(c.icon || (c.land && c.land !== S.country ? 'globe' : S.catIcon(c.raw || c.name))), el('span', { class: 'rt', text: c.name }), c.n ? el('small', { text: count(c.n) }) : null], null, { 'aria-label': c.name }); }
    title(i) {
      const c = this.cats[i]; this.catAt = i; this.cat = c; this.groups.cells.forEach((cell, n) => cell.firstChild.classList.toggle('here', n === i));
      this.head.textContent = ''; [S.icon(c.icon || (c.land && c.land !== S.country ? 'globe' : S.catIcon(c.raw || c.name))), el('span', { text: c.name })].forEach(x => this.head.appendChild(x));
    }
    pick(i, wait) {
      const c = this.cats[i], was = this.cat; this.title(i);
      if (was === c && !c.own && this.list.items.length) return; later(this, 't3', wait, () => this.fill(c));
    }
    async fill(c) {
      const run = this.run = (this.run || 0) + 1;
      try {
        const items = c.own ? c.get().slice() : await S.app.source.items('live', c.id); if (run !== this.run) return;
        const at = Math.max(0, items.findIndex(i => this.now_ && i.id === this.now_.id)); const sig = JSON.stringify([c.id || c.name, items.map(i => i.id), S.lib.favs.map(f => f.id), Object.keys(S.player.mute || {})]), same = this.shown === c && this.sig === sig; this.sig = sig; this.shown = c; this.say(items.length ? '' : c.none || S.t('No channels in this category.')); if (!same) this.list.set(items, at); else if (!this.list.has()) { this.list.at = at; this.list.draw_(); }
        if (this.wantList) { this.wantList = false; if (items.length) this.toList(); }
        if (items.length && S.app.page === this && !this.list.has() && !(S.player.mini && S.player.item)) { this.now_ = items[at]; this.first(this.now_); this.arm(); this.news(this.now_); }
      } catch (e) { if (run === this.run) this.say(e.message); }
    }
    draw(it) {
      const title = el('small'), p = el('i'), prog = el('div', { class: 'prog' }, p); prog.hidden = true;
      const b = S.btn('ch', [S.mark(it), el('span', { class: 'tx' }, [el('span', { class: 'nm' }, [el('span', { text: it.name }), it.q ? el('em', { text: it.q }) : null]), title, prog]), S.lib.isFav(it) ? S.icon('hearted', 'fav') : null], null, { 'aria-label': it.name });
      if (S.player.dead(it)) { title.textContent = S.player.mute[it.id].why; return b; }
      if (it.epg) { this.jobs = (this.jobs || []).slice(-24); this.jobs.push({ b, it, title, p, prog }); later(this, 't2', 350, () => this.guide()); }
      return b;
    }
    /* Görünen kanalların "şimdi" bilgisi, sunucuyu yormadan ikişer ikişer. */
    async guide() {
      if (this.working) return; this.working = true;
      const work = async () => { for (let j; (j = this.jobs.pop());) { if (!j.b.isConnected) continue; const n = (await S.app.source.now(j.it).catch(() => []))[0]; if (n && n.title) { j.title.textContent = n.title; j.prog.hidden = false; j.p.style.width = V.elapsed(n) * 100 + '%'; } } };
      await Promise.all([work(), work()]); this.working = false;
    }
    focused(it) { this.now_ = it; this.first(it); this.arm(REST); this.news(it); }
    /* Programı daha önce okunduysa beklemeden yazılır, yazı bir gidip bir gelmez. */
    first(it) { const g = S.app.source.known ? S.app.source.known(it) : null; this.about(it, g || [], !!g); }
    news(it) { later(this, 't4', 300, async () => { const g = await S.app.source.now(it).catch(() => []); if (this.now_ === it) this.about(it, g, true); }); }
    /* Sağ altta: şimdi ne var, sonra ne var. */
    about(it, g, asked) {
      const n = g[0], next = g.slice(1, 4), ring = this.ring, sig = JSON.stringify([it.id, it.name, g.slice(0, 4), !!asked, n && Math.round(V.elapsed(n) * 100)]); if (this.saidAir === sig && this.info.firstChild) return; this.saidAir = sig; this.info.textContent = '';
      this.info.appendChild(el('div', { class: 'who' }, [S.mark(it), el('b', { text: it.name }), it.q ? el('em', { text: it.q }) : null, ring || null]));
      if (!n) { this.info.appendChild(el('p', { class: 'soft', text: S.t(it.epg && !asked ? 'Loading the programme guide…' : 'This channel sends no programme information.') })); return; }
      this.info.appendChild(el('h1', { text: n.title })); if (n.plot && n.plot !== n.title) this.info.appendChild(el('p', { class: 'plot', text: n.plot }));
      this.info.appendChild(el('div', { class: 'span2' }, [el('span', { text: clockOf(n.start) }), bar(V.elapsed(n)), el('span', { text: clockOf(n.end) })]));
      if (next.length) this.info.appendChild(el('ul', {}, next.map(x => el('li', {}, [el('b', { text: clockOf(x.start) }), el('span', { text: x.title })]))));
    }
    on(it) { return S.player.mini && S.player.item && S.player.item.id === it.id && !S.player.failed; }
    arm(rest) {
      clearTimeout(this.t1); const it = this.now_; if (this.ring) { this.ring.remove(); this.ring = null; } if (!it || S.app.detail) return; if (this.on(it)) { S.sky.hole(FULL); return; }
      const ms = Math.max(this.since + DWELL - Date.now(), rest || 0); this.ring = el('i', { class: 'ring' }); this.ring.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle class="go" cx="12" cy="12" r="9" style="animation-duration:' + ms + 'ms"/></svg>';
      const who = this.info.querySelector('.who'); if (who) who.appendChild(this.ring); if (!(S.player.mini && S.player.item)) this.face(it, '');
      this.t1 = setTimeout(() => this.preview(it), ms);
    }
    face(it, why, busy) { this.air.className = 'air on' + (busy ? ' busy' : ''); this.air.textContent = ''; this.air.appendChild(el('div', {}, [S.mark(it), why ? el('p', { text: why }) : null])); }
    preview(it) {
      if (this.ring) { this.ring.remove(); this.ring = null; } if (S.app.page !== this || S.player.active || S.app.detail || document.hidden) return;
      const list = this.list.items, i = Math.max(0, list.findIndex(x => x.id === it.id)); this.face(it, '', true);
      S.player.open(it, list, i, { rect: FULL, onState: (s, why) => { if (s === 'play') { S.sky.hole(FULL); this.air.className = 'air'; } else { S.sky.hole(null); this.face(it, why); } } });
    }
    /* İzlerken açılan panelden (chans.js) başka klasörde kanal seçildi: sayfa da oraya geçer. */
    take(c, items, it, i) { clearTimeout(this.t3); this.run = (this.run || 0) + 1; this.groups.at = this.cats.indexOf(c); this.groups.draw_(); this.title(this.groups.at); this.shown = c; this.say(''); this.list.set(items, i); this.full(it, i); }
    full(it, i) {
      clearTimeout(this.t1); if (this.ring) { this.ring.remove(); this.ring = null; } this.now_ = it; const list = this.list.items;
      const opts = { keep: (item, n) => { S.app.page = this; if (list !== this.list.items || !S.player.shrink(FULL, { rect: FULL })) return false; this.air.className = 'air'; S.sky.hole(FULL); this.now_ = item; S.app.zone = 'page'; this.list.at = n; this.list.focus(n); return true; }, back: (item, n) => { S.app.zone = 'page'; S.sky.hole(null); this.since = 0; this.list.focus(n); } };
      if (this.on(it)) S.player.expand(opts, list, i); else { S.sky.hole(null); this.air.className = 'air'; S.player.open(it, list, i, opts); }
    }
    toList() { if (this.list.el.hidden || !this.list.items.length) { this.wantList = !this.cat || !this.cat.own; return false; } return this.list.focus(); }
    toCats() { return this.groups.focus(this.catAt); }
    enter() { if (!this.cats) { this.want = true; return true; } return this.toList() || this.toCats(); }
    update() { if (this.cat && this.cat.own && !this.list.has()) this.pick(this.catAt, 0); }
    key(k) {
      const act = document.activeElement;
      if (this.list.has()) {
        if (k === 'ok') return act.run(); if (k === 'back' || k === 'left') return this.toCats(); if (k === 'right') return;
        if (k === 'red' || k === 'yellow') { const it = this.list.items[this.list.at]; S.toast(S.t(S.lib.toggleFav(it) ? 'Added to favourites.' : 'Removed from favourites.')); return this.list.redraw(this.list.at); }
        if (!this.list.key(k) && k === 'up') return 'nav'; return;
      }
      if (k === 'back') return 'nav'; if (!this.groups.has()) return k === 'up' ? 'nav' : k === 'down' ? this.enter() : undefined;
      if (k === 'right' || k === 'ok') { clearTimeout(this.t3); if (this.list.items.length && this.shown === this.cat) return this.toList(); this.wantList = true; return this.fill(this.cat); }
      if (!this.groups.key(k) && k === 'up') return 'nav';
    }
  };
  V.elapsed = n => Math.max(0, Math.min(1, (Date.now() - n.start) / Math.max(1, n.end - n.start)));

  /* ================= Sahne: seçili film solda açılır, ötekiler yanında dizilir =================
     Kaydırılan kutular yalnızca yer değiştirir; çerçeve yerinde durur, içindeki görsel değişir. */
  const W = 97.8, PW = 26.7, GAP = 2.4, ROW = 53, CALM = 1600; // CALM: geniş görsel, filmde bu kadar durulmadan gelmez
  class Reel {
    constructor(o) {
      Object.assign(this, { rows: [], at: 0 }, o); this.track = el('div', { class: 'reel-track' });
      this.frame = S.btn('frame', [], () => this.ok()); this.el = el('div', { class: 'reel' }, [this.track, this.frame]);
    }
    set(rows, keep) {
      const from = keep && this.row, was = from && from.id, old = {}; this.rows.forEach(r => { old[r.id] = r; });
      this.rows = rows.map(r => {
        const o = (keep && old[r.id]) || {}, stamp = S.stamp(r); if (o.stamp === stamp) { delete old[r.id]; return Object.assign(o, r); }
        return Object.assign({ x: o.x || 0, items: r.load && o.items, el: null, cells: new Map() }, r, { stamp });
      });
      Object.keys(old).forEach(id => { if (old[id].el) old[id].el.remove(); });
      this.at = Math.max(0, was ? this.rows.findIndex(r => r.id === was) : 0); this.paint(); if (!from || this.row !== from || !from.items || !this.frame.firstChild) this.settle(); else if (this.rested) this.onRest(this.rested); // aynı film: çerçeve yerinde kalır
    }
    get row() { return this.rows[this.at]; }
    size(r) { return r.items ? r.items.length + (r.n > r.items.length ? 1 : 0) : 0; }
    /* Satır değişince hiçbir şey kaymaz: eskisi silinir, yenisi yerinde belirir. */
    paint() {
      this.track.querySelectorAll('.out').forEach(e => e.remove());
      this.rows.forEach((r, n) => {
        const d = n - this.at;
        if (d < 0 || d > 1) { if (r.el) { const e = r.el; if (d === -1) { e.className = 'reel-row out'; setTimeout(() => e.remove(), 220); } else e.remove(); r.el = null; r.cells.clear(); } return; }
        if (!r.el) {
          r.el = el('section', { class: 'reel-row' }, [el('h2', {}, [S.icon(r.icon || 'vod'), el('span', { text: r.name }), r.n ? el('small', { text: count(r.n) }) : null]), r.strip = el('div', { class: 'reel-strip' })]); this.track.appendChild(r.el);
          if (!r.items) { for (let i = 0; i < 6; i++) { const g = el('div', { class: 'pc ghost' }); g.style.transform = 'translateX(' + (i ? W + GAP + (i - 1) * (PW + GAP) : 0) + 'rem)'; if (!i) g.style.width = W + 'rem'; r.strip.appendChild(g); } this.fetch(r); }
        }
        const name = 'reel-row ' + (d ? 'soon' : 'now'), turned = r.el.className !== name; r.el.className = name; r.el.style.top = d * ROW + 'rem';
        if (r.items) { if (turned) r.strip.classList.add('still'); this.cells(r, !d); if (turned) { void r.strip.offsetWidth; r.strip.classList.remove('still'); } }
      });
    }
    fetch(r) {
      if (r.busy) return; r.busy = true;
      r.load().then(items => { r.busy = false; r.items = items; if (!items.length) return this.drop(r); if (r.el) { r.strip.textContent = ''; r.cells.clear(); this.paint(); } if (this.row === r) this.settle(); }).catch(e => { console.warn(e); r.busy = false; this.drop(r); });
    }
    drop(r) { const i = this.rows.indexOf(r); if (i < 0) return; if (r.el) r.el.remove(); this.rows.splice(i, 1); if (this.at > i) this.at--; this.at = Math.max(0, Math.min(this.at, this.rows.length - 1)); this.paint(); this.settle(); if (!this.rows.length && this.onEmpty) this.onEmpty(); }
    cells(r, open) {
      const total = this.size(r), a = Math.max(0, r.x - 2), b = Math.min(total, r.x + 7);
      r.cells.forEach((c, i) => { if (i < a || i >= b) { c.remove(); r.cells.delete(i); } });
      for (let i = a; i < b; i++) {
        let c = r.cells.get(i); const d = i - r.x, x = open && d > 0 ? W + GAP + (d - 1) * (PW + GAP) : d * (PW + GAP);
        if (!c) { const it = r.items[i], p = it && seen(it); c = el('div', { class: 'pc' + (it ? '' : ' all') }, it ? [el('b', { text: it.name }), S.img(S.pic(it.logo, 'w342')), p ? bar(p) : null] : [S.icon('list'), el('b', { text: S.t('All') }), el('span', { text: count(r.n) })]); c.run = () => { r.x = i; this.at = this.rows.indexOf(r); this.focus(); this.ok(); }; r.cells.set(i, c); r.strip.appendChild(c); }
        c.style.transform = 'translateX(' + x + 'rem)';
      }
    }
    get item() { const r = this.row; return r && r.items && r.items[r.x]; }
    /* Çerçeve: afiş solda hep durur. Sağı önce afişin kendi renkleridir; film üzerinde durulursa geniş görsel oraya yavaşça gelir. */
    settle() {
      const r = this.row, it = this.item, t0 = Date.now(); clearTimeout(this.t); this.rested = null; if (!r || !r.items) { this.frame.className = 'frame f wait'; this.frame.textContent = ''; return; }
      this.frame.className = 'frame f'; this.cur = it || r; const old = Array.from(this.frame.children), p = it && seen(it);
      const leaf = el('div', { class: 'leaf' }, it ? [el('canvas', { class: 'hue', width: '6', height: '4' }), S.img(S.pic(it.logo, 'w342')), this.tale = el('div', { class: 'tale' }), p ? bar(p) : null] : [el('div', { class: 'every' }, [S.icon('list'), el('b', { text: S.t('See all') }), el('span', { text: r.name + ', ' + S.n(r.n, '{n} movie', '{n} movies') })])]);
      const img = leaf.querySelector('img'); if (img) { const hue = () => { try { leaf.firstChild.getContext('2d').drawImage(img, 0, 0, 6, 4); leaf.firstChild.classList.add('on'); } catch (e) { /* renksiz kalır */ } }; if (img.complete && img.naturalWidth) { leaf.firstChild.classList.add('now'); hue(); } else img.addEventListener('load', hue); }
      this.frame.appendChild(leaf); old.slice(0, -1).forEach(o => o.remove()); setTimeout(() => old.forEach(o => o.remove()), 340);
      this.frame.setAttribute('aria-label', it ? it.name : S.t('See all')); this.said = ''; if (!it) return; this.tell(it);
      this.t = setTimeout(async () => {
        const d = await S.app.source.details(it).catch(() => it); if (this.cur !== it) return; this.tell(d); if (!d.back) return;
        const big = new Image(); big.className = 'bd'; big.src = S.pic(d.back, 'w1280'); try { if (big.decode) await big.decode(); } catch (e) { return; }
        await new Promise(ok => setTimeout(ok, Math.max(0, CALM - (Date.now() - t0)))); if (this.cur !== it || !leaf.isConnected) return;
        leaf.insertBefore(big, leaf.children[1]); void big.offsetWidth; big.classList.add('on'); this.rested = d; if (this.onRest) this.onRest(d);
      }, 600);
    }
    tell(it) { const now = [it.name, it.rating, it.year, it.length, it.genre, it.plot].join('|'); if (now === this.said) return; this.said = now; this.tale.textContent = ''; [el('h1', { text: it.name }), facts(it), it.plot ? el('p', { class: 'plot', text: it.plot }) : null].forEach(e => e && this.tale.appendChild(e)); }
    focus() { if (!this.rows.length) return false; this.paint(); S.focus(this.frame); return true; }
    has() { return document.activeElement === this.frame; }
    ok() { const r = this.row, it = this.item; if (it) return r.pick(it); if (r && r.items) return S.app.open(new V.Grid(this.kind, r.of || r)); }
    go(n) { this.at = Math.max(0, Math.min(n, this.rows.length - 1)); this.paint(); this.settle(); S.focus(this.frame); return true; }
    /* false: ekran karar verir (üst menü ya da tür listesi) */
    key(k) {
      const r = this.row; if (!r) return false;
      if (k === 'left' || k === 'right') { const x = r.x + (k === 'left' ? -1 : 1); if (x < 0) return false; if (x >= this.size(r)) return true; r.x = x; this.cells(r, true); this.settle(); return true; }
      if (k === 'up') return this.at ? this.go(this.at - 1) : false; if (k === 'down') return this.at < this.rows.length - 1 ? this.go(this.at + 1) : true;
      if (k === 'chup' || k === 'chdown') return this.go(this.at + (k === 'chup' ? -5 : 5)); if (k === 'ok') { this.ok(); return true; }
      return false;
    }
  }
  /* Üstteki klasör şeridi: platformlar logolarıyla. Filmler ve Diziler ortak kullanır. */
  class Strip {
    constructor(turn) { this.turn = turn; this.list = []; this.at = 0; this.row = el('div', { class: 'brands' }); this.el = el('div', { class: 'brandbox' }, this.row); }
    set(list, at) {
      const marks = list.map(c => (c.icon ? null : S.brands.of(c.name))), sig = JSON.stringify(list.map((c, i) => [c.id, c.name, marks[i] && marks[i].icon])); this.list = list; this.at = at; if (this.sig === sig) return this.mark(); this.sig = sig; this.row.textContent = '';
      list.forEach((c, i) => { const a = marks[i]; this.row.appendChild(S.btn('brand' + (a ? ' has' : ''), a ? [S.apps.logo(a, 13)] : [S.icon(c.icon || S.catIcon(c.raw || c.name, this.kind)), el('span', { text: c.name })], () => { this.go(i, 0); }, { 'aria-label': c.name })); }); this.mark();
      /* Logosu bilinmeyen klasörler adından aranır (platform değilse bulunmaz, adı yazılı kalır); gelince şerit yerinde yenilenir. */
      const run = this.run = (this.run || 0) + 1; S.brands.learn(list.filter(c => !c.icon && c.n >= 10).map(c => c.name)).then(got => { if (!got || run !== this.run) return; const had = this.has(); this.set(this.list, this.at); if (had) this.focus(); });
    }
    mark() { Array.from(this.row.children).forEach((c, i) => c.classList.toggle('here', i === this.at)); const c = this.row.children[this.at]; if (c) this.row.style.transform = 'translateX(' + -Math.max(0, Math.min(c.offsetLeft - innerWidth * .4, this.row.scrollWidth - innerWidth * .906)) + 'px)'; }
    go(i, ms) { this.at = i; this.mark(); clearTimeout(this.t); this.late = ms > 0; this.t = setTimeout(() => this.flush(true), ms); }
    flush(force) { clearTimeout(this.t); if (force || this.late) { this.late = false; this.turn(this.at); } }
    has() { return this.row.contains(document.activeElement); }
    focus() { this.mark(); return S.focus(this.row.children[this.at]); }
    /* sol-sağ burada biter; 'down' dönerse ekran içeriğe geçer */
    key(k) { if (k === 'left' || k === 'right') { const n = this.at + (k === 'left' ? -1 : 1); if (n >= 0 && n < this.list.length) { this.go(n, 260); S.focus(this.row.children[n]); } return null; } if (k === 'down' || k === 'ok') { this.flush(); return 'down'; } return k === 'up' || k === 'back' ? 'nav' : null; }
  }
  /* Klasörün içi: önce yeni gelenler, sonra kendi türleri. Türü olmayan klasörde tek sıra kalır. */
  const inside = (kind, c, kinds) => [{ id: c.id, name: S.t('Recently added'), n: c.n, icon: 'star', of: c }].concat(kinds && kinds.length > 1 && c.n >= 24 ? kinds.map(k => { const name = S.genreName(k.genre, kind); return { id: c.id + '/' + k.genre, name, n: k.n, icon: k.genre === '?' ? 'list' : S.catIcon(name, kind), of: { id: c.id, genre: k.genre, name: c.name + ', ' + S.low(name).replace(/^tv /, 'TV '), n: k.n } }; }) : []);
  /* Adı bir türle başlayan klasör şeride değil, Keşfet'in raflarına girer; "Yerli" gibi kaynak adları şeritte kalır. */
  const isKind = c => { const k = S.hint(c.raw || c.name, true); return !!k && k !== 'Domestic'; };

  V.Films = class {
    constructor() {
      this.reel = new Reel({ kind: 'vod', onRest: d => { if (S.app.page === this) S.sky.art(S.pic(d.back || d.logo, 'w300'), false); } });
      this.strip = new Strip(() => this.build()); this.strip.kind = 'vod'; this.kindsOf = {};
      this.note = el('p', { class: 'note', text: S.t('Loading movies…') }); this.hint = el('div', { class: 'hint' }, [S.icon('left'), S.icon('list'), el('span', { text: S.t('Genres') })]);
      this.kinds = new S.VList({ rowH: 7.2, draw: r => S.btn('cat-row', [S.icon(r.icon), el('span', { class: 'rt', text: r.name }), r.n ? el('small', { text: count(r.n) }) : null], null, { 'aria-label': r.name }), pick: (r, i) => this.shut(i) });
      this.drawer = el('div', { class: 'drawer glass' }, [el('h2', { text: S.t('Genres') }), this.kinds.el]); this.el = el('div', { class: 'page vod' }, [this.strip.el, this.reel.el, this.hint, this.note, this.drawer]);
    }
    show() { S.sky.set('art'); if (S.app.source.stale('vod')) this.cats = null; if (this.cats) return this.build(true); this.start(); }
    async start() {
      this.note.hidden = false;
      try {
        const src = S.app.source, cats = await src.cats('vod'), tops = cats.filter(c => c.n >= (S.brands.of(c.name) ? 10 : 40) && !isKind(c)); await Promise.all(tops.map(c => src.kinds('vod', c.id).then(k => { this.kindsOf[c.id] = k; })));
        this.cats = cats; this.tops = tops; this.note.hidden = cats.length > 0; this.note.textContent = cats.length ? '' : S.t('There are no movies in your list.'); this.el.classList.toggle('flat', !tops.length);
        this.strip.set([{ id: '*', name: S.t('Discover'), icon: 'vod' }].concat(tops), 0); this.build(); if (this.want) { this.want = false; this.enter(); }
      } catch (e) { this.cats = null; this.note.textContent = e.message; }
    }
    build(keep) {
      const open = it => S.app.open(new V.Film(it)), c = this.strip.list[this.strip.at], rows = [], load = (id, genre) => () => S.app.source.page('vod', id, 0, 40, 'fresh', genre).then(r => r.items);
      if (c && c.id !== '*') return this.reel.set(inside('vod', c, this.kindsOf[c.id]).map(r => Object.assign(r, { load: load(c.id, r.of.genre), pick: open })), keep);
      const on = S.lib.watching('vod').map(x => x.item), favs = S.lib.favs.filter(f => f.kind === 'vod');
      if (on.length) rows.push({ id: '*go', icon: 'play', name: S.t('Continue watching'), items: on, pick: it => S.app.play(it) }); if (favs.length) rows.push({ id: '*fav', icon: 'heart', name: S.t('Your favourites'), items: favs, pick: open });
      this.reel.set(rows.concat(this.cats.filter(c => !this.tops.includes(c)).map(c => ({ id: c.id, name: c.name, n: c.n, icon: S.catIcon(c.raw || c.name, 'vod'), load: load(c.id), pick: open }))), keep);
    }
    update() { if (this.cats) { const had = this.reel.has(); this.build(true); if (had) this.reel.focus(); } }
    enter() { if (!this.cats) { this.want = true; return true; } return this.deep || !this.tops.length ? this.reel.focus() : this.strip.focus(); }
    open_() { this.el.classList.add('front'); this.kinds.items = this.reel.rows; this.kinds.set(this.reel.rows, this.reel.at); this.drawer.classList.add('on'); this.kinds.focus(this.reel.at); }
    shut(i) { this.drawer.classList.remove('on'); this.el.classList.remove('front'); return this.reel.go(i === undefined ? this.reel.at : i); }
    top() { this.deep = false; return this.tops.length ? this.strip.focus() : 'nav'; }
    key(k) {
      if (this.kinds.has()) { if (k === 'ok') return document.activeElement.run(); if (k === 'back' || k === 'right') return this.shut(); this.kinds.key(k); return; }
      if (this.strip.has()) { const r = this.strip.key(k); if (r === 'down') { this.deep = true; return this.reel.focus(); } return r; }
      if (k === 'back') { const r = this.reel.row; if (r && r.x) { r.x = 0; return this.reel.go(this.reel.at); } return this.reel.at ? this.reel.go(0) : this.top(); }
      if (!this.reel.key(k)) { if (k === 'up') return this.top(); if (k === 'left' && this.reel.rows.length) return this.open_(); }
    }
  };

  /* ================= Diziler: platform rafı ================= */
  V.epName = (e, fresh) => { const what = e.season ? S.t('Season {s} episode {e}', { s: e.season, e: e.num }) : S.t('Episode {n}', { n: e.num }); return fresh ? S.t('Up next: {what}', { what }) : what; };
  V.playShow = async u => { const list = await V.allEpisodes(u.show).catch(() => []), i = list.findIndex(e => e.id === u.ep.id); S.app.play(i < 0 ? u.ep : list[i], i < 0 ? null : list, Math.max(0, i)); };
  V.allEpisodes = async show => (await S.app.source.episodes(show)).reduce((a, s) => a.concat(s.items), []);
  V.Series = class {
    constructor() {
      this.head = el('div', { class: 'hero' }); this.rows = new S.Rows({ gap: 2.6, onFocus: it => this.focused(it) }); this.kindsOf = {};
      this.strip = new Strip(() => this.shelf()); this.strip.kind = 'series'; this.el = el('div', { class: 'page series' }, [this.head, this.strip.el, this.rows.el]);
    }
    get folder() { return this.strip.list[this.strip.at]; }
    show() { S.sky.set('art'); if (S.app.source.stale('series')) this.cats = null; if (this.cats) { this.tabs(); if (this.cur) stage(this.cur); return; } this.start(); }
    async start() {
      this.head.textContent = ''; this.head.appendChild(el('p', { class: 'note', text: S.t('Loading series…') }));
      try {
        const src = S.app.source, cats = await src.cats('series'); if (!cats.length) throw new Error(S.t('There are no series in your list.')); await Promise.all(cats.map(c => src.kinds('series', c.id).then(k => { this.kindsOf[c.id] = k; })));
        this.cats = cats; this.strip.list = []; this.strip.at = 0; this.tabs(); this.shelf(); if (this.want) { this.want = false; this.enter(); }
      } catch (e) { this.cats = null; this.head.textContent = ''; this.head.appendChild(el('p', { class: 'note', text: e.message })); }
    }
    tabs() { const up = S.lib.upNext(), id = this.folder && this.folder.id, list = (up.length ? [{ id: '*up', name: S.t('Where you left off'), icon: 'play', up }] : []).concat(this.cats); this.strip.set(list, Math.max(0, list.findIndex(c => c.id === id))); }
    /* Platformun içi: üstte yeni gelenler, altında kendi türleri; aşağı inilince ekranın çoğunu raflar kaplar. */
    shelf() {
      const c = this.folder, open = it => S.app.open(new V.Show(it)); this.shown = c.id;
      const every = n => S.btn('card wide', [el('div', { class: 'face every' }, [S.icon('list'), el('b', { text: S.t('See all') }), el('span', { text: S.n(n, '{n} series|one', '{n} series') })])], null, { 'aria-label': S.t('See all') });
      if (c.up) this.rows.set([{ id: c.id, items: c.up, w: 38, h: 21.4, card: u => V.wide(u.show, V.epName(u.ep, u.fresh), seen(u.ep)), pick: V.playShow }]);
      else this.rows.set(inside('series', c, this.kindsOf[c.id]).map(r => ({ id: r.id, title: r.name, icon: r.icon, w: 32.8, h: 18.4, load: () => S.app.source.page('series', c.id, 0, 30, 'fresh', r.of.genre).then(x => (x.total > x.items.length ? x.items.concat({ every: x.total }) : x.items)), card: s => (s.every ? every(s.every) : V.wide(s, [s.year, S.genres(s.genre)].filter(Boolean).join(', '), 0, true)), pick: s => (s.every ? S.app.open(new V.Grid('series', r.of)) : open(s)) })));
      const r = this.rows.row, first = () => { if (r && r.items && r.items[0] && this.rows.row === r && !this.rows.has()) this.focused(r.items[0]); }; if (r && r.busy) r.busy.then(first); else first();
    }
    focused(raw) {
      const it = raw.up ? raw : raw.ep ? Object.assign({}, raw.show, { note: V.epName(raw.ep, raw.fresh) }) : raw; if (it.every) return; this.cur = it; /* gezerken yalnızca raf kayar: yazı kısa, tam ekran görsel uzun duruşta değişir (TV ikisini birden boyayamıyor) */
      if (this.head.querySelector('h1')) later(this, 't0', 260, () => { if (this.cur === it) this.paint(it); }); else this.paint(it);
      later(this, 't1', 900, () => { if (S.app.page === this && !S.app.detail) stage(it); });
      if (!it.plot) later(this, 't2', 600, async () => { const d = await S.app.source.details(it).catch(() => it); if (this.cur === it) this.paint(Object.assign({}, d, { note: it.note })); });
    }
    paint(it) { this.head.textContent = ''; [it.note ? el('p', { class: 'where' }, [S.icon('play'), el('span', { text: it.note })]) : null, el('h1', { text: it.name }), facts(it), it.plot ? el('p', { class: 'plot', text: it.plot }) : null, line(S.t('Cast'), it.cast)].forEach(e => e && this.head.appendChild(e)); }
    update() { if (!this.cats) return; const had = this.rows.has(), x = this.rows.row ? this.rows.row.x : 0, id = this.shown; this.tabs(); if (id === '*up' || this.folder.id !== id) { this.shelf(); if (this.rows.row) this.rows.row.x = x; } if (had) this.down(); }
    enter() { if (!this.cats) { this.want = true; return true; } return this.deep ? this.down() : this.up(); }
    down() { this.deep = true; this.el.classList.toggle('deep', this.rows.rows.length > 1); return this.rows.focus(); }
    up() { this.deep = false; this.el.classList.remove('deep'); return this.strip.focus(); }
    key(k) {
      if (this.strip.has()) { const r = this.strip.key(k); if (r !== 'down') return r; if (this.shown !== this.folder.id) this.shelf(); return this.down(); }
      if (k === 'back') { const r = this.rows.row; if (r && r.x) { r.x = 0; return this.rows.focus(); } if (this.rows.at) { this.rows.at = 0; return this.rows.focus(); } return this.up(); }
      if (!this.rows.key(k) && k === 'up') return this.up();
    }
  };

  /* ================= Tümü: bir türün bütün yapımları, dört sıralamayla ================= */
  const SORTS = [['fresh', S.t('Recently added'), 'glass'], ['best', S.t('Highest rated'), 'star'], ['year', S.t('Newest releases'), 'clock'], ['name', S.t('By name'), 'list']];
  V.Grid = class {
    /* c: { id, name, n } ve istenirse genre: klasörün yalnızca o türü */
    constructor(kind, c) {
      this.kind = kind; this.c = c; this.sort = 0; this.grid = new S.VList({ cols: 8, rowH: 37, draw: (it, i) => this.draw(it, i), pick: it => it && S.app.open(kind === 'vod' ? new V.Film(it) : new V.Show(it)), onFocus: it => this.say(it) });
      this.tabs = el('div', { class: 'chips' }, SORTS.map((s, i) => S.btn('chip', [S.icon(s[2]), el('span', { text: s[1] })], () => this.load(i)))); this.said = el('div', { class: 'said' });
      this.el = el('div', { class: 'page detail all' }, [el('div', { class: 'allhead' }, [el('h1', { text: c.name }), el('p', { text: kind === 'vod' ? S.n(c.n || 0, '{n} movie', '{n} movies') : S.n(c.n || 0, '{n} series|one', '{n} series') }), this.said]), el('div', { class: 'chipbox' }, this.tabs), this.grid.el]);
    }
    show() { S.sky.set('art'); S.sky.art(null); if (!this.grid.items.length) this.load(0); }
    async load(i) { this.sort = i; Array.from(this.tabs.children).forEach((t, n) => t.classList.toggle('here', n === i)); const run = this.run = (this.run || 0) + 1, had = !this.tabs.contains(document.activeElement); this.asked = {}; const r = await S.app.source.page(this.kind, this.c.id, 0, 48, SORTS[i][0], this.c.genre); if (run !== this.run) return; const items = new Array(r.total).fill(null); r.items.forEach((x, n) => { items[n] = x; }); this.grid.set(items, 0); if (had && S.app.detail === this) this.grid.focus(0); }
    draw(it, i) { if (!it) this.more(Math.floor(i / 48)); return it ? V.poster(it, [it.rating ? '★ ' + S.num(it.rating) : '', it.year].filter(Boolean).join('  ')) : S.btn('card poster', [el('div', { class: 'face' })]); }
    async more(p) { if (!p || this.asked[p]) return; this.asked[p] = 1; const run = this.run, r = await S.app.source.page(this.kind, this.c.id, p * 48, 48, SORTS[this.sort][0], this.c.genre).catch(() => null); if (!r || run !== this.run) return; r.items.forEach((x, n) => { const i = p * 48 + n; this.grid.items[i] = x; if (this.grid.cells.has(i)) this.grid.redraw(i); }); if (this.grid.has()) this.say(this.grid.items[this.grid.at]); }
    say(it) { this.said.textContent = ''; if (it) [el('b', { text: it.name }), facts(it)].forEach(e => this.said.appendChild(e)); }
    enter() { return this.grid.items.length ? this.grid.focus() : S.focus(this.tabs.children[this.sort]); }
    key(k) {
      const act = document.activeElement; if (k === 'back') return 'close';
      if (this.tabs.contains(act)) { if (k === 'down') return this.grid.focus(); if (k === 'ok') return act.run(); const n = Array.from(this.tabs.children).indexOf(act) + (k === 'left' ? -1 : k === 'right' ? 1 : 0); return S.focus(this.tabs.children[n] || act); }
      if (k === 'ok') return act.run && act.run(); if (!this.grid.key(k) && k === 'up') S.focus(this.tabs.children[this.sort]);
    }
  };

  /* ================= Film sayfası ================= */
  V.Film = class {
    constructor(it) { this.it = it; this.main = el('div', { class: 'sheet2' }); this.rows = new S.Rows({ gap: 2.4 }); this.el = el('div', { class: 'page detail film' }, [this.main, this.rows.el]); this.paint(it); }
    show() { S.sky.set('art'); stage(this.it); if (this.full) return this.paint(this.it); S.app.source.details(this.it).then(d => { this.full = true; this.it = d; if (S.app.detail === this) { this.paint(d); stage(d); } }).catch(() => {}); if (S.app.source.like) S.app.source.like(this.it, 14).then(l => { if (l.length) this.rows.set([{ id: 'like', title: S.t('Similar movies'), icon: 'vod', w: 17, h: 25.5, items: l, card: x => V.poster(x), pick: x => S.app.open(new V.Film(x)) }]); }).catch(() => {}); }
    paint(it) {
      const was = Array.from(this.main.querySelectorAll('.f')).indexOf(document.activeElement), w = S.lib.progress[it.id], fav = S.lib.isFav(it);
      const acts = [go('main', 'play', w ? S.t('Resume, {time} left', { time: S.time(w.dur - w.pos) }) : S.t('Play'), () => S.app.play(it))];
      if (w) acts.push(go('', 'restart', S.t('Start from the beginning'), () => S.app.play(it, null, 0, { fromStart: true })));
      if (it.trailer) acts.push(go('', 'clip', S.t('Trailer'), () => S.link.open('https://youtu.be/' + it.trailer)));
      acts.push(go('', fav ? 'hearted' : 'heart', S.t(fav ? 'In your favourites' : 'Add to favourites'), () => { S.lib.toggleFav(this.it); this.paint(this.it); }));
      this.main.textContent = ''; [el('h1', { text: it.name }), facts(it), it.plot ? el('p', { class: 'plot', text: it.plot }) : null, el('div', { class: 'gos' }, acts), line(S.t('Director'), it.director), line(S.t('Cast'), it.cast), line(S.t('Subtitles'), langs(it.langs))].forEach(e => e && this.main.appendChild(e));
      if (was >= 0) S.focus(this.main.querySelectorAll('.f')[Math.min(was, acts.length - 1)]);
    }
    update() { this.paint(this.it); }
    enter() { return this.deep ? this.rows.focus() : S.focus(this.main.querySelector('.f')); }
    down(on) { this.deep = on; this.el.classList.toggle('low', on); return on ? this.rows.focus() : S.focus(this.main.querySelector('.f')); }
    key(k) {
      if (k === 'back') return this.deep ? this.down(false) : 'close';
      if (this.deep) { if (k === 'up') return this.down(false); if (k !== 'down') this.rows.key(k); return; }
      if (k === 'ok') return document.activeElement.run ? document.activeElement.run() : this.enter(); if (k === 'down' && this.rows.rows.length) return this.down(true); if (k !== 'down' && k !== 'up') S.move(this.main, k);
    }
  };

  /* Bölüm satırı: dizi sayfasında ve oynatıcının içindeki listede aynı. */
  V.epCard = (e, now) => { const p = seen(e), nu = !now && e.show && S.fresh.of(e.show.id).some(x => x.id === e.id), day = /^\d{4}-\d\d-\d\d/.test(e.date || '') ? S.date(e.date.slice(0, 10) + 'T12:00', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; return S.btn('ep' + (now ? ' watching' : ''), [el('div', { class: 'still' }, [S.img(S.pic(e.logo, 'w300')), p ? bar(p) : null]), el('div', { class: 'tx' }, [el('b', { text: S.plainEp(e) ? S.t('Episode {n}', { n: e.num }) : e.num + '. ' + e.name }), el('small', { text: [now ? S.t('Watching now') : nu ? S.t('New|badge') : '', e.length ? hours(e.length) : '', day, p ? S.t('{n}% watched', { n: Math.round(p * 100) }) : ''].filter(Boolean).join(', ') }), e.plot ? el('p', { text: e.plot }) : null])], null, { 'aria-label': e.name }); };

  /* ================= Dizi sayfası: solda dizi, sağda bölümler ================= */
  V.Show = class {
    constructor(it) {
      this.it = it; this.main = el('div', { class: 'sheet2' }); this.tabs = el('div', { class: 'chips' }); this.note = el('p', { class: 'note', text: S.t('Loading episodes…') }); this.at = 0;
      this.list = new S.VList({ rowH: 18.2, draw: e => this.draw(e), pick: e => S.app.play(e, this.all, this.all.indexOf(e)) });
      this.el = el('div', { class: 'page detail show' }, [this.main, el('div', { class: 'eps' }, [el('div', { class: 'chipbox' }, this.tabs), this.note, this.list.el])]); this.paint(it);
    }
    show() { S.sky.set('art'); stage(this.it); if (!this.seasons) this.load(); }
    next() { const u = S.lib.shows[this.it.id]; return u ? { ep: (this.all || []).find(e => e.id === u.ep.id) || u.ep, fresh: u.fresh, go: true } : this.all ? { ep: this.all[0] } : null; }
    paint(it) {
      const was = Array.from(this.main.querySelectorAll('.f')).indexOf(document.activeElement), u = this.next(), fav = S.lib.isFav(it), n = this.seasons ? S.n(this.seasons.length, '{n} season', '{n} seasons') + ', ' + S.n(this.all.length, '{n} episode', '{n} episodes') : '';
      const acts = [u ? go('main', 'play', u.go ? S.t(u.fresh ? 'Up next: {what}' : 'Resume: {what}', { what: V.epName(u.ep) }) : S.t('Play the first episode'), () => { const i = this.all.findIndex(e => e.id === u.ep.id); S.app.play(i < 0 ? u.ep : this.all[i], i < 0 ? null : this.all, Math.max(0, i)); }) : null, it.trailer ? go('', 'clip', S.t('Trailer'), () => S.link.open('https://youtu.be/' + it.trailer)) : null, go('', fav ? 'hearted' : 'heart', S.t(fav ? 'In your favourites' : 'Add to favourites'), () => { S.lib.toggleFav(this.it); this.paint(this.it); })].filter(Boolean);
      this.main.textContent = ''; [el('h1', { text: it.name }), facts(it), it.plot ? el('p', { class: 'plot', text: it.plot }) : null, el('div', { class: 'gos' }, acts), line(S.t('Director'), it.director), line(S.t('Cast'), it.cast), line(S.t('Available'), n)].forEach(e => e && this.main.appendChild(e));
      if (was >= 0) S.focus(this.main.querySelectorAll('.f')[Math.min(was, acts.length - 1)]);
    }
    async load() {
      this.note.hidden = false; this.note.textContent = S.t('Loading episodes…');
      try {
        const [d, s] = await Promise.all([S.app.source.details(this.it).catch(() => this.it), S.app.source.episodes(this.it)]); this.it = d; this.seasons = s.filter(x => x.items.length); this.all = this.seasons.reduce((a, x) => a.concat(x.items), []);
        if (!this.all.length) { this.seasons = null; throw new Error(S.t('No episodes were found for this series.')); }
        this.note.hidden = true; this.tabs.textContent = ''; this.seasons.forEach((x, i) => this.tabs.appendChild(S.btn('chip', x.name, () => this.season(i)))); const u = this.next().ep, at = Math.max(0, this.seasons.findIndex(x => x.items.some(e => e.id === u.id)));
        this.paint(d); this.season(at, this.seasons[at].items.findIndex(e => e.id === u.id)); if (S.app.detail === this) { stage(d); if (!this.el.contains(document.activeElement)) this.enter(); }
      } catch (e) { this.seasons = null; this.note.hidden = false; this.note.textContent = e.message; }
    }
    season(i, e) { this.at = i; Array.from(this.tabs.children).forEach((c, n) => c.classList.toggle('here', n === i)); const c = this.tabs.children[i]; this.tabs.style.transform = 'translateX(' + -Math.max(0, Math.min(c.offsetLeft - innerWidth * .15, this.tabs.scrollWidth - this.tabs.parentNode.clientWidth)) + 'px)'; this.list.set(this.seasons[i].items, Math.max(0, e || 0)); }
    draw(e) { return V.epCard(e); }
    update() { if (!this.seasons) return; const u = this.next().ep, at = this.seasons.findIndex(s => s.items.some(e => e.id === u.id)), had = this.list.has(); this.paint(this.it); if (at >= 0) this.season(at, this.seasons[at].items.findIndex(e => e.id === u.id)); if (had) this.list.focus(); }
    enter() { return S.focus(this.main.querySelector('.f')); }
    key(k) {
      const act = document.activeElement; if (k === 'back') return 'close';
      if (this.tabs.contains(act)) { if (k === 'down' || k === 'ok') return this.list.focus(); if (k === 'left' && this.at === 0) return this.enter(); if (k === 'left' || k === 'right') { const n = Math.max(0, Math.min(this.seasons.length - 1, this.at + (k === 'left' ? -1 : 1))); if (n !== this.at) this.season(n); S.focus(this.tabs.children[n]); } return; }
      if (this.list.has()) { if (k === 'ok') return act.run(); if (k === 'left') return this.enter(); if (!this.list.key(k) && k === 'up') S.focus(this.tabs.children[this.at]); return; }
      if (k === 'ok') return act.run ? act.run() : this.enter(); if (k === 'right' || k === 'down') { const l = Array.from(this.main.querySelectorAll('.f')), n = l[l.indexOf(act) + 1]; if (n) return S.focus(n); return this.seasons && this.list.focus(); } if (k === 'left' || k === 'up') { const l = Array.from(this.main.querySelectorAll('.f')); S.focus(l[Math.max(0, l.indexOf(act) - 1)]); }
    }
  };
})();
