'use strict';
/* Ortak parçalar ve bölüm ekranları. Her ekran: el, show(), hide(), enter(), key(k) → 'nav' üst menüye çıkar. */
(function () {
  const el = S.el, V = S.views = {};
  const clockOf = t => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  const deg = n => (Math.round(n) === 0 ? 0 : Math.round(n)) + '°';
  const hours = m => (m >= 60 ? Math.floor(m / 60) + ' sa ' : '') + (m % 60 ? m % 60 + ' dk' : '');
  const go = (cls, icon, text, run) => S.btn('go ' + (cls || ''), [icon ? S.icon(icon) : null, el('span', { text })], run);
  const plain = u => { const s = u.replace(/^https?:\/\/(www\.)?/, ''); try { return decodeURI(s); } catch (e) { return s; } };
  const later = (o, k, ms, f) => { clearTimeout(o[k]); o[k] = setTimeout(f, ms); };

  function qr(text) {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(), m = 3, c = el('canvas', { width: (n + m * 2) * 8, height: (n + m * 2) * 8, role: 'img', 'aria-label': 'Telefonla okutulacak karekod' }), g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#10204a';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) g.fillRect((x + m) * 8, (y + m) * 8, 8, 8);
    return c;
  }
  const bar = part => { const i = el('i'); i.style.width = Math.min(100, part * 100) + '%'; return el('div', { class: 'prog' }, i); };
  const seen = it => { const w = S.lib.progress[it.id]; return w && w.dur ? w.pos / w.dur : 0; };

  V.h = { clockOf, hours, go, bar, seen, later };

  /* ---- Kartlar ---- */
  V.poster = (it, cap) => { const p = seen(it); return S.btn('card poster', [el('div', { class: 'face' }, [el('b', { text: it.name }), S.img(S.pic(it.logo, 'w342'), ''), p ? bar(p) : null]), typeof cap === 'string' ? el('div', { class: 'cap', text: cap }) : null], null, { 'aria-label': it.name }); };
  /* En sık düzen 9 sütun (17,2rem kutu, 2,4rem aralık). Uygulama azaldıkça kutular büyür, araları açılır; genişlik hep dolar. */
  V.settle = n => { const rows = n <= 7 ? 1 : n <= 18 ? 2 : 3, cols = Math.max(5, Math.ceil(n / rows)), least = cols >= 9 ? 2.4 : 2.4 + (9 - cols) * .8, w = Math.min(rows > 1 ? 21.4 : 24, (174 - (cols - 1) * least) / cols); return { cols, w, gap: (174 - cols * w) / (cols - 1) }; };
  /* small: dar kutuda küçük görsel yeter; TV'nin çözmesi yedi kat kolay */
  V.wide = (it, sub, part, small, tag) => S.btn('card wide', [el('div', { class: 'face' }, [S.img(S.pic(it.back || it.logo, small ? 'w300' : 'w780'), ''), tag ? el('em', { class: 'tag', text: tag }) : null, el('div', { class: 'plate' }, [el('b', { text: it.name }), sub ? el('small', { text: sub }) : null]), part ? bar(part) : null])], null, { 'aria-label': it.name + (tag ? ', ' + tag : '') + (sub ? ', ' + sub : '') });
  V.channel = it => S.btn('card chan', [el('div', { class: 'face glass' }, [S.mark(it)]), el('div', { class: 'cap', text: it.name })], null, { 'aria-label': it.name });

  /* Telefondan IPTV girişi: karekod telefonda doğrudan IPTV sayfasını açar. */
  const step = (n, icon, t) => el('li', {}, [el('i', { text: n }), S.icon(icon), el('span', { text: t })]);
  function needList() {
    const a = S.link.address('iptv');
    return el('div', { class: 'need glass' }, [a ? qr(a) : null, el('div', {}, [el('h1', { text: 'IPTV bilgilerini telefondan gir' }), a ? el('ol', { class: 'steps' }, [step(1, 'qr', 'Telefonun kamerasıyla karekodu okut'), step(2, 'user', 'Sunucu, kullanıcı adı ve şifreni ya da M3U adresini yaz'), step(3, 'live', 'Kanallar burada kendiliğinden açılır')]) : el('p', { text: S.link.problem || 'Telefon bağlantısı hazırlanıyor…' })])]);
  }

  /* ================= Vitrin: seçili uygulamanın yenileri tam ekran kayar ================= */
  class Promo {
    /* turn(açık): ekranı havadan vitrine ya da geri çevirir */
    constructor(turn) { this.el = el('div', { class: 'vitrin' }); this.turn = turn; this.sig = this.on = ''; this.i = this.run = 0; }
    /* Kutular arasında gezerken üst yarı olduğu gibi kalır; kutuda durulunca ve yeni görsel hazır olunca bir kez değişir.
       (Her adımda hava gidip gelince ekran titriyordu.) */
    set(app) {
      const list = app && app.key ? S.latest.of(app.key) : [], sig = list.length ? app.key + ':' + list.map(x => x.id).join() : ''; if (sig === this.sig) return;
      this.halt(); this.sig = sig; this.list = list; this.app = app && app.key; this.w = setTimeout(() => (list.length ? this.go(sig === this.on ? this.i : 0) : this.clear()), 600);
    }
    async go(i) {
      const it = this.list[i], run = this.run, [pic, title] = await Promise.all([S.latest.picture(it), S.latest.title(it)]); if (run !== this.run) return;
      await S.sky.warm(pic, pic !== it.po); if (run !== this.run) return;
      this.i = i; this.on = this.sig; this.turn(true); S.sky.art(pic, pic !== it.po, it.po); this.el.textContent = ''; this.el.className = 'vitrin on'; void this.el.offsetWidth;
      const when = it.d ? new Date(it.d + 'T12:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) : '';
      [el('p', { class: 'where' }, [S.icon('glass'), el('span', { text: it.d ? S.apps.where(this.app) + ' yeni bölüm' : 'Telefondan gönderdiğin video' })]), el('h1', { text: title }),
        el('p', { class: 'facts' }, [it.s && it.s < 100 ? it.s + '. sezon' + (it.n ? ' ' + it.n + '. bölüm' : '') : '', when].concat(it.g).filter(Boolean).map(t => el('span', { text: t }))),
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
      const rows = [{ id: 'apps', w, gap, h: w * .61, cap: 4.3, cols, x: Math.max(0, same), items: apps, card: a => S.btn('card app', [S.apps.logo(a, w), el('div', { class: 'cap', text: a.name })], null, { 'aria-label': a.name }), pick: a => { this.fresh = true; S.apps.used(a); return a.key === 'web' ? S.app.open(new V.Web(a)) : a.key === 'home' ? S.app.samsung() : a.key === 'xb' && !a.id ? S.app.open(new V.Xbox()) : S.app.launch(a.id, a.name); } }];
      if (!src) rows.push({ id: 'need', title: 'IPTV', icon: 'live', w: 104, h: 17, items: [0], card: () => S.btn('card invite', el('div', { class: 'face glass' }, [S.icon('phone'), el('div', {}, [el('b', { text: 'IPTV bilgilerini telefondan gir' }), el('small', { text: 'Karekodu okut, sunucu, kullanıcı adı ve şifreni telefonda yaz.' })])])), pick: () => S.app.open(new V.Need()) });
      if (src && rec.length) rows.push({ id: 'rec', title: 'Son izlenen kanallar', icon: 'clock', w: 27, h: 15, cap: 5, items: rec, card: V.channel, pick: (c, i) => play(c, rec.slice(), i) });
      const nu = src ? S.fresh.row() : []; if (nu.length) rows.push({ id: 'nu', title: 'Yeni bölümler', icon: 'series', w: 41, h: 23, items: nu, card: r => V.wide(r.show, S.fresh.says(r), 0, false, 'Yeni'), pick: r => S.fresh.pick(r) });
      if (src && on.length) rows.push({ id: 'go', title: 'İzlemeye devam et', icon: 'play', w: 41, h: 23, items: on, tag: on.map(g => (g.u ? S.fresh.of(g.u.show.id).length : 0)).join(), card: g => (g.u ? V.wide(g.u.show, V.epName(g.u.ep, g.u.fresh), seen(g.u.ep), false, S.fresh.of(g.u.show.id).length ? 'Yeni bölüm' : '') : V.wide(g.w.item, S.time(g.w.dur - g.w.pos) + ' kaldı', g.w.pos / g.w.dur)), pick: g => (g.u ? V.playShow(g.u) : play(g.w.item)) });
      if (src) {
        rows.push({ id: 'ns', title: 'Son eklenen diziler', icon: 'series', w: 41, h: 23, load: () => src.newest('series'), card: s => V.wide(s, s.genre || s.year || ''), pick: s => S.app.open(new V.Show(s)) });
        rows.push({ id: 'nf', title: 'Son eklenen filmler', icon: 'vod', w: 20, h: 30, load: () => src.newest('vod'), card: V.poster, pick: f => S.app.open(new V.Film(f)) });
      }
      if (src && favs.length) rows.push({ id: 'fav', title: 'Favori kanallar', icon: 'heart', w: 27, h: 15, cap: 5, items: favs, card: V.channel, pick: (c, i) => play(c, favs, i) });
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
      const W = S.weather, d = W.data, sig = [d && d.at, new Date().getHours(), W.phase(), W.sky()].join(); if (this.wxSig === sig) return; this.wxSig = sig; this.wx.textContent = '';
      if (!d) { this.wx.appendChild(el('div', { class: 'now' }, [el('h1', { text: W.place }), el('p', { text: 'Hava durumu alınıyor…' })])); return; }
      const next = W.next(26), n = d.now, today = d.days.find(x => Math.abs(x.at - Date.now()) < 12.5 * 3600e3) || d.days[0], tom = d.days[d.days.indexOf(today) + 1] || today;
      const wet = next.slice(0, 14).find(h => h.rain >= 50), sun = [['rise', today.rise, 'Gün doğumu'], ['set', today.set, 'Gün batımı'], ['rise', tom.rise, 'Gün doğumu']].find(x => x[1] > Date.now()) || ['rise', tom.rise, 'Gün doğumu'];
      const fact = (icon, name, val) => el('div', { class: 'fact' }, [S.icon(icon), el('div', {}, [el('b', { text: val }), el('small', { text: name })])]);
      this.wx.appendChild(dusk());
      this.wx.appendChild(el('div', { class: 'now' }, [
        el('div', { class: 'big' }, [S.wicon(n.code, n.day), el('span', { class: 'deg', text: deg(n.t) }), el('div', { class: 'say' }, [el('h1', { text: W.place }), el('p', { text: W.label(n.code) }), el('p', { class: 'range' }, [S.icon('up'), el('span', { text: deg(today.max) }), S.icon('down'), el('span', { text: deg(today.min) })])])]),
        el('div', { class: 'factrow' }, [fact('thermo', 'Hissedilen', deg(n.feels)), fact('wind', 'Rüzgâr', Math.round(n.wind) + ' km/sa'), fact('drop', 'Nem', '%' + n.hum), wet ? fact('umbrella', W.kind(wet.code) === 'snow' ? 'Kar bekleniyor' : 'Yağış bekleniyor', clockOf(wet.at)) : fact(sun[0], sun[2], clockOf(sun[1]))]),
        el('div', { class: 'hours glass' }, next.filter((h, i) => i % 3 === 0).slice(0, 8).map((h, i) => el('div', { class: 'hour' + (i ? '' : ' first') }, [el('small', { text: i ? clockOf(h.at) : 'Şimdi' }), S.wicon(i ? h.code : n.code, i ? h.day : n.day), el('b', { text: deg(i ? h.t : n.t) }), el('em', { text: h.rain >= 20 ? '%' + h.rain : '' })])))
      ]));
      const lo = Math.min.apply(null, d.days.map(x => x.min)), hi = Math.max.apply(null, d.days.map(x => x.max)), span = Math.max(4, hi - lo);
      this.wx.appendChild(el('div', { class: 'week glass' }, d.days.map(x => {
        const fill = el('i'); fill.style.cssText = 'left:' + (x.min - lo) / span * 100 + '%;right:' + (hi - x.max) / span * 100 + '%;background:linear-gradient(90deg,' + W.color(x.min) + ',' + W.color((x.min + x.max) / 2) + ',' + W.color(x.max) + ')';
        return el('div', { class: 'day' + (x === today ? ' today' : '') }, [el('b', { text: x === today ? 'Bugün' : new Date(x.at).toLocaleDateString('tr-TR', { weekday: 'long' }) }), S.wicon(x.code, true), el('em', { text: x.rain >= 20 ? '%' + x.rain : '' }), el('span', { class: 'lo', text: deg(x.min) }), el('div', { class: 'span' }, fill), el('span', { class: 'hi', text: deg(x.max) })]);
      })));
    }
    enter() { return this.rows.focus(); }
    key(k) { if (k === 'back') { if (this.rows.at > 0) { this.rows.at = 0; return this.rows.focus(); } return 'nav'; } if (!this.rows.key(k) && k === 'up') return 'nav'; }
  };

  /* ================= İnternet: önce karekod, isteyen linki burada yazar ================= */
  V.Web = class {
    constructor(app) {
      this.app = app; this.el = el('div', { class: 'page detail web' });
      this.input = el('input', { class: 'f ask', type: 'text', placeholder: 'Adres ya da aranacak bir şey yaz', 'aria-label': 'Adres' });
    }
    show() { S.sky.set('town'); this.update(); }
    update() {
      const a = S.link.address(), was = Array.from(this.el.querySelectorAll('.f')).indexOf(document.activeElement), sites = S.link.links.filter(l => l.kind !== 'youtube').slice(0, 5); this.el.textContent = '';
      this.box = el('div', { class: 'askbox glass' }, [S.icon('link'), this.input, go('main', 'send', 'Aç', () => this.open())]); this.box.hidden = !this.typing;
      this.el.appendChild(el('div', { class: 'pair glass' }, [a ? qr(a) : null, el('div', {}, [el('h1', { text: 'Linki telefonundan gönder' }), el('p', { text: a ? 'Karekodu okut, linki yapıştır. Sayfa burada, TV’nin tarayıcısında açılır.' : S.link.problem || 'Telefon bağlantısı hazırlanıyor…' }), el('div', { class: 'gos' }, [go('', 'keyboard', 'Linki burada yaz', () => this.type()), go('', 'globe', 'Tarayıcıyı aç', () => S.app.launch(this.app.id, 'Tarayıcı'))])])]));
      this.el.appendChild(this.box);
      if (sites.length) this.el.appendChild(el('div', { class: 'list glass' }, [V.head('clock', 'Son açılanlar')].concat(sites.map(l => V.row(l.kind === 'search' ? 'search' : l.kind === 'video' ? 'play' : 'globe', l.title || plain(l.url), clockOf(l.at), () => S.link.open(l.kind === 'search' ? l.title : l.url))))));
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

  /* ================= Arama: kanal, film ve dizi bir arada ================= */
  V.Search = class {
    constructor() {
      this.input = el('input', { class: 'f ask', type: 'text', placeholder: 'Kanal, film ya da dizi ara', 'aria-label': 'Ara' });
      /* TV klavyesi son kelimeyi kimi zaman "input" demeden bırakıyor: kapanınca da bakılır. */
      this.input.oninput = this.input.onchange = this.input.onblur = () => later(this, 't', 450, () => this.typed());
      this.note = el('p', { class: 'note', text: '' }); this.rows = new S.Rows({ gap: 2.6 });
      this.el = el('div', { class: 'page search' }, [el('div', { class: 'askbox glass' }, [S.icon('search'), this.input]), this.note, this.rows.el]); this.hint();
    }
    hint() { this.note.textContent = 'Telefonunla eşleştirdiysen Kumanda sayfasına yazdığın metin de burada aranır.'; this.note.hidden = false; }
    show() { S.sky.set('live'); }
    typed() { if (this.input.value !== this.last) this.find(this.input.value); }
    async find(q) {
      const run = this.run = (this.run || 0) + 1, src = S.app.source, bad = []; this.last = q; if (!S.fold(q).trim()) { this.rows.set([]); return this.hint(); }
      const tell = () => { if (run !== this.run || this.rows.rows.length) return; this.note.hidden = false; this.note.textContent = bad.length ? 'Liste şu an yüklenemedi. Yeniden denemek için Tamam’a bas.' : '“' + q + '” için sonuç yok.'; if (bad.length) this.last = null; };
      const get = k => src.find(k, q, 60).catch(() => new Promise(r => setTimeout(r, 1500)).then(() => src.find(k, q, 60))).catch(e => { console.warn(e); bad.push(k); return []; });
      this.note.hidden = true; this.rows.onEmpty = tell; let live = [];
      const rows = [{ id: 'v' + run, icon: 'vod', title: 'Filmler', w: 20, h: 30, load: () => get('vod'), card: V.poster, pick: it => S.app.open(new V.Film(it)) },
        { id: 's' + run, icon: 'series', title: 'Diziler', w: 41, h: 23, load: () => get('series'), card: s => V.wide(s, s.genre || ''), pick: it => S.app.open(new V.Show(it)) },
        { id: 'l' + run, icon: 'live', title: 'Kanallar', w: 27, h: 15, cap: 5, load: () => get('live').then(l => (live = l)), card: V.channel, pick: (c, i) => S.app.play(c, live, i) }];
      this.rows.set(rows); await Promise.all(this.rows.rows.map(r => r.busy)); if (run === this.run && !this.rows.rows.length) tell();
    }
    text(t) { this.input.value = t; this.input.blur(); this.find(t).then(() => { if (S.app.page === this) { S.app.zone = 'page'; this.rows.focus(); } }); }
    enter() { return this.rows.rows.length && this.inRows ? this.rows.focus() : S.focus(this.input); }
    key(k) {
      const act = document.activeElement;
      if (act === this.input) {
        if (k === 'up' || k === 'back') { act.blur(); return 'nav'; }
        if (k === 'down' || k === 'ok') { if (this.rows.rows.length) { act.blur(); this.inRows = true; return this.rows.focus(); } return this.last !== act.value ? this.find(act.value) : null; }
        return false;
      }
      if (k === 'back') { this.inRows = false; return S.focus(this.input); }
      if (!this.rows.key(k) && k === 'up') { this.inRows = false; S.focus(this.input); }
    }
  };

  /* ================= Xbox: HDMI'daki konsol; uygulamasıysa Samsung ekranından bir kez açılınca tanınır ================= */
  V.Xbox = class {
    constructor() { this.el = el('div', { class: 'page detail xbox' }); this.plugs = []; this.first = true; this.heard = () => this.look(); }
    show() { S.sky.set('town'); this.update(); this.look(); if (this.port && this.now() === this.port) this.go(this.port); const tz = window.tizen; if (tz && !this.ear) try { this.ear = tz.systeminfo.addPropertyValueChangeListener('VIDEOSOURCE', this.heard); } catch (e) { /* bildirmiyorsa elle seçilir */ } }
    ports() { const tz = window.tizen; return new Promise(ok => { try { tz.systeminfo.getPropertyValue('VIDEOSOURCE', v => ok({ on: Array.from(v.connected).filter(s => s.type === 'HDMI'), all: Array.from(v.connected).concat(Array.from(v.disconnected)).filter(s => s.type === 'HDMI') }), () => ok(null)); } catch (e) { ok(null); } }); }
    look() { this.ports().then(p => { if (!p) return; const named = p.on.find(s => /xbox/i.test(s.editName || '')); if (named) S.db.set('xboxPort', named.number); this.got(p.on.map(s => s.number)); }); }
    /* Konsolun girişi adından öğrenilir; bilinmiyorsa TV'nin en son kullandığı giriş başa gelir. */
    get port() { return S.db.get('xboxPort', 0); }
    now() { try { const s = window.tizen.tvwindow.getSource('MAIN'); return s.type === 'HDMI' ? s.number : 0; } catch (e) { return 0; } }
    order() { const last = this.port || this.now(); return [1, 2, 3, 4].sort((a, b) => (b === last) - (a === last) || a - b); }
    /* Girişi biliniyorsa konsol kapalıyken de açılır: TV girişi seçince konsolu uyandırıyor. */
    got(l) {
      const first = this.first, fresh = l.filter(n => !this.plugs.includes(n)); this.plugs = l; this.first = false; if (S.app.detail !== this) return; this.update(); if (this.on) return;
      const n = first ? this.port || (l.length === 1 ? l[0] : 0) : fresh.includes(this.port) ? this.port : !this.port && fresh.length === 1 ? fresh[0] : 0; if (n) this.go(n);
    }
    /* Giriş, görüntü gizliyken seçilir ve görüntü biraz sonra istenir: açıkken seçmek ya da seçer seçmez göstermek uygulamayı düşürüyor (Tizen 6.5'te denendi).
       Zaten seçiliyse hiç dokunulmaz. TV kendi verdiği giriş nesnesini istiyor. */
    async go(n) {
      const w = window.tizen && window.tizen.tvwindow, bad = e => { console.warn('HDMI', e); this.off(); S.toast('HDMI ' + n + ' açılamadı.'); }; if (!w) return bad(); if (this.on) return; this.on = n; S.player.free();
      const wait = Math.max(0, (this.rest || 0) - Date.now()), show = () => { if (this.on !== n) return; try { this.shown = true; w.show(() => { if (this.on === n) this.still(true); }, bad, ['0px', '0px', '1920px', '1080px'], 'MAIN', 'FRONT'); } catch (e) { bad(e); } };
      /* Giriş zaten seçiliyse TV'nin listesi beklenmez: uygulama yeni açıldıysa liste saniyeler sonra geliyor. */
      clearTimeout(this.t); if (this.now() === n) { this.t = setTimeout(show, wait); return; }
      const p = await this.ports(), src = p && p.all.find(s => s.number === n); if (this.on !== n) return; if (!src) return bad();
      this.t = setTimeout(() => { if (this.on !== n) return; try { w.setSource(src, () => { this.t = setTimeout(show, 700); }, bad, 'MAIN'); } catch (e) { bad(e); } }, wait);
      if (!p.on.some(s => s.number === n)) S.toast('Konsol uyandırılıyor. Açılmazsa kolunun Xbox tuşuna bas; çıkmak için Geri.', 7000);
    }
    /* Konsol ekrandayken arkada hiçbir şey çizilmez: yağmur saniyede 30 kez, Nevzat da göz kırptıkça TV'ye yeni kare hazırlatıyordu. TV'nin ekran koruyucusu da susar. */
    still(on) {
      const c = document.body.classList; if (on === !!this.quiet) return; this.quiet = on;
      if (on) this.spot = Array.from(this.el.querySelectorAll('.f')).indexOf(document.activeElement); c.toggle('playing', on); S.sky.paint();
      try { const a = webapis.appcommon, s = a.AppCommonScreenSaverState; a.setScreenSaver(on ? s.SCREEN_SAVER_OFF : s.SCREEN_SAVER_ON); } catch (e) { /* TV dışında yok */ }
      if (!on && S.app.detail === this) S.focus(this.el.querySelectorAll('.f')[Math.max(0, this.spot)] || this.el.querySelector('.f'));
    }
    off() { const w = window.tizen && window.tizen.tvwindow; clearTimeout(this.t); this.still(false); this.on = 0; this.rest = Date.now() + 1500; if (this.shown && w) try { w.hide(() => {}, () => {}, 'MAIN'); } catch (e) { /* zaten kapalı */ } this.shown = false; }
    learn() { S.apps.hunt = Date.now() + 10 * 60000; S.app.samsung(); }
    update() {
      const was = Array.from(this.el.querySelectorAll('.f')).indexOf(document.activeElement); this.el.textContent = '';
      this.el.appendChild(el('div', { class: 'pair glass' }, [S.apps.logo({ name: 'Xbox', icon: 'logo/xbox.jpg' }, 34), el('div', {}, [el('h1', { text: 'Xbox' }), el('p', { text: this.plugs.length ? 'Konsolun takılı olduğu girişi seç. Geri tuşu seni buraya getirir.' : 'Konsolun kapalı görünüyor. Aç; görüntüsü gelince burada kendiliğinden açılır. İstersen takılı olduğu girişi elle seç.' }),
        el('div', { class: 'gos' }, (this.plugs.length ? this.plugs : this.order()).map((n, i) => go(i ? '' : 'main', 'play', 'HDMI ' + n, () => this.go(n))).concat([go('', 'home', 'Samsung ekranından aç', () => this.learn())])), el('p', { class: 'fine', text: 'Xbox’ı konsolsuz, uygulama olarak kullanıyorsan Samsung ekranından bir kez aç. Bu kutu sonra onu doğrudan açar.' })])]));
      if (was >= 0) S.focus(this.el.querySelectorAll('.f')[was] || this.el.querySelector('.f'));
    }
    end() { this.off(); if (this.ear !== undefined) try { window.tizen.systeminfo.removePropertyValueChangeListener(this.ear); } catch (e) { /* zaten yok */ } this.ear = undefined; }
    enter() { return S.focus(this.el.querySelector('.f')); }
    key(k) { if (this.on) { if (k === 'back') this.off(); return; } if (k === 'back') return 'close'; if (k === 'ok') return document.activeElement.run && document.activeElement.run(); S.move(this.el, k); }
  };

  /* ================= Telefon ================= */
  V.Phone = class {
    constructor() { this.el = el('div', { class: 'page phone' }); }
    show() { S.sky.set('town'); this.update(); }
    update() {
      const was = Array.from(this.el.querySelectorAll('.f')).indexOf(document.activeElement), a = S.link.address(), links = S.link.links.slice(0, 6), can = (i, t) => el('li', {}, [S.icon(i), el('span', { text: t })]); this.el.textContent = '';
      this.el.appendChild(el('div', { class: 'pair glass' }, [a ? qr(a) : null, el('div', {}, [el('h1', { text: 'Telefonunu bağla' }), a ? el('ul', { class: 'can' }, [can('send', 'Link gönder, burada açılsın'), can('user', 'IPTV bilgilerini telefonda yaz'), can('remote', 'Kumanda, klavye ve fare olarak kullan'), can('sub', 'Filme altyazı dosyası gönder')]) : el('p', { text: S.link.problem || 'Telefon bağlantısı hazırlanıyor…' }), el('p', { class: 'fine' }, 'Telefon ve TV aynı Wi-Fi’da olmalı.')])]));
      const box = el('div', { class: 'list glass' }, [V.head('clock', 'Son gönderilenler')]);
      if (!links.length) box.appendChild(el('p', { text: 'Gönderdiğin linkler burada durur, istediğinde yeniden açarsın.' }));
      links.forEach(l => box.appendChild(V.row(l.kind === 'youtube' || l.kind === 'video' ? 'play' : l.kind === 'search' ? 'search' : 'globe', l.title || plain(l.url), clockOf(l.at), () => S.link.open(l.kind === 'search' ? l.title : l.url))));
      if (links.length) box.appendChild(V.row('trash', 'Hepsini temizle', '', () => { S.link.clear(); }));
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
      const was = Array.from(this.el.querySelectorAll('.f')).indexOf(document.activeElement), langs = [['tur', 'Türkçe'], ['eng', 'İngilizce'], ['', 'Kapalı']], auds = [['', 'Yayınınki'], ['tur', 'Türkçe'], ['eng', 'İngilizce']], fx = [['auto', 'Otomatik'], ['full', 'Tam'], ['lite', 'Hafif']];
      const cyc = (icon, name, l, k, then) => V.row(icon, name, (l.find(x => x[0] === S.prefs[k]) || l[0])[1], () => { S.setPref(k, l[(l.findIndex(x => x[0] === S.prefs[k]) + 1) % l.length][0]); if (then) then(); this.update(); });
      const pl = S.app.playlist, a = S.link.address('iptv'); this.el.textContent = '';
      this.el.appendChild(el('div', { class: 'list glass' }, [V.head('play', 'Oynatma'), cyc('sub', 'Otomatik açılan altyazı', langs, 'subLang'), cyc('audio', 'Tercih edilen ses dili', auds, 'audioLang'), V.head('home', 'Home tuşu'), cyc('home', 'Home tuşu', [['on', 'NvzTV’yi açar'], ['off', 'Samsung ekranını açar']], 'home', () => S.link.home(S.prefs.home === 'on')), V.head('size', 'Görünüm'), cyc('glass', 'Cam ve hareket efektleri', fx, 'fx', () => S.app.fx()), cyc('moon', 'Nevzat’lı bekleme ekranında gece modu', [['auto', 'Hava kararınca'], ['on', 'Her zaman'], ['off', 'Kapalı']], 'night'), el('p', { text: 'Menüler takılırsa Hafif’i seç.' }), el('p', { class: 'credit', text: 'Hava durumu Open-Meteo.com, yeni bölümler TVmaze.com' })]));
      const drop = V.row('trash', this.sure ? 'Kaldırmak için bir daha bas' : 'Listeyi kaldır', '', () => { if (!this.sure) { this.sure = true; later(this, 't', 4000, () => { this.sure = false; if (S.app.page === this) this.update(); }); return this.update(); } this.sure = false; clearTimeout(this.t); S.app.setPlaylist(null, true); S.link.savePlaylist(null); S.toast('Liste kaldırıldı.'); });
      this.el.appendChild(el('div', { class: 'list glass' }, [V.head('live', 'IPTV listesi'), el('div', { class: 'mini' }, [a ? qr(a) : null, el('div', {}, [el('b', { text: pl ? pl.name : 'Henüz liste yok' }), el('p', { text: (pl ? 'Değiştirmek için' : 'Eklemek için') + ' karekodu okut; sunucu, kullanıcı adı ve şifreyi telefonda yaz.' })])])].concat(pl ? [V.row('refresh', 'Kanalları yenile', '', () => { S.app.setPlaylist(pl, true); S.toast('Liste yenileniyor.'); }), drop] : [])));
      if (was >= 0) S.focus(this.el.querySelectorAll('.f')[Math.min(was, this.el.querySelectorAll('.f').length - 1)]);
    }
    enter() { return S.focus(this.el.querySelector('.f')); }
    key(k) { if (k === 'back') return 'nav'; if (k === 'ok') return document.activeElement.run && document.activeElement.run(); if (!S.move(this.el, k) && k === 'up') return 'nav'; }
  };

  /* ================= Güç ve uyku ================= */
  V.Power = class {
    constructor() { this.el = el('div', { class: 'page setup power' }); }
    show() { S.sky.set('live'); this.update(); }
    update() {
      const was = Array.from(this.el.querySelectorAll('.f')).indexOf(document.activeElement), left = S.app.sleepLeft(), z = [[15, '15 dk'], [30, '30 dk'], [45, '45 dk'], [60, '1 saat'], [90, '1,5 saat'], [120, '2 saat']]; this.el.textContent = '';
      this.el.appendChild(el('div', { class: 'list glass' }, [V.head('moon', 'Uyku zamanlayıcısı'), el('p', { text: left ? 'TV ' + left + ' sonra kapanacak.' : 'Süreyi seç, dolunca TV kapansın.' }), el('div', { class: 'gos' }, z.map(([m, t]) => S.btn('go', [S.icon('clock'), el('span', { text: t })], () => S.app.sleep(m))).concat(left ? [S.btn('go', [S.icon('trash'), el('span', { text: 'Zamanlayıcıyı kapat' })], () => S.app.sleep(0))] : []))]));
      const sure = (id, icon, t, ask, run) => V.row(icon, this.sure === id ? ask : t, '', () => { clearTimeout(this.t); if (this.sure === id) { this.sure = null; this.update(); return run(); } this.sure = id; later(this, 't', 4000, () => { this.sure = null; if (S.app.page === this) this.update(); }); this.update(); });
      this.el.appendChild(el('div', { class: 'list glass' }, [V.head('power', 'Güç'), V.row('refresh', 'NvzTV’yi yeniden başlat', '', () => S.app.relaunch()), V.row('power', 'TV’yi kapat', '', () => S.app.power('off')), sure('restart', 'restart', 'TV’yi yeniden başlat', 'Yeniden başlatmak için bir daha bas', () => S.app.power('restart')), S.link.info && !S.link.info.paired ? el('p', { text: 'TV ilk seferde izin sorar, “İzin ver”i seç.' }) : null]));
      if (was >= 0) S.focus(this.el.querySelectorAll('.f')[Math.min(was, this.el.querySelectorAll('.f').length - 1)]);
    }
    enter() { return S.focus(this.el.querySelector('.f')); }
    key(k) { if (k === 'back') return 'nav'; if (k === 'ok') return document.activeElement.run && document.activeElement.run(); if (!S.move(this.el, k) && k === 'up') return 'nav'; }
  };

  /* Liste yokken Canlı TV, Filmler, Diziler ve Arama yerine; ana ekrandaki karttan da açılır */
  V.Need = class { constructor() { this.el = el('div', { class: 'page' }); } show() { S.sky.set('town'); this.update(); } update() { this.el.textContent = ''; this.el.appendChild(needList()); } enter() { return false; } key(k) { return S.app.detail !== this ? 'nav' : k === 'back' || k === 'ok' ? 'close' : undefined; } };
})();
