'use strict';
/* Ortak parçalar ve bölüm ekranları. Her ekran: el, show(), hide(), enter(), key(k) → 'nav' üst menüye çıkar. */
(function () {
  const el = S.el, V = S.views = {};
  const clockOf = t => S.hm(t);
  const hours = m => [m >= 60 ? S.t('{n} h', { n: Math.floor(m / 60) }) : '', m % 60 ? S.t('{n} min', { n: m % 60 }) : ''].filter(Boolean).join(' ');
  const go = (cls, icon, text, run) => S.btn('go ' + (cls || ''), [icon ? S.icon(icon) : null, el('span', { text })], run);
  const plain = u => { const s = u.replace(/^https?:\/\/(www\.)?/, ''); try { return decodeURI(s); } catch (e) { return s; } };
  const later = (o, k, ms, f) => { clearTimeout(o[k]); o[k] = setTimeout(f, ms); };

  function qr(text) {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(), m = 3, c = el('canvas', { width: (n + m * 2) * 8, height: (n + m * 2) * 8, role: 'img', 'aria-label': S.t('QR code to scan with your phone') }), g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#10204a';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + m) * 8, (y + m) * 8, 8, 8);
    return c;
  }
  const bar = part => { const i = el('i'); i.style.width = Math.min(100, part * 100) + '%'; return el('div', { class: 'prog' }, i); };
  const seen = it => { const w = S.lib.progress[it.id]; return w && w.dur ? w.pos / w.dur : 0; };

  V.h = { clockOf, hours, go, bar, seen, later };

  /* ---- Kartlar ---- */
  V.poster = (it, cap) => { const p = seen(it); return S.btn('card poster', [el('div', { class: 'face' }, [el('b', { text: it.name }), S.img(S.pic(it.logo, 'w342'), ''), it.trailer ? el('em', { class: 'clip' }, [S.icon('clip'), el('span', { text: S.t('Trailer') })]) : null, it.q ? el('em', { class: 'ql', text: it.q }) : null, p ? bar(p) : null]), typeof cap === 'string' ? el('div', { class: 'cap', text: cap }) : null], null, { 'aria-label': it.name + (it.q ? ', ' + it.q : '') + (it.trailer ? ', ' + S.t('Trailer') : '') }); };
  /* En sık düzen 9 sütun (17,2rem kutu, 2,4rem aralık). Uygulama azaldıkça kutular büyür, araları açılır; genişlik hep dolar. */
  V.settle = n => { const rows = n <= 7 ? 1 : n <= 18 ? 2 : 3, cols = Math.max(5, Math.ceil(n / rows)), least = cols >= 9 ? 2.4 : 2.4 + (9 - cols) * .8, w = Math.min(rows > 1 ? 21.4 : 24, (174 - (cols - 1) * least) / cols); return { cols, w, gap: (174 - cols * w) / (cols - 1) }; };
  /* small: dar kutuda küçük görsel yeter; TV'nin çözmesi yedi kat kolay */
  V.wide = (it, sub, part, small, tag) => S.btn('card wide', [el('div', { class: 'face' }, [S.img(S.pic(it.back || it.logo, small ? 'w300' : 'w780'), ''), tag ? el('em', { class: 'tag', text: tag }) : null, it.q ? el('em', { class: 'ql', text: it.q }) : null, el('div', { class: 'plate' }, [el('b', { text: it.name }), sub ? el('small', { text: sub }) : null]), part ? bar(part) : null])], null, { 'aria-label': it.name + (tag ? ', ' + tag : '') + (it.q ? ', ' + it.q : '') + (sub ? ', ' + sub : '') });
  V.channel = (it, sub) => S.btn('card chan', [el('div', { class: 'face glass' }, [S.mark(it)]), el('div', { class: 'cap', text: it.name }), sub ? el('div', { class: 'sub', text: sub }) : null], null, { 'aria-label': it.name + (sub ? ', ' + sub : '') });

  /* Telefondan IPTV girişi: karekod telefonda doğrudan IPTV sayfasını açar. */
  const step = (n, icon, t) => el('li', {}, [el('i', { text: n }), S.icon(icon), el('span', { text: t })]);
  function needList() {
    const a = S.link.address('iptv');
    return el('div', { class: 'need glass' }, [a ? qr(a) : null, el('div', {}, [el('h1', { text: S.t('Enter your IPTV details on your phone') }), a ? el('ol', { class: 'steps' }, [step(1, 'qr', S.t('Scan the QR code with your phone camera')), step(2, 'lock', S.t('The first time, enter the code that appears here')), step(3, 'user', S.t('Type your server, username and password, or an M3U link')), step(4, 'live', S.t('Your channels appear here on their own'))]) : el('p', { text: S.link.problem || S.t('Getting the phone link ready…') })])]);
  }

  /* ================= Vitrin: seçili uygulamanın yenileri tam ekran kayar ================= */
  class Promo {
    /* turn(açık): ekranı havadan vitrine ya da geri çevirir */
    constructor(turn) { this.el = el('div', { class: 'vitrin' }); this.turn = turn; this.sig = this.on = ''; this.i = this.run = 0; }
    /* Kutular arasında gezerken üst yarı olduğu gibi kalır; kutuda durulunca ve yeni görsel hazır olunca bir kez değişir.
       (Her adımda hava gidip gelince ekran titriyordu.) */
    set(app) {
      const list = app && !app.kind ? S.latest.of(app) : [], sig = list.length ? app.id + ':' + list.map(x => x.id).join() : ''; if (sig === this.sig) return;
      this.halt(); this.sig = sig; this.list = list; this.app = app; this.w = setTimeout(() => (list.length ? this.go(sig === this.on ? this.i : 0) : this.clear()), 600);
    }
    async go(i) {
      const it = this.list[i], run = this.run, [pic, title] = await Promise.all([S.latest.picture(it), S.latest.title(it)]); if (run !== this.run) return;
      await S.sky.warm(pic, pic !== it.po); if (run !== this.run) return;
      this.i = i; this.on = this.sig; this.turn(true); S.sky.art(pic, pic !== it.po, it.po); this.el.textContent = ''; this.el.className = 'vitrin on'; void this.el.offsetWidth;
      const when = it.d ? S.date(it.d + 'T12:00', { day: 'numeric', month: 'long' }) : '';
      [el('p', { class: 'where' }, [S.icon('glass'), el('span', { text: it.d ? S.t('New episode on {app}', { app: this.app.name }) : S.t('A video you sent from your phone') })]), el('h1', { text: title }),
        el('p', { class: 'facts' }, [it.s && it.s < 100 ? (it.n ? S.t('Season {s} episode {e}', { s: it.s, e: it.n }) : S.t('Season {n}', { n: it.s })) : '', when].concat(it.g.map(S.genre)).filter(Boolean).map(t => el('span', { text: t }))),
        this.list.length > 1 ? el('div', { class: 'ticks' }, this.list.map((x, n) => el('i', { class: n < i ? 'done' : n === i ? 'now' : '' }, el('b')))) : null].forEach(e => e && this.el.appendChild(e));
      if (this.list.length > 1) { later(this, 'n', 1500, () => { if (run !== this.run) return; const nx = this.list[(i + 1) % this.list.length]; S.latest.picture(nx).then(u => { if (run === this.run) S.sky.warm(u, u !== nx.po); }); }); this.t = setTimeout(() => { if (document.hidden || S.player.active) return this.t = setTimeout(() => this.go(i), 4000); this.go((i + 1) % this.list.length); }, 7000); }
    }
    halt() { ['t', 'w', 'n'].forEach(k => clearTimeout(this[k])); this.run++; }
    clear() { this.stop(); S.sky.art(null); this.turn(false); }
    stop() { this.halt(); this.sig = this.on = ''; this.el.className = 'vitrin'; }
  }

  /* Hava panelinin yumuşak zemini: küçük çizilir, ekranda büyütülür. */
  function dusk() {
    const c = el('canvas', { class: 'dusk' }), v = n => getComputedStyle(document.body).getPropertyValue(n).trim(); c.width = 236; c.height = 100;
    const g = c.getContext('2d'), ry = Math.SQRT2 * .54 * 100, wide = .62 * 236 / (.54 * 100), f = g.createRadialGradient(0, 0, 0, 0, 0, ry);
    f.addColorStop(0, v('--v2') || 'rgba(6, 12, 48, .6)'); f.addColorStop(.68, v('--v0') || 'rgba(6, 12, 48, 0)');
    g.translate(.38 * 236, 46); g.scale(wide, 1); g.fillStyle = f; g.fillRect(-236, -100, 472, 200); return c;
  }

  /* ================= Uygulamalar: hava, uygulamalar ve kaldığın yerler ================= */
  V.Apps = class {
    constructor() {
      this.wx = el('div', { class: 'wx' }); this.promo = new Promo(on => this.mark(false, on));
      this.rows = new S.Rows({ gap: 2.4, onFocus: (it, r) => this.place(it, r) });
      this.el = el('div', { class: 'page apps' }, [this.wx, this.promo.el, this.rows.el]);
      S.weather.on(() => { this.weather(); if (S.app.page === this) this.mark(this.rows.at > 0, !!this.promo.on); }); S.apps.on(() => this.again()); S.latest.on(() => { if (S.app.page === this && this.rows.has() && this.rows.row.id === 'apps') this.place(this.rows.item, this.rows.row); });
    }
    show() { S.sky.set('home'); this.weather(); this.fill(this.rows.rows.length > 0); this.mark(this.rows.at > 0, false); }
    hide() { this.promo.stop(); document.body.classList.remove('wxon'); }
    /* Büyük hava durumu görünürken üst menüdeki küçük özet saklanır. */
    mark(deep, lit) { this.el.classList.toggle('deep', deep); this.el.classList.toggle('lit', lit); S.sky.el.classList.toggle('deep', deep); document.body.classList.toggle('wxon', !deep && !lit && !!S.weather.data); }
    top() { this.rows.at = 0; this.fresh = true; this.fill(true); this.mark(false, false); }
    again() { if (S.app.page === this) this.fill(true); }
    update() { this.fill(true); }
    blur() { this.promo.stop(); this.mark(this.rows.at > 0, false); S.sky.art(null); }
    fill(keep) {
      const had = this.rows.has(), up = S.lib.upNext(), films = S.lib.watching('vod'), favs = S.lib.favs.filter(f => f.kind === 'live'), rec = S.lib.recent, play = S.app.play.bind(S.app), src = S.app.source;
      const on = [].concat(up.map(u => ({ at: u.at, u })), films.map(w => ({ at: w.at, w }))).sort((a, b) => b.at - a.at).slice(0, 12);
      /* Bütün uygulamalar tek ekranda, satırlar dengeli dolar. Üç satırda hava durumu kısalır. */
      const apps = S.apps.list, { cols, w, gap } = V.settle(apps.length), was = this.rows.rows[0], cur = was && was.items && was.items[was.x], same = cur && !this.fresh ? apps.findIndex(a => a.id === cur.id) : 0; this.fresh = false;
      this.el.classList.toggle('slim', apps.length > cols * 2);
      const rows = [{ id: 'apps', w, gap, h: w * .61, cap: 4.3, cols, x: Math.max(0, same), items: apps, card: a => S.btn('card app', [S.apps.logo(a, w), el('div', { class: 'cap', text: a.name })], null, { 'aria-label': a.name }), pick: a => { this.fresh = true; S.apps.used(a); return a.kind === 'web' ? S.app.open(new V.Web(a)) : a.kind === 'home' ? S.app.samsung() : a.kind === 'hdmi' ? S.app.open(new V.Plug(a.port)) : S.app.launch(a.id, a.name); } }];
      if (!src) rows.push({ id: 'need', title: 'IPTV', icon: 'live', w: 104, h: 17, items: [0], card: () => S.btn('card invite', el('div', { class: 'face glass' }, [S.icon('phone'), el('div', {}, [el('b', { text: S.t('Enter your IPTV details on your phone') }), el('small', { text: S.t('Scan the QR code and type your server, username and password on the phone.') })])])), pick: () => S.app.open(new V.Need()) });
      if (src && rec.length) rows.push({ id: 'rec', title: S.t('Recent channels'), icon: 'clock', w: 27, h: 15, cap: 5, items: rec, card: V.channel, pick: (c, i) => play(c, rec.slice(), i) });
      const nu = src ? S.fresh.row() : []; if (nu.length) rows.push({ id: 'nu', title: S.t('New episodes'), icon: 'series', w: 41, h: 23, items: nu, card: r => V.wide(r.show, S.fresh.says(r), 0, false, S.t('New|badge')), pick: r => S.fresh.pick(r) });
      if (src && on.length) rows.push({ id: 'go', title: S.t('Continue watching'), icon: 'play', w: 41, h: 23, items: on, tag: on.map(g => (g.u ? S.fresh.of(g.u.show.id).length : 0)).join(), card: g => (g.u ? V.wide(g.u.show, V.epName(g.u.ep, g.u.fresh), seen(g.u.ep), false, S.fresh.of(g.u.show.id).length ? S.t('New episode') : '') : V.wide(g.w.item, S.t('{time} left', { time: S.time(g.w.dur - g.w.pos) }), g.w.pos / g.w.dur)), pick: g => (g.u ? V.playShow(g.u) : play(g.w.item)) });
      if (src) {
        rows.push({ id: 'ns', title: S.t('Recently added series'), icon: 'series', w: 41, h: 23, load: () => src.newest('series'), card: s => V.wide(s, S.genres(s.genre) || s.year || ''), pick: s => S.app.open(new V.Show(s)) });
        rows.push({ id: 'nf', title: S.t('Recently added movies'), icon: 'vod', w: 20, h: 30, load: () => src.newest('vod'), card: V.poster, pick: f => S.app.open(new V.Film(f)) });
      }
      if (src && favs.length) rows.push({ id: 'fav', title: S.t('Favourite channels'), icon: 'heart', w: 27, h: 15, cap: 5, items: favs, card: V.channel, pick: (c, i) => play(c, favs, i) });
      this.rows.set(rows, keep); if (keep && had) this.rows.focus();
    }
    /* Uygulamada yenileri, film ve dizide o yapımın görselini arkaya al. */
    place(it, r) {
      const deep = this.rows.at > 0;
      if (!deep) { this.promo.set(it); this.mark(false, !!this.promo.on); if (!this.promo.on) S.sky.art(null); return; }
      this.promo.stop(); this.mark(true, false);
      const t = r.id === 'nu' ? it.show : r.id === 'go' ? (it.u ? it.u.show : it.w.item) : r.id === 'ns' || r.id === 'nf' ? it : null;
      later(this, 't', 300, () => { if (S.app.page === this && this.rows.at > 0) t ? S.sky.art(t.back ? S.pic(t.back, 'w1280') : S.pic(t.logo, 'w500'), !!t.back, S.pic(t.logo, 'w500')) : S.sky.art(null); });
    }
    weather() {
      const W = S.weather, d = W.data, sig = [W.place, d && d.at, new Date().getHours(), W.phase(), W.sky()].join(); if (this.wxSig === sig) return; this.wxSig = sig; this.wx.textContent = '';
      if (!d) { this.wx.appendChild(el('div', { class: 'now' }, [el('h1', { text: W.place || S.t('Weather') }), el('p', { text: W.spot ? S.t('Loading the weather…') : S.t('Pick your city in Settings.') })])); return; }
      this.wx.appendChild(dusk()); W.panel().forEach(x => this.wx.appendChild(x));
    }
    enter() { return this.rows.focus(); }
    key(k) { if (k === 'back') { if (this.rows.at > 0) { this.rows.at = 0; return this.rows.focus(); } return 'nav'; } if (!this.rows.key(k) && k === 'up') return 'nav'; }
  };

  /* ================= İnternet: önce karekod, isteyen linki burada yazar ================= */
  V.Web = class {
    constructor(app) {
      this.app = app; this.el = el('div', { class: 'page detail web' });
      this.input = el('input', { class: 'f ask', type: 'text', placeholder: S.t('Type an address or something to search for'), 'aria-label': S.t('Address') });
    }
    show() { S.sky.set('town'); this.update(); }
    update() {
      const a = S.link.address(), was = Array.from(this.el.querySelectorAll('.f')).indexOf(document.activeElement), sites = S.link.links.filter(l => l.kind !== 'youtube').slice(0, 5); this.el.textContent = '';
      this.box = el('div', { class: 'askbox glass' }, [S.icon('link'), this.input, go('main', 'send', S.t('Open|verb'), () => this.open())]); this.box.hidden = !this.typing;
      this.el.appendChild(el('div', { class: 'pair glass' }, [a ? qr(a) : null, el('div', {}, [el('h1', { text: S.t('Send the link from your phone') }), el('p', { text: a ? S.t('Scan the QR code and paste the link. The page opens here in the TV’s browser.') : S.link.problem || S.t('Getting the phone link ready…') }), el('div', { class: 'gos' }, [go('', 'keyboard', S.t('Type the link here'), () => this.type()), go('', 'globe', S.t('Open the browser'), () => S.app.launch(this.app.id, S.t('The browser')))])])]));
      this.el.appendChild(this.box);
      if (sites.length) this.el.appendChild(el('div', { class: 'list glass' }, [V.head('clock', S.t('Recently opened'))].concat(sites.map(l => V.row(l.kind === 'search' ? 'search' : l.kind === 'video' ? 'play' : 'globe', l.title || plain(l.url), clockOf(l.at), () => S.link.open(l.kind === 'search' ? l.title : l.url))))));
      if (was >= 0) S.focus(this.el.querySelectorAll('.f')[was] || this.el.querySelector('.f'));
    }
    type() { this.typing = true; this.box.hidden = false; S.focus(this.input); }
    open() { const t = this.input.value.trim(); if (!t) return S.focus(this.input); this.input.value = ''; S.link.open(t); }
    text(t) { this.input.value = ''; S.link.open(t); }
    enter() { return S.focus(this.el.querySelector('.f')); }
    key(k) {
      const act = document.activeElement;
      if (act === this.input) { if (k === 'ok') return this.open(); if (k === 'left' || k === 'right') { if (k === 'right' && act.selectionStart === act.value.length) { S.move(this.box, 'right'); return; } return false; } }
      if (k === 'back') return 'close'; if (k === 'ok') return act.run && act.run(); S.move(this.el, k);
    }
  };
  V.head = (icon, t) => el('h2', {}, [S.icon(icon), el('span', { text: t })]);
  V.row = (icon, t, val, run) => S.btn('row', [S.icon(icon), el('span', { class: 'rt', text: t }), val ? el('span', { class: 'val', text: val }) : null], run);

  /* ================= Arama ve süzgeç: film, dizi, kanal ================= */
  /* Arama kutusunun altında dört süzgeç (tür, kategori, puan, kalite). Yazmadan da gezilir; yazınca daha da daralır. */
  V.Search = class {
    constructor() {
      this.input = el('input', { class: 'f ask', type: 'text', placeholder: S.t('Search channels, movies and series'), 'aria-label': S.t('Search') });
      /* TV klavyesi son kelimeyi kimi zaman "input" demeden bırakıyor: kapanınca da bakılır. */
      this.input.oninput = this.input.onchange = this.input.onblur = () => later(this, 't', 220, () => this.typed());
      this.pick = this.none(); this.cats = {}; this.quals = {}; this.got = {};
      this.defs = [
        { key: 'tur', label: () => S.t('Type|filter'), opts: () => [['all', S.t('All')], ['vod', S.t('Movies')], ['series', S.t('Series')], ['live', S.t('Live TV')]] },
        { key: 'kat', label: () => S.t('Category'), opts: () => [['', S.t('All')]].concat(this.names().map(n => [n, n])) },
        { key: 'min', label: () => S.t('Rating'), opts: () => [[0, S.t('All')]].concat([6, 7, 8, 9].map(n => [n, S.num(n) + '+'])) },
        { key: 'kal', label: () => S.t('Quality'), opts: () => [['', S.t('All')]].concat(this.qvals().map(q => [q, q])) },
        { key: 'sir', label: () => S.t('Sort'), opts: () => this.sorts() }
      ];
      this.chips = this.defs.map((d, i) => S.btn('fchip', [el('span', { class: 'lbl', text: d.label() }), el('span', { class: 'val' }), el('span', { class: 'car' })], () => this.open(i)));
      this.clear = S.btn('fclear', [el('span', { text: S.t('Clear|filter') }), el('span', { class: 'x', text: '✕' })], () => this.wipe());
      this.bar = el('div', { class: 'fbar' }, this.chips.concat(this.clear));
      this.drop = el('div', { class: 'drop' }); this.drop.hidden = true; this.openAt = -1;
      this.info = el('div', { class: 'info' });
      this.grid = new S.VList({ cols: 8, rowH: 34.2, draw: it => this.tile(it), pick: it => this.go(it), onFocus: (it, i) => { this.about(it); if (this.more && i >= this.grid.items.length - this.grid.cols * 4) this.grow(); } });
      this.grid.el.addEventListener('focusout', e => { if (!this.grid.el.contains(e.relatedTarget)) this.tell(); });
      this.el = el('div', { class: 'page search' }, [el('div', { class: 'askbox glass' }, [S.icon('search'), this.input]), this.bar, this.info, this.drop, this.grid.el]);
      this.paint(); this.tell();
    }
    /* Sayfa boş durmaz: hiçbir şey yazılmadan yeni eklenenler görünür. Üst menüde hızla geçilirken liste istenmez. */
    show() { S.sky.set('live'); if (this.last === undefined) later(this, 't', 500, () => { if (S.app.page === this) this.query(); }); }
    none() { return { tur: 'all', kat: '', min: 0, kal: '', sir: '' }; }
    /* '' kendiliğinden: yazı varken en iyi eşleşme, yokken yeni eklenenler. Kanalda sağlayıcının sırası geçerli. */
    sorts() { return [['', S.t(this.words ? 'Best match' : 'Recently added')]].concat(this.words ? [['fresh', S.t('Recently added')]] : [], [['best', S.t('Highest rated')], ['year', S.t('Newest releases')], ['name', S.t('By name')]]); }
    get words() { return this.input.value.trim(); }
    active() { return Object.keys(this.pick).some(k => this.pick[k] !== this.none()[k]); }
    /* Kategori ve kalite seçenekleri bu türlerden toplanır; yazılan sözcük ayrıca kanallarda da aranır. */
    scope() { return this.pick.tur === 'all' ? ['vod', 'series'] : [this.pick.tur]; }
    kinds() { return this.pick.tur === 'all' && this.words ? ['vod', 'series', 'live'] : this.scope(); }
    names() { return Array.from(new Set([].concat(...this.scope().map(k => (this.cats[k] || []).map(c => c.name))))).sort((a, b) => a.localeCompare(b)); }
    qvals() { return Array.from(new Set([].concat(...this.scope().map(k => this.quals[k] || [])))); }
    /* null: kategori seçilmedi. Boş dizi: seçilen kategori bu türde yok. */
    catIds(kind) { return this.pick.kat ? (this.cats[kind] || []).filter(c => c.name === this.pick.kat).map(c => c.id) : null; }
    /* Tür başına kategoriler ve kaliteler. Okunamayan tür saklanmaz, sonraki açılışta yeniden istenir. */
    ensure(ks) { return Promise.all(ks.map(k => this.got[k] || (this.got[k] = Promise.resolve(S.app.source).then(src => Promise.all([src.cats(k), src.quals(k)])).then(r => { this.cats[k] = r[0]; this.quals[k] = r[1]; }).catch(e => { console.warn(e); delete this.got[k]; })))); }
    paint() {
      if (!this.words && this.pick.sir === 'fresh') this.pick.sir = ''; this.chips[2].hidden = this.chips[4].hidden = this.pick.tur === 'live'; // kanalın puanı ve yılı yok
      this.chips.forEach((c, i) => { const d = this.defs[i], v = this.pick[d.key], opts = d.opts(), hit = opts.find(o => o[0] === v); c.classList.toggle('set', v !== opts[0][0]); c.querySelector('.val').textContent = hit ? hit[1] : v; });
      this.clear.hidden = !this.active() && !this.words;
    }

    /* Süzgeçlerle afişler arasındaki satır: gezerken seçili yapımın tam adı ve nereden geldiği, yoksa sonuç sayısı ya da durum. */
    tell() {
      const text = this.words, n = this.total || 0, say = this.busy ? S.t('Loading…') : this.bad && !n ? S.t('The list could not be loaded. Press OK to try again.') : n ? S.n(n, '{n} result', '{n} results') : this.last === undefined ? '' : text ? S.t('No results for “{q}”.', { q: text }) : S.t('Nothing matches these filters.');
      this.info.textContent = ''; this.info.appendChild(el('span', { class: 'say', text: say })); if (!text && S.link && !this.active()) this.info.appendChild(el('span', { class: 'from', text: S.t('If your phone is paired, text you type on its Remote page is searched here too.') }));
    }
    about(it) {
      const facts = [it.year, it.rating ? '★ ' + S.num(it.rating) : '', it.q, S.genres(it.genre), it.trailer ? S.t('Trailer') : ''].filter(Boolean).join(' · '), from = this.where(it);
      this.info.textContent = ''; [el('b', { text: it.name }), facts ? el('span', { class: 'facts', text: facts }) : null, from ? el('span', { class: 'from' }, [S.icon('folder'), el('span', { text: from })]) : null].forEach(e => e && this.info.appendChild(e));
    }
    folder(it) { const l = (this.cats[it.kind] || []).filter(c => (it.cats || []).includes(c.id)); return (l.find(c => c.name === this.pick.kat) || l[0] || {}).name || ''; }
    where(it) { return [(S.app.playlist || {}).name, this.folder(it)].filter(Boolean).join('  ›  '); }

    async open(i) {
      this.openAt = i; const d = this.defs[i], ks = this.scope();
      if ((d.key === 'kat' || d.key === 'kal') && !ks.every(k => this.cats[k])) { this.drop.hidden = false; this.drop.textContent = ''; this.drop.appendChild(el('div', { class: 'opt dim', text: S.t('Loading…') })); this.place(i); await this.ensure(ks); if (this.openAt !== i) return; }
      const cur = this.pick[d.key]; this.drop.textContent = ''; this.drop.hidden = false;
      d.opts().forEach(([val, label]) => { const on = val === cur; this.drop.appendChild(S.btn('opt' + (on ? ' on' : ''), [el('span', { text: label }), on ? S.icon('check') : null], () => this.choose(d.key, val))); });
      this.place(i); this.step(this.drop.querySelector('.opt.on') || this.drop.firstChild);
    }
    place(i) { this.info.hidden = true; this.drop.style.left = (this.bar.offsetLeft + this.chips[i].offsetLeft) + 'px'; }
    /* Uzun menü ekrana sığmaz: odaktaki seçenek hep görünür kalsın. */
    step(o) { S.focus(o); this.drop.scrollTop = o.offsetTop - (this.drop.clientHeight - o.offsetHeight) / 2; return true; }
    choose(key, val) {
      this.pick[key] = val;
      if (key === 'tur') { if (!this.names().includes(this.pick.kat)) this.pick.kat = ''; if (!this.qvals().includes(this.pick.kal)) this.pick.kal = ''; if (val === 'live') { this.pick.min = 0; this.pick.sir = ''; } } // yeni türde olmayan seçim kalmasın
      this.shut(); this.query();
    }
    shut() { this.drop.hidden = true; this.info.hidden = false; this.drop.textContent = ''; const c = this.chips[this.openAt]; this.openAt = -1; if (c) S.focus(c); }
    wipe() { this.pick = this.none(); this.input.value = ''; this.inGrid = false; S.focus(this.input); return this.query(); }

    typed() { if (this.input.value !== this.last) this.query(); }
    /* Önce listedeki adlar ve daha önce öğrenilenler (hemen), sonra Vikipedi'nin önerdiği öteki adlar (yarım saniye sonra, yazı duruldu ise).
       Kullanıcı sonuçlara inmişse ekran değişmez. Hiçbir şey çıkmadıysa ters yöne, en son harf hatasına bakılır. */
    async query() {
      const run = this.run = (this.run || 0) + 1, text = this.words, ks = this.kinds(), on = () => run === this.run, sum = l => l.reduce((n, p) => n + p.total, 0), wait = ms => new Promise(r => setTimeout(r, ms));
      this.last = this.input.value; this.size = 240; this.loose = this.bad = this.more = false; this.also = text ? S.aliasNow(text) : []; this.paint();
      if (!S.app.source) { this.busy = false; this.total = 0; this.grid.set([]); return this.tell(); }
      this.busy = true; if (!this.grid.items.length) this.tell(); const names = this.ensure(ks); // klasör adları sonuçları bekletmesin
      let parts = await this.fetch(ks); if (!on()) return;
      const far = text && ks[0] !== 'live', put = p => { parts = p; this.lay(ks, p); }; this.busy = !!far && !sum(parts); put(parts);
      names.then(() => { if (on() && this.grid.has()) this.about(this.grid.items[this.grid.at]); });
      if (!far && (!text || sum(parts))) return;
      const free = () => on() && !this.grid.has(), more = async back => { const l = await S.alias(text, back).catch(() => []); if (!free() || !l.length) return; this.also = back ? this.also.concat(l) : l; const p = await this.fetch(ks); if (free() && sum(p)) put(p); };
      if (far) { await wait(300); if (!on()) return; await more(); if (free() && !sum(parts)) await more(true); }
      if (free() && !sum(parts)) { this.loose = true; const p = await this.fetch(ks); if (free()) put(p); }
      if (on() && this.busy) { this.busy = false; this.tell(); }
    }
    fetch(ks) {
      const src = S.app.source, none = { items: [], total: 0 }, o = { min: this.pick.min, q: this.pick.kal || null, text: this.words || null, also: this.also, loose: this.loose, sort: this.pick.sir || null, n: this.size };
      return Promise.all(ks.map(k => { const cats = this.catIds(k); return cats && !cats.length ? none : Promise.resolve().then(() => src.sift(k, Object.assign({ cats }, o))).catch(e => { console.warn(e); this.bad = true; return none; }); }));
    }
    /* Film ve dizi tek sırada, seçilen düzende. Adı yazılanla başlayan kanallar en üstte bir sıra, kalanı en sonda. */
    merge(ks, parts) {
      this.total = parts.reduce((n, p) => n + p.total, 0); if (ks[0] === 'live') { this.more = parts[0].total > parts[0].items.length; return parts[0].items; }
      const by = { match: (a, b) => b.rank - a.rank, fresh: (a, b) => (b.added || 0) - (a.added || 0), best: (a, b) => (b.rating || 0) - (a.rating || 0) || (b.added || 0) - (a.added || 0), year: (a, b) => (b.year || 0) - (a.year || 0) || (b.added || 0) - (a.added || 0), name: (a, b) => a.name.localeCompare(b.name) }[this.pick.sir || (this.words ? 'match' : 'fresh')];
      const live = parts[2] || { items: [], total: 0 }, lead = this.pick.sir ? [] : live.items.filter(i => i.rank >= 600).slice(0, 8); let all = parts[0].items.concat(parts[1] ? parts[1].items : []).sort(by).slice(0, this.size);
      if (this.words && !this.pick.sir) { const m = new Map(); all.forEach(i => { const k = i.kind + S.fold(i.name) + (i.year || ''); if (m.has(k)) m.get(k).push(i); else m.set(k, [i]); }); all = [].concat(...m.values()); } // 4K ve HD kopyalar yan yana
      const left = parts[0].total + (parts[1] ? parts[1].total : 0) > all.length; this.more = left || live.total > live.items.length;
      return lead.concat(all, left ? [] : live.items.filter(i => !lead.includes(i)));
    }
    lay(ks, parts) {
      const had = this.grid.has(), live = ks[0] === 'live', turn = this.mixed === live; this.mixed = !live; this.grid.cols = live ? 6 : 8; this.grid.rowH = live ? 22 : 34.2;
      const l = this.merge(ks, parts), was = this.grid.items; if (turn || l.length !== was.length || l.some((x, i) => x.id !== was[i].id)) this.grid.set(l, 0); this.tell();
      if (had && !this.grid.focus(0)) { this.inGrid = false; S.focus(this.chips[0]); } // yenilenen liste odağı düşürmesin
    }
    /* Sona yaklaşınca gerisi gelir: sıranın başı değişmediği için kartlar yerinde kalır. */
    async grow() {
      if (this.growing) return; this.growing = true; const run = this.run, ks = this.kinds(); this.size *= 2;
      const parts = await this.fetch(ks); this.growing = false; if (run !== this.run) return;
      this.grid.items = this.merge(ks, parts); this.grid.draw_();
    }
    tile(it) {
      if (it.kind === 'live') { const c = V.channel(it); if (this.mixed) c.classList.add('tall'); return c; }
      return V.poster(it, [it.kind === 'series' && this.pick.tur === 'all' ? S.t('Series|one') : '', it.year, it.rating ? '★ ' + S.num(it.rating) : ''].filter(Boolean).join(' · '));
    }
    go(it) { this.inGrid = true; if (it.kind === 'live') { const l = this.grid.items.filter(x => x.kind === 'live'); return S.app.play(it, l, l.indexOf(it)); } return S.app.open(it.kind === 'series' ? new V.Show(it) : new V.Film(it)); }
    /* Telefondan gelen yazı: odak süzgeçte bekler, sonuçlar gelince ilk karta iner. Öteki adlar en çok 1,5 sn beklenir; bu arada kumandaya basan kullanıcı yerinden oynatılmaz. */
    text(t) {
      if (!this.drop.hidden) this.shut(); this.input.value = t; this.inGrid = false; const at = this.chips[0]; S.focus(at);
      Promise.race([this.query(), new Promise(r => setTimeout(r, 1500))]).then(() => { if (S.app.page === this && !S.app.detail && this.input.value === t && this.drop.hidden && document.activeElement === at) this.down(); });
    }
    down() { return this.grid.items.length ? (this.inGrid = this.grid.focus(0)) : false; }
    /* Filmden ya da kanaldan dönünce kaldığı kartta durur; arama kutusuna gitse TV klavyesi açılırdı. */
    enter() { return this.inGrid && this.grid.items.length ? this.grid.focus() : S.focus(this.input); }
    key(k) {
      const act = document.activeElement, up = e => { this.inGrid = false; return S.focus(e); };
      if (!this.drop.hidden) {
        const opts = Array.from(this.drop.children), i = opts.indexOf(act);
        if (k === 'up' || k === 'down') { const o = i < 0 ? null : opts[i + (k === 'up' ? -1 : 1)]; return o ? this.step(o) : true; }
        if (k === 'ok') return i < 0 ? true : act.run();
        this.shut(); return true;
      }
      if (act === this.input) {
        if (k === 'up' || k === 'back') { act.blur(); this.inGrid = false; return 'nav'; }
        if (k === 'down' || k === 'ok') { act.blur(); if (this.bad || this.input.value !== this.last) this.query(); return up(this.chips[0]); }
        return false;
      }
      if (this.bar.contains(act)) {
        const row = this.chips.concat(this.clear).filter(c => !c.hidden), i = row.indexOf(act);
        if (k === 'left' || k === 'right') { const e = row[i + (k === 'left' ? -1 : 1)]; return e ? S.focus(e) : false; }
        if (k === 'up' || k === 'back') return S.focus(this.input);
        if (k === 'down') return this.down();
        return k === 'ok' && act.run();
      }
      if (k === 'ok') return act.run ? act.run() : this.enter();
      if (k === 'back') return up(this.chips[0]);
      if (!this.grid.key(k) && k === 'up') return up(this.chips[0]);
    }
  };

  /* ================= HDMI'daki cihaz: konsol, kutu, bilgisayar ================= */
  V.Plug = class {
    constructor(port) { this.port = port; this.el = el('div', { class: 'page detail plug' }); this.live = false; this.heard = () => this.look(); }
    show() { S.sky.set('town'); this.update(); this.look(); if (!this.back) this.go(this.port); this.back = false; const tz = window.tizen; if (tz && this.ear === undefined) try { this.ear = tz.systeminfo.addPropertyValueChangeListener('VIDEOSOURCE', this.heard); } catch (e) { /* bildirmiyorsa elle açılır */ } }
    /* Cihaz sayfa açıkken uyanırsa görüntüsü kendiliğinden gelir. */
    look() { S.plugs.ports().then(p => { if (!p || S.app.detail !== this) return; const was = this.live, first = this.seen === undefined; this.seen = 1; this.live = p.on.some(s => s.number === this.port); if (!first && this.live && !was && !this.on) this.go(this.port); else if (this.live !== was) this.update(); }); }
    now() { try { const s = window.tizen.tvwindow.getSource('MAIN'); return s.type === 'HDMI' ? s.number : 0; } catch (e) { return 0; } }
    /* Giriş, görüntü gizliyken seçilir ve görüntü biraz sonra istenir: açıkken seçmek ya da seçer seçmez göstermek uygulamayı düşürüyor (Tizen 6.5'te denendi).
       Zaten seçiliyse hiç dokunulmaz. TV kendi verdiği giriş nesnesini istiyor. */
    async go(n) {
      const w = window.tizen && window.tizen.tvwindow, bad = e => { console.warn('HDMI', e); this.off(); S.toast(S.t('{name} could not be opened.', { name: 'HDMI ' + n })); }; if (!w) return bad(); if (this.on) return; this.on = n; S.player.free();
      const wait = Math.max(0, (this.rest || 0) - Date.now()), show = () => { if (this.on !== n) return; try { this.shown = true; w.show(() => { if (this.on === n) this.still(true); }, bad, ['0px', '0px', '1920px', '1080px'], 'MAIN', 'FRONT'); } catch (e) { bad(e); } };
      /* Giriş zaten seçiliyse TV'nin listesi beklenmez: uygulama yeni açıldıysa liste saniyeler sonra geliyor. */
      clearTimeout(this.t); if (this.now() === n) { this.t = setTimeout(show, wait); return; }
      const p = await S.plugs.ports(), src = p && p.all.find(s => s.number === n); if (this.on !== n) return; if (!src) return bad();
      this.t = setTimeout(() => { if (this.on !== n) return; try { w.setSource(src, () => { this.t = setTimeout(show, 700); }, bad, 'MAIN'); } catch (e) { bad(e); } }, wait);
      if (!p.on.some(s => s.number === n)) S.toast(S.t('Waking up {name}. If nothing appears, turn it on yourself. Press Back to leave.', { name: S.plugs.name(n) }), 7000);
    }
    /* Konsol ekrandayken arkada hiçbir şey çizilmez: yağmur saniyede 30 kez, Nevzat da göz kırptıkça TV'ye yeni kare hazırlatıyordu. TV'nin ekran koruyucusu da susar. */
    still(on) {
      const c = document.body.classList; if (on === !!this.quiet) return; this.quiet = on;
      if (on) this.spot = Array.from(this.el.querySelectorAll('.f')).indexOf(document.activeElement); c.toggle('playing', on); S.sky.paint();
      try { const a = webapis.appcommon, s = a.AppCommonScreenSaverState; a.setScreenSaver(on ? s.SCREEN_SAVER_OFF : s.SCREEN_SAVER_ON); } catch (e) { /* TV dışında yok */ }
      if (!on && S.app.detail === this) S.focus(this.el.querySelectorAll('.f')[Math.max(0, this.spot)] || this.el.querySelector('.f'));
    }
    off() { const w = window.tizen && window.tizen.tvwindow; clearTimeout(this.t); this.still(false); this.on = 0; this.rest = Date.now() + 1500; if (this.shown && w) try { w.hide(() => {}, () => {}, 'MAIN'); } catch (e) { /* zaten kapalı */ } this.shown = false; }
    update() {
      if (this.typing) return; const was = Array.from(this.el.querySelectorAll('.f')).indexOf(document.activeElement), n = this.port, name = S.plugs.name(n), tile = S.plugs.tiles().find(t => t.port === n) || { name, kind: 'hdmi', port: n }; this.el.textContent = '';
      this.el.appendChild(el('div', { class: 'pair glass' }, [S.apps.logo(tile, 34), el('div', {}, [el('h1', { text: name }), el('p', { text: S.t(this.live ? 'Connected to HDMI {n}. The Back button brings you here.' : 'HDMI {n} looks switched off. When its picture arrives it opens here on its own.', { n }) }),
        el('div', { class: 'gos' }, [go('main', 'play', S.t('Open|verb'), () => this.go(n)), go('', 'keyboard', S.t('Rename'), () => this.rename()), go('', 'close', S.t('Remove from home screen'), () => { S.plugs.set(n, { off: true }); S.toast(S.t('Removed. You can bring it back in Settings, Apps.')); S.app.close(); })]), el('p', { class: 'fine', text: S.t('Give it a name such as PlayStation or Apple TV and its logo is looked up for the tile.') })])]));
      if (was >= 0) S.focus(this.el.querySelectorAll('.f')[was] || this.el.querySelector('.f'));
    }
    rename() {
      this.typing = true; this.input = el('input', { class: 'f ask', type: 'text', placeholder: S.t('Name of the device'), 'aria-label': S.t('Name of the device') }); this.input.value = (S.plugs.all[this.port] || {}).name || '';
      this.box = el('div', { class: 'askbox glass' }, [S.icon('keyboard'), this.input, go('main', 'check', S.t('Save'), () => this.save())]); this.el.appendChild(this.box); S.focus(this.input);
    }
    save() { const t = this.input.value.trim().slice(0, 40); this.typing = false; S.plugs.set(this.port, { name: t || undefined }); this.update(); this.enter(); }
    text(t) { if (this.typing) { this.input.value = t; this.save(); } }
    end() { this.off(); if (this.ear !== undefined) try { window.tizen.systeminfo.removePropertyValueChangeListener(this.ear); } catch (e) { /* zaten yok */ } this.ear = undefined; }
    enter() { return S.focus(this.el.querySelector('.f')); }
    key(k) {
      if (this.on) { if (k === 'back') this.off(); return; } const act = document.activeElement;
      if (this.typing) { if (k === 'back') { this.typing = false; this.update(); return this.enter(); } if (act !== this.input) return k === 'ok' ? act.run() : S.focus(this.input); if (k === 'ok') return this.save(); if (k === 'right' && act.selectionStart === act.value.length) return S.move(this.box, 'right'); return k === 'left' || k === 'right' ? false : undefined; }
      if (k === 'back') return 'close'; if (k === 'ok') return document.activeElement.run && document.activeElement.run(); S.move(this.el, k); }
  };

  /* ================= Telefon ================= */
  /* Eşleşmiş telefon ve bilgisayarlar: Telefon sayfasında son kullanılanlar, Ayarlar'da hepsi. */
  const paired = () => {
    const day = t => S.date(t, { day: 'numeric', month: 'long' }), when = t => (day(t) === day(Date.now()) ? S.hm(t) : day(t));
    return S.link.devices.slice().sort((a, b) => a.old - b.old || b.seen - a.seen).map(d => ({ id: d.id, old: d.old, name: d.old ? S.t('Old QR link') : d.name, at: d.seen ? when(d.seen) : '', val: d.seen ? S.t('Last used: {when}', { when: when(d.seen) }) : '' }));
  };
  const unpair = r => {
    const old = S.link.devices.some(d => d.old);
    S.sure.open({ title: S.t('Remove {name}?', { name: r.name }), text: r.old ? S.t('Phones that have not switched yet will ask for a code. An iPhone shortcut will need the new address.') : old ? S.t('To use it again, a new code is needed. The old QR link stops working too.') : S.t('To use it again, a new code is needed.'), yes: S.t('Yes, remove'), icon: 'trash', run: () => S.link.unpair(r.id) });
  };
  V.Phone = class {
    constructor() { this.el = el('div', { class: 'page phone' }); }
    show() { S.sky.set('town'); this.update(); }
    update() {
      const was = Array.from(this.el.querySelectorAll('.f')).indexOf(document.activeElement), a = S.link.address(), site = S.link.site(), host = S.link.info && S.link.info.host, links = S.link.links.slice(0, 4), devs = paired(), can = (i, t) => el('li', {}, [S.icon(i), el('span', { text: t })]); this.el.textContent = '';
      this.el.appendChild(el('div', { class: 'pair glass' }, [a ? qr(a) : null, el('div', {}, [el('h1', { text: S.t('Connect a phone or computer') }), a ? el('ul', { class: 'can' }, [can('send', S.t('Send a link and it opens here')), can('user', S.t('Type your IPTV details on the phone')), can('remote', S.t('Use it as a remote, keyboard and mouse')), can('sub', S.t('Send a subtitle file to a movie'))]) : el('p', { text: S.link.problem || S.t('Getting the phone link ready…') }), a ? el('div', { class: 'addr' }, [S.t('On a computer, open this address:'), el('b', { text: host || site.slice(7) })]) : null, el('p', { class: 'fine', text: a ? (host ? S.t('If it does not open: {address}', { address: site.slice(7) }) : S.t('It connects on the same network, with a code shown on the TV.')) : S.t('It must be on the same network as the TV.') }), a ? el('div', { class: 'gos' }, [go('', 'lock', S.t('Show a code'), () => S.link.code(true))]) : null])]));
      const box = el('div', { class: 'list glass' }, [V.head('lock', S.t('Paired devices'))]);
      if (!devs.length) box.appendChild(el('p', { text: S.t('No phone or computer is paired yet.') })); devs.slice(0, devs.length > 4 ? 3 : 4).forEach(d => box.appendChild(V.row('phone', d.name, d.at, () => unpair(d))));
      if (devs.length > 4) box.appendChild(V.row('list', S.t('All paired devices'), S.num(devs.length), () => S.app.open(new V.Devices())));
      box.appendChild(V.head('clock', S.t('Recently sent')));
      if (!links.length) box.appendChild(el('p', { text: S.t('Links you send stay here so you can open them again.') }));
      links.forEach(l => box.appendChild(V.row(l.kind === 'youtube' || l.kind === 'video' ? 'play' : l.kind === 'search' ? 'search' : 'globe', l.title || plain(l.url), clockOf(l.at), () => S.link.open(l.kind === 'search' ? l.title : l.url))));
      if (links.length) box.appendChild(V.row('trash', S.t('Clear all'), '', () => { S.link.clear(); }));
      this.el.appendChild(box);
      if (was >= 0) S.focus(this.el.querySelectorAll('.f')[Math.min(was, this.el.querySelectorAll('.f').length - 1)]) || S.app.toNav();
    }
    enter() { return S.focus(this.el.querySelector('.f')); }
    key(k) { if (k === 'back') return 'nav'; if (k === 'ok') return document.activeElement.run && document.activeElement.run(); if (!S.move(this.el, k) && k === 'up') return 'nav'; }
  };

  /* ================= Ayarlar ================= */
  V.Setup = class {
    constructor() { this.el = el('div', { class: 'page setup' }); }
    show() { S.sky.set('live'); this.update(); }
    update() {
      const was = Array.from(this.el.querySelectorAll('.f')).indexOf(document.activeElement), known = Array.from(new Set([S.lang, 'en'].concat(S.db.get('langs', [])))).filter(c => S.langName(c)).map(c => [c, S.langName(c)]), langs = known.concat([['', S.t('Off')]]), auds = [['', S.t('As broadcast')]].concat(known), fx = [['auto', S.t('Automatic')], ['full', S.t('Full')], ['lite', S.t('Light')]];
      const cyc = (icon, name, l, k, then) => { const has = S.prefs[k], at = Math.max(0, l.findIndex(x => x[0] === has || S.sameLang(x[0], has))); return V.row(icon, name, l[at][1], () => { S.setPref(k, l[(at + 1) % l.length][0]); if (then) then(); this.update(); }); };
      const pl = S.app.playlist, a = S.link.address('iptv'), sub = (cls, icon, name, val, view) => { const r = V.row(icon, name, val, () => { this.back = cls; S.app.open(view()); }); r.classList.add(cls); return r; }, own = S.LANGS[S.prefs.lang]; this.el.textContent = '';
      this.el.appendChild(el('div', { class: 'list glass' }, [V.head('play', S.t('Playback')), cyc('sub', S.t('Subtitles that turn on by themselves'), langs, 'subLang'), cyc('audio', S.t('Preferred audio language'), auds, 'audioLang'), V.head('apps', S.t('Home screen')), sub('toapps', 'apps2', S.t('Apps'), S.num(S.apps.list.length), () => new V.AppList()), cyc('home', S.t('Home button'), [['on', S.t('Opens NvzTV')], ['off', S.t('Opens the Samsung screen')]], 'home', () => S.link.home(S.prefs.home === 'on')), V.head('size', S.t('Appearance')), sub('tolang', 'globe', S.t('Language'), own ? own.name : S.t('Automatic') + ' (' + S.LANGS[S.tvLang].name + ')', () => new V.Lang()), cyc('glass', S.t('Glass and motion effects'), fx, 'fx', () => S.app.fx()), cyc('moon', S.t('Night mode of Nevzat’s screensaver'), [['auto', S.t('After sunset')], ['on', S.t('Always')], ['off', S.t('Off')]], 'night'), el('p', { text: S.t('Choose Light if the menus stutter.') })]));
      const drop = V.row('trash', S.t(this.sure ? 'Press again to remove' : 'Remove the list'), '', () => { if (!this.sure) { this.sure = true; later(this, 't', 4000, () => { this.sure = false; if (S.app.page === this) this.update(); }); return this.update(); } this.sure = false; clearTimeout(this.t); S.app.setPlaylist(null, true); S.link.savePlaylist(null); S.toast(S.t('The list was removed.')); });
      this.el.appendChild(el('div', { class: 'list glass' }, [V.head('live', S.t('IPTV list')), el('div', { class: 'mini' }, [a ? qr(a) : null, el('div', {}, [el('b', { text: pl ? pl.name : S.t('No list yet') }), el('p', { text: S.t(pl ? 'To change it, scan the QR code and type the server, username and password on your phone.' : 'To add one, scan the QR code and type the server, username and password on your phone.') })])])].concat(pl ? [V.row('refresh', S.t('Refresh the channels'), '', () => { S.app.setPlaylist(pl, true); S.toast(S.t('Refreshing the list.')); }), drop] : []).concat([V.head('thermo', S.t('Weather')), sub('tocity', 'pin', S.t('City'), S.weather.place || S.t('Not chosen'), () => new V.City()), V.head('phone', S.t('Phone and computer')), sub('todevices', 'lock', S.t('Paired devices'), S.num(S.link.devices.filter(d => !d.old).length), () => new V.Devices()), el('p', { class: 'credit', text: S.t('Weather by Open-Meteo.com, new episodes by TVmaze.com, channel logos by tv-logo/tv-logos') })])));
      if (was >= 0) S.focus(this.el.querySelectorAll('.f')[Math.min(was, this.el.querySelectorAll('.f').length - 1)]);
    }
    enter() { const c = this.back && this.el.querySelector('.' + this.back); this.back = ''; return S.focus(c || this.el.querySelector('.f')); } // açılan sayfadan dönünce aynı satıra
    key(k) { if (k === 'back') return 'nav'; if (k === 'ok') return document.activeElement.run && document.activeElement.run(); if (!S.move(this.el, k) && k === 'up') return 'nav'; }
  };

  /* ================= Hava durumunun yeri: burada ya da telefonda aranır ================= */
  V.City = class {
    constructor() {
      this.city = true; this.input = el('input', { class: 'f ask', type: 'text', placeholder: S.t('Search for a city or district'), 'aria-label': S.t('City') }); this.input.oninput = this.input.onchange = this.input.onblur = () => later(this, 't', 450, () => { if (this.input.value.trim() !== this.last) this.find(this.input.value); });
      this.head = el('div', { class: 'where' }); this.note = el('p', { class: 'note' }); this.box = el('div', { class: 'list glass' }); this.box.hidden = this.note.hidden = true;
      this.el = el('div', { class: 'page detail city' }, [this.head, el('div', { class: 'askbox glass' }, [S.icon('search'), this.input]), this.note, this.box]);
    }
    show() { S.sky.set('live'); this.update(); }
    update() {
      const a = S.link.address('weather'), now = S.weather.place; this.head.textContent = '';
      [a ? qr(a) : null, el('div', {}, [el('h1', { text: S.t('Where should the weather be for?') }), el('p', { text: (now ? S.t('Now showing {place}.', { place: now }) + ' ' : '') + S.t(a ? 'Search here with the TV keyboard, or scan the QR code and search on your phone.' : 'Search here with the TV keyboard.') })])].forEach(x => x && this.head.appendChild(x));
    }
    async find(q) {
      q = this.last = q.trim(); const run = this.run = (this.run || 0) + 1, say = t => { this.note.textContent = t; this.note.hidden = !t; }; if (q.length < 2) { this.box.hidden = true; return say(''); }
      let l; try { l = await S.weather.search(q); } catch (e) { if (run === this.run) { this.box.hidden = true; this.last = null; say(S.t('The search failed. Is the TV online?')); } return; } if (run !== this.run) return;
      say(l.length ? '' : S.t('“{q}” was not found. Try only the name of the city or district.', { q })); this.box.textContent = ''; this.box.hidden = !l.length;
      l.slice(0, 6).forEach(p => this.box.appendChild(V.row('pin', p.name, p.more, () => { S.weather.move(p); S.link.savePlace(S.weather.spot); S.app.close(); S.toast(S.t('The weather is now for {place}.', { place: p.name })); })));
    }
    text(t) { this.input.value = t; this.find(t).then(() => { if (!this.box.hidden) S.focus(this.box.querySelector('.f')); }); }
    enter() { return S.focus(this.input); }
    key(k) {
      const act = document.activeElement; if (k === 'back') return 'close';
      if (act === this.input) { if (k === 'down' || k === 'ok') { if (!this.box.hidden) return S.focus(this.box.querySelector('.f')); return k === 'ok' ? this.find(act.value) : undefined; } return k === 'left' || k === 'right' ? false : undefined; }
      if (k === 'ok') return act.run && act.run(); if (!S.move(this.box, k) && k === 'up') S.focus(this.input);
    }
  };

  /* Uzun listeli ayar sayfaları: başlık, açıklama, satırlar */
  class Pick {
    constructor(title, text) { this.list = new S.VList({ rowH: 8.2, draw: r => this.draw(r), pick: (r, i) => this.pick(r, i) }); this.el = el('div', { class: 'page detail pick' }, [el('div', { class: 'allhead' }, [el('h1', { text: title }), el('p', { text })]), this.list.el]); }
    draw(r) { return S.btn('row' + (r.on ? ' on' : ''), [S.icon('check', r.on ? '' : 'dimmed'), el('span', { class: 'rt', text: r.name }), r.val ? el('span', { class: 'val', text: r.val }) : null], null, { 'aria-label': r.name + (r.val ? ', ' + r.val : '') }); }
    show() { S.sky.set('live'); if (!this.list.items.length) { const l = this.rows(); this.list.set(l, Math.max(0, this.start ? this.start(l) : 0)); } }
    enter() { return this.list.focus(); }
    key(k) { if (k === 'back') return 'close'; if (k === 'ok') return document.activeElement.run && document.activeElement.run(); this.list.key(k); }
  }
  /* ================= Ana ekrandaki uygulamalar: TV'nin bildirdiklerinden hangileri görünsün ================= */
  V.AppList = class extends Pick {
    constructor() { super(S.t('Apps on the home screen'), S.t('This list comes from your TV. Press OK to show or hide an app.')); }
    mark(r) { r.val = r.on ? S.t('Shown') : S.t('Hidden'); return r; }
    rows() {
      const on = a => S.apps.list.some(x => x.id === a.id), apps = S.apps.all.map(a => this.mark({ id: a.id, name: a.name, on: on(a) }));
      return Object.keys(S.plugs.all).map(n => { const t = S.plugs.name(n); return this.mark({ port: n, name: 'HDMI ' + n + (t === 'HDMI ' + n ? '' : ', ' + t), on: !S.plugs.all[n].off }); }).concat(apps.filter(r => r.on), apps.filter(r => !r.on));
    }
    pick(r, i) { r.on = !r.on; this.mark(r); if (r.port) S.plugs.set(r.port, { off: !r.on }); else S.apps.choose(r.id, r.on); this.list.redraw(i); }
  };
  /* ================= Eşleşmiş telefon ve bilgisayarlar ================= */
  V.Devices = class extends Pick {
    constructor() { super(S.t('Paired devices'), S.t('Press OK on a device to remove it. It can no longer reach the TV.')); this.devices = true; }
    draw(r) { return V.row(r.id ? 'phone' : 'plus', r.name, r.val); }
    rows() { return paired().concat({ name: S.t('Show a code for a new device') }); }
    update() { const had = this.list.has(); this.list.set(this.rows(), this.list.at); if (had) this.list.focus(); }
    pick(r) { if (r.id) unpair(r); else S.link.code(true); }
  };
  /* ================= Dil ================= */
  V.Lang = class extends Pick {
    constructor() { super(S.t('Language'), S.t('NvzTV restarts when you change the language.')); }
    rows() { return [{ id: 'auto', name: S.t('Automatic'), val: S.LANGS[S.tvLang].name }].concat(Object.keys(S.LANGS).map(id => ({ id, name: S.LANGS[id].name }))).map(r => Object.assign(r, { on: r.id === S.prefs.lang })); }
    start(l) { return l.findIndex(r => r.on); }
    pick(r) { if (r.on) return S.app.close(); S.setPref('lang', r.id); S.app.relaunch(); }
  };

  /* ================= Güç ve uyku ================= */
  V.Power = class {
    constructor() { this.el = el('div', { class: 'page setup power' }); }
    show() { S.sky.set('live'); this.update(); }
    update() {
      const was = Array.from(this.el.querySelectorAll('.f')).indexOf(document.activeElement), left = S.app.sleepLeft(), z = [15, 30, 45, 60, 90, 120].map(m => [m, hours(m)]); this.el.textContent = '';
      this.el.appendChild(el('div', { class: 'list glass' }, [V.head('moon', S.t('Sleep timer')), el('p', { text: left ? S.t('The TV turns off in {time}.', { time: left }) : S.t('Pick a time and the TV turns off when it is up.') }), el('div', { class: 'gos' }, z.map(([m, t]) => S.btn('go', [S.icon('clock'), el('span', { text: t })], () => S.app.sleep(m))).concat(left ? [S.btn('go', [S.icon('trash'), el('span', { text: S.t('Cancel the timer') })], () => S.app.sleep(0))] : []))]));
      const sure = (id, icon, t, ask, run) => V.row(icon, this.sure === id ? ask : t, '', () => { clearTimeout(this.t); if (this.sure === id) { this.sure = null; this.update(); return run(); } this.sure = id; later(this, 't', 4000, () => { this.sure = null; if (S.app.page === this) this.update(); }); this.update(); });
      this.el.appendChild(el('div', { class: 'list glass' }, [V.head('power', S.t('Power')), V.row('refresh', S.t('Restart NvzTV'), '', () => S.app.relaunch()), V.row('power', S.t('Turn off the TV'), '', () => S.app.power('off')), sure('restart', 'restart', S.t('Restart the TV'), S.t('Press again to restart'), () => S.app.power('restart')), S.link.info && !S.link.info.paired ? el('p', { text: S.t('The first time, the TV asks for permission. Choose “Allow”.') }) : null]));
      if (was >= 0) S.focus(this.el.querySelectorAll('.f')[Math.min(was, this.el.querySelectorAll('.f').length - 1)]);
    }
    enter() { return S.focus(this.el.querySelector('.f')); }
    key(k) { if (k === 'back') return 'nav'; if (k === 'ok') return document.activeElement.run && document.activeElement.run(); if (!S.move(this.el, k) && k === 'up') return 'nav'; }
  };

  /* Liste yokken Canlı TV, Filmler, Diziler ve Arama yerine; ana ekrandaki karttan da açılır */
  V.Need = class { constructor() { this.el = el('div', { class: 'page' }); } show() { S.sky.set('town'); this.update(); } update() { this.el.textContent = ''; this.el.appendChild(needList()); } enter() { return false; } key(k) { return S.app.detail !== this ? 'nav' : k === 'back' || k === 'ok' ? 'close' : undefined; } };
})();
