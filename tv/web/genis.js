'use strict';
/* Telefon sayfasının bilgisayardaki yüzü: TV arayüzünün gökyüzü, hava paneli ve Nevzat'ı ile. Bağlantı, gönderme, kumanda ve film kartı
   phone/index.html'de durur ve SAYFA ile gelir; burada yalnızca geniş düzen vardır. TV bu dosyayı yüklemez. */
(function () {
  const P = window.SAYFA, $ = P.$, el = S.el, W = S.weather, body = document.body, sakin = matchMedia('(prefers-reduced-motion: reduce)');
  const L = S.LANGS[P.dil] || {}; S.lang = P.dil; S.locale = P.yerel; S.texts = L.texts || {}; // dil TV'den gelir, tarayıcıdan değil
  S.app = { page: null, detail: null }; S.player = { active: false }; // cat.js'in baktığı kadarı
  const dugme = (cls, kids, run, props) => { const b = el('button', Object.assign({ type: 'button', class: 'y ' + cls }, props), kids); b.onclick = run; return b; };
  const kaydir = () => (sakin.matches ? 'auto' : 'smooth');
  /* Adresler sırayla denenir; hiçbiri açılmazsa altındaki yazı kalır. */
  const resim = (urls, yoksa) => { const l = [].concat(urls || []).filter(Boolean); if (!l.length) { if (yoksa) yoksa(); return null; } const i = el('img', { alt: '', decoding: 'async', loading: 'lazy' }); i.onerror = () => { const u = l.shift(); if (u) i.src = u; else { i.remove(); if (yoksa) yoksa(); } }; i.src = l.shift(); return i; };
  const isLink = s => /^\s*(https?:\/\/|www\.)\S+\s*$/i.test(s) || /^\s*[\w-]+(\.[\w-]+)+\/\S+\s*$/.test(s);

  /* ---- Arka plan: üstünde durulan yapımın görseli göğün yerine geçer, TV'deki gibi ---- */
  let artT, zemin = null;
  function art(url, hemen) { clearTimeout(artT); artT = setTimeout(() => { zemin = url || null; if (!body.classList.contains('over')) S.sky.art(zemin); }, hemen ? 0 : 280); }
  const bakinca = (b, url) => { if (url) b.onpointerenter = b.onfocus = () => art(url); return b; };

  /* ---- Kartlar ---- */
  const cizgi = p => { if (!p) return null; const c = el('i', { class: 'cizgi' }); c.style.setProperty('--p', p + '%'); return c; };
  const afis = x => bakinca(dugme('kart afisk', [el('span', { class: 'yuz' }, [el('b', { text: x.name }), resim(x.pic), cizgi(x.p)]), el('span', { class: 'alt', text: x.name }), x.year ? el('small', { text: String(x.year) }) : null], () => P.kartAc(x)), x.pic);
  const genis = x => bakinca(dugme('kart genisk', el('span', { class: 'yuz' }, [resim(x.pic), el('span', { class: 'levha' }, [el('b', { text: x.name }), x.sub ? el('small', { text: String(x.sub) }) : null]), cizgi(x.p), x.nu ? el('em', { class: 'yeni', text: S.t('New|badge') }) : null]), () => P.kartAc(x)), x.pic);
  function logo(x) {
    const k = el('span', { class: 'logo' }), harf = () => { const m = S.mono(x.name), b = el('b', { class: 'harf', text: m.t }); b.style.background = 'linear-gradient(155deg, hsl(' + m.h + ', 46%, 44%), hsl(' + (m.h + 28) % 360 + ', 52%, 27%))'; k.appendChild(b); };
    const i = resim(x.pics, harf); if (i) k.appendChild(i); return k;
  }
  const kanal = (x, cat) => dugme('kart kanal', [el('span', { class: 'yuz' }, logo(x)), el('span', { class: 'alt', text: x.name })], () => izle(x, cat));
  async function izle(x, cat) { P.say(S.t('Opening on the TV…'), false, true); const r = await P.tv('play', { kind: 'live', it: x.it, cat }); P.say(r.message, !r.ok); P.refresh(); }

  function raf(ad, simge, l, yap) {
    if (!l || !l.length) return null;
    const bant = el('div', { class: 'bant' }, l.map(yap)), git = y => () => bant.scrollBy({ left: y * bant.clientWidth * .85, behavior: kaydir() });
    const sol = dugme('ok-yan sol-ok', S.icon('left'), git(-1), { 'aria-label': S.t('Scroll back') }), sag = dugme('ok-yan sag-ok', S.icon('left'), git(1), { 'aria-label': S.t('Scroll on') });
    const bak = () => { sol.disabled = bant.scrollLeft < 8; sag.disabled = bant.scrollLeft + bant.clientWidth > bant.scrollWidth - 8; }; bant.onscroll = bak; new ResizeObserver(bak).observe(bant);
    return el('div', { class: 'raf' }, [el('h2', {}, [S.icon(simge), ad]), bant, sol, sag]);
  }
  /* TV kapalıysa ya da listesi yoksa: ne yapılacağını söyleyen kutu */
  function engel(r) {
    const kapali = r.code === 'closed';
    return el('div', { class: 'bos glass' }, [el('p', { text: kapali ? S.t('Movies, series and channels come from NvzTV on the TV, which is closed right now.') : r.message }), kapali ? dugme('dugme beyaz', [S.icon('live'), S.t('Open NvzTV on the TV')], async () => {
      P.say(S.t('Opening NvzTV…'), false, true); const w = await P.call('/api/wake', {}); P.say(w.message, !w.ok); // açılınca durum() sayfayı doldurur
    }) : dugme('dugme beyaz', [S.icon('setup'), S.t('Settings')], () => G.git('ayar'))]);
  }
  /* Sona yaklaşınca sıradaki parçayı ister. */
  const sonda = (son, iste) => new IntersectionObserver(g => { if (g[0].isIntersecting) iste(); }, { root: document.querySelector('main'), rootMargin: '900px' }).observe(son);

  /* ================= Uygulamalar: hava, tek satır, uygulamalar, raflar ================= */
  const Ana = {
    kur() {
      this.wx = el('div', { class: 'wx' }); this.uyg = el('div', { class: 'uyg' }); this.raflar = el('div'); this.raflar.onpointerleave = () => art(null); // gökyüzü geri gelir
      const g = this.giris = el('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', 'aria-label': S.t('Paste a link or search for something to watch'), placeholder: S.t('Paste a link or search for something to watch') }), b = dugme('dugme beyaz gizli', S.t('Search'), null, { type: 'submit' });
      g.oninput = () => { b.classList.toggle('gizli', !g.value.trim()); b.textContent = isLink(g.value) ? S.t('Open on the TV') : S.t('Search'); };
      const f = el('form', { class: 'satirbas glass' }, [S.icon('link'), g, b]); f.onsubmit = e => { e.preventDefault(); const t = g.value.trim(); if (!t) return; g.value = ''; g.oninput(); if (isLink(t)) P.send(t); else G.ara(t); };
      this.komut = el('div', { class: 'komut' }, f); W.on(() => this.hava());
      return el('div', { class: 'sayfa' }, [this.wx, this.komut, this.uyg, this.raflar]);
    },
    hava() {
      const d = W.data, imza = [W.place, d && d.at, new Date().getHours(), W.phase()].join(); if (this.havaImza === imza) return; this.havaImza = imza; this.wx.textContent = ''; this.wx.className = 'wx' + (d ? '' : ' yok');
      if (d) W.panel().forEach(x => this.wx.appendChild(x)); else this.wx.appendChild(el('p', { class: 'not', text: S.t('Loading the weather…') }));
    },
    goster(yeniden) { S.sky.set('home'); this.hava(); art(null, true); this.uygulamalar(); this.doldur(yeniden); },
    /* Simgeler TV'nin içinde durur, NvzTV açıkken gelir; tarayıcı onları saklar. */
    async uygulamalar() {
      const ciz = l => { const i = JSON.stringify(l.map(a => [a.id, a.name, (a.pic || '').length])); if (this.uygImza === i) return; this.uygImza = i; this.uyg.textContent = ''; l.forEach(a => this.uyg.appendChild(this.kutu(a))); };
      const eski = S.db.get('webApps', []), ad = (G.hal && G.hal.apps) || []; if (eski.length || ad.length) ciz(eski.length ? eski : ad);
      const r = await P.tv('apps'); if (r.ok && r.items.length) { S.db.set('webApps', r.items); ciz(r.items); }
    },
    kutu(a) {
      const yuz = el('span', { class: 'yuz' }, a.pic ? el('img', { alt: '', src: a.pic }) : a.kind === 'hdmi' ? S.icon('hdmi') : a.kind === 'web' ? S.icon('globe') : el('b', { text: a.name }));
      return dugme('kart', [yuz, el('span', { class: 'alt', text: a.name })], async () => { P.say(S.t('Opening on the TV…'), false, true); const r = a.kind === 'hdmi' ? await P.tv('open', { it: a.id }) : await P.call('/api/app', { id: a.id }); P.say(r.message, !r.ok); }, { 'aria-label': a.name });
    },
    async doldur(yeniden) {
      if (this.at && !yeniden && Date.now() - this.at < 20000) return; const run = this.run = (this.run || 0) + 1; if (!this.raflar.firstChild) this.raflar.appendChild(el('p', { class: 'not sonu', text: S.t('Getting it from the TV…') })); const r = await P.tv('start'); if (run !== this.run) return;
      if (!r.ok) { this.at = 0; this.raflar.textContent = ''; if (r.code !== 'key') this.raflar.appendChild(engel(r)); return; }
      const [ns, nf, tv] = await Promise.all([P.tv('newest', { kind: 'series' }), P.tv('newest', { kind: 'vod' }), P.tv('live')]); if (run !== this.run) return; this.at = Date.now(); G.liste = r;
      const l = [raf(S.t('Recent channels'), 'clock', tv.rec, x => kanal(x, 'rec')), raf(S.t('New episodes'), 'series', r.fresh, x => genis(Object.assign({ nu: 1 }, x))), raf(S.t('Continue watching'), 'play', r.go, genis), raf(S.t('Recently added series'), 'series', ns.items, genis), raf(S.t('Recently added movies'), 'vod', nf.items, afis), raf(S.t('Favourite channels'), 'heart', tv.fav, x => kanal(x, 'fav'))].filter(Boolean);
      const imza = JSON.stringify([tv.rec, r.fresh, r.go, ns.items, nf.items, tv.fav]); if (imza === this.imza) return; this.imza = imza; this.raflar.textContent = ''; l.forEach(x => this.raflar.appendChild(x));
    }
  };

  /* ---- Soldaki klasörler ---- */
  function klasorler(yer, l, secili, sec) {
    yer.textContent = ''; l.forEach(c => { const b = dugme('kls', [S.icon(c.icon || 'folder'), el('span', { text: c.name }), c.n ? el('small', { text: S.num(c.n) }) : null], () => { yer.querySelectorAll('[aria-current]').forEach(x => x.removeAttribute('aria-current')); b.setAttribute('aria-current', 'true'); document.querySelector('main').scrollTop = 0; sec(c); }, { title: c.name }); if (c.id === secili) b.setAttribute('aria-current', 'true'); yer.appendChild(b); });
  }

  /* ================= Filmler ve Diziler ================= */
  class Kitaplik {
    constructor(tur) { this.tur = tur; this.sira = 'fresh'; this.kls = ''; this.run = 0; }
    kur() {
      this.yan = el('nav', { class: 'yandaki', 'aria-label': S.t('Folders') }); this.ad = el('h1'); this.izgara = el('div', { class: 'izgara' }); this.son = el('p', { class: 'sonu' });
      const s = el('select', { 'aria-label': S.t('Sort') }, [['fresh', S.t('Recently added')], ['best', S.t('Highest rated')], ['year', S.t('Newest releases')], ['name', S.t('By name')]].map(([v, t]) => el('option', { value: v, text: t }))); s.onchange = () => { this.sira = s.value; this.yukle(); };
      this.secim = el('label', { class: 'sirala' }, [S.t('Sort'), s]); this.kutu = el('div', { class: 'iki' }, [this.yan, el('div', {}, [el('div', { class: 'basi' }, [this.ad, this.secim]), this.izgara, this.son])]); this.engel = el('div');
      sonda(this.son, () => { if (G.tab === ADRES[this.tur] && this.kls && this.at) this.devam(); }); return el('div', { class: 'sayfa' }, [this.engel, this.kutu]);
    }
    async goster(yeniden) {
      S.sky.set('home'); art(this.gorsel || null, true); if (this.hazir && !yeniden) return;
      const r = G.liste && !yeniden ? G.liste : await P.tv('start'); this.engel.textContent = ''; this.kutu.hidden = !r.ok; if (!r.ok) { if (r.code !== 'key') this.engel.appendChild(engel(r)); return; } G.liste = r; this.hazir = true;
      klasorler(this.yan, [{ id: '', name: S.t('Recently added'), icon: 'star' }].concat(r[this.tur]), this.kls, c => { this.kls = c.id; this.secili = c; this.yukle(); }); this.yukle();
    }
    /* Yeni eklenenler tek parça gelir, klasörler kaydırdıkça. */
    async yukle() {
      const run = ++this.run, c = this.secili; this.at = 0; this.toplam = 1; this.mesgul = false; this.izgara.textContent = ''; this.ad.textContent = c && c.id ? c.name : S.t('Recently added'); if (c && c.n) this.ad.appendChild(el('small', { text: S.num(c.n) })); this.secim.hidden = !this.kls; if (this.kls) return this.devam();
      this.son.textContent = S.t('Loading…'); const r = await P.tv('newest', { kind: this.tur, n: 60 }); if (run !== this.run) return; this.son.textContent = r.ok ? '' : r.message; if (r.ok) this.ekle(r.items);
    }
    ekle(l) { this.izgara.classList.toggle('genisler', this.tur === 'series' && !this.kls); l.forEach(x => this.izgara.appendChild(this.tur === 'series' && !this.kls ? genis(x) : afis(x))); if (!this.at && l[0]) { this.gorsel = l[0].pic; if (G.tab === ADRES[this.tur]) art(this.gorsel); } }
    async devam() {
      if (this.mesgul || this.at >= this.toplam) return; const run = this.run; this.mesgul = true; this.son.textContent = S.t('Loading…');
      const r = await P.tv('page', { kind: this.tur, cat: this.kls, from: this.at, n: 48, sort: this.sira }); if (run !== this.run) return; this.mesgul = false; if (!r.ok) { this.son.textContent = r.message; return; }
      this.ekle(r.items); this.at += r.items.length; this.toplam = r.items.length ? r.total : this.at; this.son.textContent = this.at ? '' : S.t('This part of the list is empty.');
    }
  }

  /* ================= Canlı TV: klasörler, kanallar, yayın akışı ================= */
  const Canli = {
    run: 0, isler: [], calisan: 0, bilgi: new Map(),
    kur() {
      this.yan = el('nav', { class: 'yandaki', 'aria-label': S.t('Folders') }); this.ad = el('h1'); this.liste = el('div'); this.son = el('p', { class: 'sonu' }); this.akis = el('aside', { class: 'akis glass', hidden: '' });
      this.kutu = el('div', { class: 'iki uc' }, [this.yan, el('div', {}, [el('div', { class: 'basi' }, this.ad), this.liste, this.son]), this.akis]); this.engel = el('div');
      sonda(this.son, () => { if (G.tab === 'canli' && this.at) this.devam(); });
      this.gorunen = new IntersectionObserver(g => g.forEach(x => { if (x.isIntersecting) { this.gorunen.unobserve(x.target); this.isler.push(x.target); this.calis(); } }), { root: document.querySelector('main') });
      return el('div', { class: 'sayfa' }, [this.engel, this.kutu]);
    },
    async goster(yeniden) {
      S.sky.set('home'); S.sky.el.classList.add('deep'); art(null, true); if (this.hazir && !yeniden) return;
      const r = await P.tv('live'); this.engel.textContent = ''; this.kutu.hidden = !r.ok; if (!r.ok) { if (r.code !== 'key') this.engel.appendChild(engel(r)); return; } this.hazir = true;
      const kendi = [['fav', S.t('Favourites'), 'heart', r.fav], ['rec', S.t('Recently watched'), 'clock', r.rec]].filter(x => x[3].length).map(([id, name, icon, l]) => ({ id, name, icon, n: l.length, l })), hepsi = kendi.concat(r.cats.map(c => Object.assign({ icon: 'live' }, c)));
      if (!hepsi.length) { this.son.textContent = S.t('This part of the list is empty.'); return; } klasorler(this.yan, hepsi, hepsi[0].id, c => this.sec(c)); this.sec(hepsi[0]);
    },
    sec(c) { this.run++; this.c = c; this.at = 0; this.toplam = 1; this.mesgul = false; this.isler = []; this.liste.textContent = ''; this.ad.textContent = c.name; this.akis.hidden = true; if (c.l) { this.ekle(c.l); this.at = this.toplam = c.l.length; this.son.textContent = ''; } else this.devam(); },
    async devam() {
      if (this.mesgul || this.at >= this.toplam || !this.c) return; const run = this.run; this.mesgul = true; this.son.textContent = S.t('Loading…'); const r = await P.tv('page', { kind: 'live', cat: this.c.id, from: this.at, n: 60 }); if (run !== this.run) return; this.mesgul = false; if (!r.ok) { this.son.textContent = r.message; return; }
      const ilk = !this.at; this.ekle(r.items); this.at += r.items.length; this.toplam = r.items.length ? r.total : this.at; this.son.textContent = this.at || !ilk ? '' : S.t('This part of the list is empty.');
    },
    ekle(l) {
      l.forEach((x, i) => {
        const alt = el('small', { class: x.epg ? '' : 'yok' }), gec = el('span', { class: 'gecti', hidden: '' }, el('i')), b = dugme('knl', [logo(x), el('div', {}, [el('b', {}, [el('span', { text: x.name }), x.q ? el('em', { text: x.q }) : null]), alt, gec])], () => izle(x, this.c.id));
        b.onpointerenter = b.onfocus = () => { clearTimeout(this.t); this.t = setTimeout(() => this.goz(x), 160); }; b.x = x; b.alt = alt; b.gec = gec; this.liste.appendChild(b); if (x.epg) this.gorunen.observe(b); if (!this.at && !i) this.goz(x);
      });
    },
    /* Yayın akışı kanal kanal sorulur: yalnızca görünen satırlar, ikişer ikişer. */
    async calis() { if (this.calisan > 1) return; this.calisan++; for (let b; (b = this.isler.shift());) { if (!b.isConnected) continue; const l = await this.sor(b.x), n = l[0]; if (n) { b.alt.textContent = n.title; b.gec.hidden = false; b.gec.firstChild.style.width = this.oran(n) + '%'; } } this.calisan--; },
    async sor(x) { if (!x.epg) return []; const v = this.bilgi.get(x.it); if (v && Date.now() - v.at < 120e3) return v.l.filter(e => e.end > Date.now()); const r = await P.tv('now', { it: x.it }), l = (r.ok && r.list) || []; this.bilgi.set(x.it, { at: Date.now(), l }); return l; },
    oran: n => Math.max(0, Math.min(100, (Date.now() - n.start) / Math.max(1, n.end - n.start) * 100)),
    async goz(x) {
      this.bakilan = x.it; const l = await this.sor(x); if (this.bakilan !== x.it) return; const a = this.akis, n = l[0]; a.textContent = ''; a.hidden = false; const c = el('i'); if (n) c.style.width = this.oran(n) + '%';
      [logo(x), n ? el('p', { class: 'not', text: x.name }) : null, el('h1', { text: n ? n.title : x.name }), n ? null : el('p', { class: 'not', text: S.t('This channel sends no programme information.') }), n && n.plot ? el('p', { class: 'not', text: n.plot }) : null, n ? el('span', { class: 'gecti' }, c) : null, n ? el('div', { class: 'saatler' }, [el('span', { text: S.hm(n.start) }), el('span', { text: S.hm(n.end) })]) : null, l.length > 1 ? el('ul', {}, l.slice(1, 5).map(e => el('li', {}, [el('b', { text: S.hm(e.start) }), el('span', { text: e.title })]))) : null, dugme('dugme beyaz', [S.icon('play'), S.t('Play on the TV')], () => izle(x, this.c.id))].forEach(k => k && a.appendChild(k));
    }
  };

  /* ================= Arama ================= */
  const Ara = {
    run: 0, soz: '',
    kur() {
      const g = this.giris = el('input', { type: 'search', autocomplete: 'off', spellcheck: 'false', enterkeyhint: 'search', 'aria-label': S.t('Movie, series or channel'), placeholder: S.t('Movie, series or channel') }); g.oninput = () => { clearTimeout(this.t); this.t = setTimeout(() => this.bul(), 280); };
      const f = el('form', { class: 'satirbas glass', role: 'search' }, [S.icon('search'), g]); f.onsubmit = e => { e.preventDefault(); if (isLink(g.value)) { P.send(g.value.trim()); g.value = ''; } this.bul(); };
      this.sonuc = el('div'); return el('div', { class: 'sayfa' }, [el('div', { class: 'komut' }, f), this.sonuc]);
    },
    goster() { S.sky.set('home'); S.sky.el.classList.add('deep'); art(null, true); this.giris.focus(); if (!this.soz) this.bul(true); },
    async bul(zorla) {
      clearTimeout(this.t); const q = this.giris.value.trim(); if (isLink(q) || (q === this.soz && !zorla)) return; this.soz = q; const run = ++this.run, s = this.sonuc; if (!q) { s.textContent = ''; s.appendChild(el('p', { class: 'not sonu', text: S.t('Half a word is enough: the best matches come first.') })); return; }
      if (!s.querySelector('.izgara')) s.textContent = S.t('Searching…'); const r = await P.tv('find', { q }); if (run !== this.run) return; s.textContent = ''; if (!r.ok) return s.appendChild(engel(r));
      [[S.t('Channels'), 'live', r.live || [], x => kanal(x), 'kanallar'], [S.t('Movies'), 'vod', r.vod, afis, ''], [S.t('Series'), 'series', r.series, afis, '']].filter(x => x[2].length).forEach(([ad, i, l, yap, cls]) => { s.appendChild(el('h2', {}, [S.icon(i), ad, el('small', { text: S.num(l.length) })])); s.appendChild(el('div', { class: 'izgara ' + cls }, l.map(yap))); });
      if (!s.firstChild) s.appendChild(el('p', { class: 'not', text: S.t('No movie or series called “{q}” was found.', { q }) }));
      s.appendChild(el('p', { class: 'sonu' }, dugme('dugme', [S.icon('globe'), S.t('Search the web on the TV for “{q}”', { q })], () => P.send(q)))); const ilk = (r.vod[0] || r.series[0] || {}).pic; if (ilk) art(ilk);
    }
  };

  /* ================= Çatı ================= */
  const TABS = [['gonder', 'apps', S.t('Apps'), Ana], ['canli', 'live', S.t('Live TV'), Canli], ['film', 'vod', S.t('Movies'), new Kitaplik('vod')], ['dizi', 'series', S.t('Series'), new Kitaplik('series')], ['ara', 'search', S.t('Search'), Ara], ['ayar', 'setup', S.t('Settings'), null]], ADRES = { vod: 'film', series: 'dizi' };
  const yazili = e => e && e.matches && e.matches('input,textarea,select');
  const G = window.GENIS = {
    on: false, tab: 'gonder', hal: null, liste: null, dugmeler: {}, sayfalar: {},
    kur() {
      if (this.ust) return;
      const hap = el('div', { class: 'hap glass' }, TABS.map(([t, i, ad]) => (this.dugmeler[t] = dugme('sek' + (t === 'ara' || t === 'ayar' ? ' kucuk' : ''), [S.icon(i), el('span', { text: ad })], () => this.git(t), { 'aria-label': ad })))); this.isik = el('i', { class: 'isik' }); hap.insertBefore(this.isik, hap.firstChild);
      this.kumAc = dugme('sek glass kum-ac', [S.icon('remote'), el('span', { text: S.t('Remote') })], () => this.kumanda($('s-kumanda').hidden), { 'aria-pressed': 'false' }); this.saat = el('div', { class: 'clock' }, [el('b'), el('span')]);
      this.ust = el('nav', { id: 'ust' }, [hap, this.kumAc, this.saat]); this.alan = el('section', { id: 's-genis' }); this.simdi = el('div', { id: 'simdi', class: 'glass', hidden: '' });
      this.kumBas = el('div', { class: 'kum-bas' }, [el('h2', { text: S.t('Remote') }), dugme('', S.icon('close'), () => this.kumanda(false), { 'aria-label': S.t('Close') })]);
      new ResizeObserver(() => this.isikla()).observe(hap); new ResizeObserver(() => { const m = document.querySelector('main'); body.style.setProperty('--cubuk', m.offsetWidth - m.clientWidth + 'px'); }).observe(document.querySelector('main')); this.birakma(); this.dinle(); setInterval(() => this.saatle(), 5000);
    },
    /* Telefon sayfasının kumandası ve son gönderilenleri buraya taşınır; pencere daralınca yerlerine döner. */
    ac() {
      this.kur(); this.on = true; body.classList.add('genis'); S.sky.el.hidden = false; body.insertBefore(S.sky.el, body.firstChild); body.appendChild(this.ust); document.querySelector('main').insertBefore(this.alan, $('s-gonder')); const k = $('s-kumanda'); k.insertBefore(this.kumBas, k.firstChild); k.classList.add('glass'); k.hidden = true; [k, $('durum'), this.simdi].forEach(x => body.appendChild(x)); $('s-esles').classList.add('glass');
      if (!this.sayfalar.gonder) TABS.forEach(([t, , , s]) => { if (s) { const e = this.sayfalar[t] = s.kur(); e.hidden = true; this.alan.appendChild(e); } }); Ana.komut.appendChild($('son-kutu'));
      this.saatle(); S.sky.paint(); const t = P.istenen || P.tab(); P.istenen = ''; if (!P.eslesti()) return this.esles(true); this.git(t); if (t === 'kumanda' || S.db.get('webKumanda', false)) this.kumanda(true); P.refresh();
    },
    kapat() {
      this.on = false; const m = document.querySelector('main'), k = $('s-kumanda'); this.kumBas.remove(); k.classList.remove('glass'); $('s-esles').classList.remove('glass'); body.classList.remove('genis', 'kumandali', 'over'); m.insertBefore(k, $('s-iptv')); m.appendChild($('durum')); $('s-gonder').insertBefore($('son-kutu'), $('ios')); [this.ust, this.simdi, this.alan].forEach(x => x.remove()); S.sky.el.hidden = true; if (S.cat) S.cat.close(true);
      if (P.eslesti()) P.show({ canli: 'izle', film: 'izle', dizi: 'izle', ara: 'izle', ayar: 'iptv' }[this.tab] || 'gonder');
    },
    sayfa() { return TABS.find(t => t[0] === this.tab)[3]; },
    git(t) {
      if (t === 'kumanda') { this.kumanda(true); t = this.tab; } t = { izle: 'film', iptv: 'ayar' }[t] || t; const s = TABS.find(x => x[0] === t); if (!s) return; if (!$('kart').hidden) history.back();
      this.tab = t; S.sky.el.classList.remove('deep'); for (const x of document.querySelectorAll('main > section')) x.hidden = x.id !== (s[3] ? 's-genis' : 's-iptv'); Object.keys(this.sayfalar).forEach(k => { this.sayfalar[k].hidden = k !== t; });
      Object.keys(this.dugmeler).forEach(k => { if (k === t) this.dugmeler[k].setAttribute('aria-current', 'page'); else this.dugmeler[k].removeAttribute('aria-current'); }); this.isikla(); document.querySelector('main').scrollTop = 0; history.replaceState(history.state, '', '#' + (t === 'ayar' ? 'iptv' : t)); if (s[3]) s[3].goster(); else { S.sky.set('home'); art(null, true); }
    },
    ara(q) { this.git('ara'); Ara.giris.value = q; Ara.bul(); },
    isikla() { const b = this.dugmeler[this.tab]; if (!b || !b.offsetWidth) return; this.isik.style.width = b.offsetWidth + 'px'; this.isik.style.transform = 'translateX(' + b.offsetLeft + 'px)'; },
    saatle() { const [b, s] = this.saat.children, n = Date.now(), h = S.hm(n); if (b.textContent === h) return; b.textContent = h; s.textContent = S.date(n, { day: 'numeric', month: 'long', weekday: 'long' }); if (this.on) { S.sky.paint(); if (W.spot && (!W.data || n - W.data.at > 30 * 60e3)) W.load(); } },
    /* Kumanda açıkken klavye TV'nindir (phone/index.html'deki tuş dinleyicisi panelin açık olmasına bakar). */
    kumanda(ac) { $('s-kumanda').hidden = !ac; body.classList.toggle('kumandali', ac); this.kumAc.setAttribute('aria-pressed', ac); S.db.set('webKumanda', ac); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); this.durum(this.hal); },
    esles(on) { body.classList.toggle('eslesmemis', on); if (S.cat && S.cat.scene) this.yerles(); if (on) { this.kumandaGizle(); this.alan.hidden = true; return; } this.hal = null; },
    kumandaGizle() { $('s-kumanda').hidden = true; body.classList.remove('kumandali', 'over'); },

    /* Her 3 saniyede bir TV'nin hâli */
    durum(r) {
      const once = this.hal; if (!r) return; this.hal = r; const y = r.spot; if (y && (!W.spot || W.spot.lat !== y.lat || W.spot.lon !== y.lon)) { if (W.spot) W.data = null; W.spot = y; W.load(); } else if (!W.data || !once) W.load();
      const s = this.sayfa(); if (s && (once ? once.open !== r.open && (s === Ana || (r.open && !s.hazir)) : s === Ana)) s.goster(!!once);
      const c = P.calan(), k = this.simdi; k.hidden = !c || !$('s-kumanda').hidden; if (k.hidden) return; const imza = c.title + c.pic + !!c.dur; if (this.simdiImza === imza) return this.ilerle(); this.simdiImza = imza; k.textContent = '';
      this.sure = el('small'); this.dur = dugme('dur', null, () => P.durdur(), { 'aria-label': S.t('Pause or resume') }); [resim(c.pic), dugme('ne', [el('b', { text: c.title }), this.sure], () => this.kumanda(true), { title: S.t('Open the remote') }), c.dur ? this.dur : null].forEach(x => x && k.appendChild(x)); this.durHal = ''; this.ilerle();
    },
    ilerle() { const c = P.calan(); if (!c || this.simdi.hidden || !this.sure) return; this.sure.textContent = c.dur ? P.zaman(P.nerede()) + ' / ' + P.zaman(c.dur) : S.t('Live on the TV'); const h = c.paused ? 'play' : 'pause'; if (this.durHal !== h) { this.durHal = h; this.dur.textContent = ''; this.dur.appendChild(S.icon(h)); } },

    /* Film kartı: görseli bütün ekranı kaplar, TV'deki gibi */
    kart(r) { clearTimeout(artT); if (!r) { body.classList.remove('over'); S.sky.art(zemin); return; } body.classList.add('over'); $('kart').classList.toggle('afisli', !r.back); const b = r.back ? S.pic(r.back, 'w1280') : ''; if (b || r.pic) S.sky.art(b || r.pic, !!b, r.pic); },

    /* ---- Nevzat: fareyi izler; tıklanınca saatli ekran koruyucu olur ---- */
    kedi() {
      const K = S.cat; if (!K || K.scene) return; K.el.tabIndex = 0; K.start(); if (!K.scene) return; this.yerles(); let son = 0;
      K.el.onclick = () => K.open(); K.el.onkeydown = e => { if (e.key === 'Enter') { e.stopPropagation(); K.open(); } };
      addEventListener('pointermove', e => { if (K.full) { if (K.full.on && Math.abs(e.movementX) + Math.abs(e.movementY) > 6) K.close(); return; } const n = Date.now(); if (n - son < 50 || !this.on) return; son = n; K.stir(); K.look({ getBoundingClientRect: () => ({ left: e.clientX, top: e.clientY, width: 1, height: 1 }) }); }, { passive: true });
      addEventListener('pointerdown', () => { if (K.full && K.full.on) K.close(); }, true); addEventListener('keydown', e => { if (K.full) { e.stopImmediatePropagation(); e.preventDefault(); K.close(); } }, true);
    },
    yerles() { const c = S.cat.el; if (body.classList.contains('eslesmemis')) $('s-esles').appendChild(c); else this.ust.insertBefore(c, this.saat); },

    /* ---- Klavye ve yapıştırma: yazmaya başlayınca arama açılır, link yapıştırınca TV'de açılır ---- */
    dinle() {
      const uygun = () => this.on && P.eslesti() && !yazili(document.activeElement);
      addEventListener('keydown', e => { if (!uygun() || !$('s-kumanda').hidden || !$('kart').hidden || e.ctrlKey || e.altKey || e.metaKey || e.key.length !== 1 || !/[\p{L}\p{N}]/u.test(e.key)) return; if (this.tab !== 'ara') this.git('ara'); Ara.giris.focus(); });
      document.addEventListener('paste', e => { if (!uygun()) return; const t = (e.clipboardData.getData('text') || '').trim(); if (!t) return; e.preventDefault(); if (isLink(t)) P.send(t); else this.ara(t.slice(0, 80)); });
    },
    birakma() {
      const ne = el('div', { id: 'birak', text: S.t('Drop it here to open it on the TV') }); let t; const kapat = () => ne.remove();
      addEventListener('dragover', e => { if (!this.on || !P.eslesti() || !Array.from(e.dataTransfer.types).some(x => /^(Files|text\/uri-list|text\/plain)$/.test(x))) return; e.preventDefault(); if (!ne.isConnected) body.appendChild(ne); clearTimeout(t); t = setTimeout(kapat, 300); });
      addEventListener('drop', e => { if (!this.on || !P.eslesti()) return; e.preventDefault(); kapat(); const f = e.dataTransfer.files[0], u = (e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain') || '').split('\n').find(x => x && x[0] !== '#'); if (f) P.dosya(f); else if (u) P.send(u.trim()); });
    }
  };
})();
