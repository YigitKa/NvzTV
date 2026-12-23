'use strict';
/* TV'de yüklü uygulamalar, simgeleri, kullanım sırası ve her uygulamanın yeni bölümleri.
   Burada uygulama adı ya da kimliği yazmaz: liste TV'den, simge TV'den, yeni bölümü olan platformlar TVmaze'den gelir. */
(function () {
  /* Uygulama değil, TV'nin kendi parçaları: Samsung ana ekranı ve TV'nin tarayıcısı her Tizen TV'de bu kimlikte. */
  const TV = S.TV = { home: 'com.samsung.tv.csfs', browser: 'org.tizen.browser' };

  /* TV, uygulamalarla birlikte iki yüz kadar gizli sistem parçasını da "görünür" diye verir. Adına bakmadan ayırt eden izler:
     - simgesi yoktur ya da simgesi başka bir paketten alınmıştır,
     - Samsung ve Tizen paketlerinde gerçek uygulamalar sonradan yüklenen bölümde (/opt) durur, parçalar yazılımın içindedir (/usr),
     - parçanın adı ekrana değil geliştiriciye yazılmıştır (AmbientFTE, CSBilling, voice application),
     - parçalar aynı hazır simge dosyasını paylaşır (images.png).
     Yanılırsa Ayarlar > Uygulamalar'dan elle gösterilir ya da gizlenir. */
  const PART = /^(org\.(tizen|volt)|com\.samsung|samsung)\b/i, UTIL = /\.(emanual|SecurityCenter)$|^\d{4}ePop/i;
  const folder = p => (/\/apps\/([^/]+)\//.exec(p) || [])[1] || '', leaf = p => String(p || '').split('/').pop();
  const spoken = n => !/^\p{Ll}/u.test(n) && !/\p{Ll}\p{Lu}|\p{Lu}{2}\p{Ll}/u.test(n) && !/\w[._-]\w/.test(n) && !/\b(app|application)$/i.test(n);
  function isApp(a, all) {
    if (a.id === TV.browser) return true; // yazılımın içinde durur ama uygulamadır
    if (!a.icon || !a.name) return false; const f = folder(a.icon); if (f && a.id !== f && !a.id.startsWith(f + '.')) return false;
    if (!PART.test(a.id)) return /\./.test(a.id) && !UTIL.test(a.id);
    return !/^\/usr\//.test(a.icon) && all.filter(b => leaf(b.icon) === leaf(a.icon)).length < 3 && spoken(a.name);
  }
  /* "Spotify - Music and Podcasts" → Spotify. "Apple TV+" ile "Apple TV" aynı sayılır. */
  const brief = n => String(n || '').split(/\s+[-–|]\s+|:\s/)[0].trim(), tag = n => S.fold(brief(n)).replace(/[^\p{L}\p{N}+]/gu, '').replace(/\+$/, '');
  const byName = (a, b) => a.name.localeCompare(b.name, S.lang);
  const file = p => (/^(https?|file|data):|^\//.test(p) && !/^\/(opt|usr)\//.test(p) ? p : 'file://' + p);

  const Apps = S.apps = {
    tag, isApp, all: [], live: [], list: (S.db.get('apps', []) || []).filter(a => !a.key), pick: S.db.get('appPick', {}), extra: S.db.get('appExtra', []).filter(a => a.icon), listeners: [],
    on(f) { this.listeners.push(f); },
    async load() {
      const [raw] = await Promise.all([this.installed().catch(e => { console.warn('Uygulama listesi alınamadı', e); return []; }), S.plugs.look()]);
      this.extra = this.extra.filter(x => !raw.some(a => a.id === x.id)); if (!raw.length) return this.put(this.list.filter(a => !a.kind || a.kind === 'web'));
      this.put(this.tidy(raw.concat(this.extra))); this.tell();
    },
    put(l) { const list = this.order(l.concat(S.plugs.tiles(), { id: TV.home, name: S.t('TV home screen'), kind: 'home' })); if (JSON.stringify(list) === JSON.stringify(this.list)) return; this.list = list; S.db.set('apps', list); this.listeners.forEach(f => f()); },
    installed() {
      const tz = window.tizen; if (!tz || !tz.application || !tz.application.getAppsInfo) return Promise.resolve(window.NVZ_APPS || []);
      let me = ''; try { me = tz.application.getCurrentApplication().appInfo.packageId; } catch (e) { /* bilinmiyor */ }
      return new Promise((ok, no) => tz.application.getAppsInfo(l => ok(Array.from(l).filter(a => a.show !== false && a.name && a.packageId !== me).map(a => ({ id: a.id, name: a.name, icon: a.iconPath || '' }))), no));
    },
    /* Önce kullanıcının seçimi, sonra yukarıdaki izler. all: simgesi olan her şey, Ayarlar'da gösterilir. */
    shown(a, raw) { return this.pick[a.id] !== undefined ? this.pick[a.id] : !!a.met || isApp(a, raw); },
    tidy(raw) {
      const had = {}, flat = raw.map(a => Object.assign({}, a, { name: brief(a.name) })); this.all = flat.filter(a => a.icon || a.met).sort(byName); this.live = flat.filter(a => a.id !== TV.browser && (a.met || isApp(a, raw))); // gizlenmiş olsa da uygulamadır
      return flat.filter(a => this.shown(a, raw)).sort(byName).filter(a => { const k = tag(a.name) || a.id, twin = had[k]; had[k] = true; return !twin || this.pick[a.id] === true; })
        .map(a => Object.assign({ id: a.id, name: a.name }, a.icon ? { icon: a.icon } : {}, a.id === TV.browser ? { kind: 'web' } : {}));
    },
    choose(id, on) { this.pick[id] = on; S.db.set('appPick', this.pick); return this.load(); },
    /* Servis de bilsin: linki doğru uygulamada açar, ekranda ne olduğunu sorar. */
    tell() { const l = this.live.map(a => ({ id: a.id, name: a.name })), s = JSON.stringify(l); if (this.told === s || !l.length) return; S.link.post('/ui/apps', { apps: l }).then(() => { this.told = s; }).catch(() => {}); },
    /* TV'nin listede vermediği bir uygulama öne gelirse TV'ye tek tek sorulur ve kutusu eklenir. */
    met(id) {
      if (!this.all.length || PART.test(id) || UTIL.test(id) || this.extra.concat(this.all, this.list).some(a => a.id === id)) return false;
      let i = null; try { i = window.tizen.application.getAppInfo(id); } catch (e) { /* TV bilgisini vermiyor */ } if (!i || !i.name) return false;
      this.extra.push({ id, name: i.name, icon: i.iconPath || '', met: true }); S.db.set('appExtra', this.extra); this.load(); return true;
    },
    /* Son kullanılan başta. Telefondan açılanları servis bildirir. */
    use: S.db.get('appUse', {}),
    order(l) { const t = a => this.use[a.id] || 0; return l.map((a, i) => [a, i]).sort((x, y) => t(y[0]) - t(x[0]) || x[1] - y[1]).map(x => x[0]); },
    used(a, when) { if ((this.use[a.id] || 0) >= (when || Date.now())) return; this.use[a.id] = when || Date.now(); S.db.set('appUse', this.use); },
    sort() { const l = this.order(this.list); if (l.some((a, i) => a !== this.list[i])) { this.list = l; S.db.set('apps', l); this.listeners.forEach(f => f()); } },
    /* Adı tutan yüklü uygulama */
    named(name) { const k = tag(name); return k && this.list.find(a => a.kind !== 'home' && tag(a.name) === k) || null; },
    /* w: kutunun rem genişliği. Köşeyi resmin kendisi yuvarlar: TV, kutunun yuvarlak köşesiyle tuvali kırpmıyor. */
    logo(a, w) {
      const face = S.el('div', { class: 'face k-' + (a.kind ? 'own' : 'other') });
      const put = c => { const m = S.el('canvas'); m.width = c.width; m.height = c.height; round(m.getContext('2d'), c.width, c.height, 2.6 / (1.11 * (w || 18)) * c.width).drawImage(c, 0, 0); face.textContent = ''; face.appendChild(m); };
      const OWN = { home: 'tvhome', hdmi: 'hdmi', web: 'globe' }, plain = () => { if (OWN[a.kind]) face.appendChild(S.icon(OWN[a.kind])); else face.appendChild(S.el('b', { text: a.name })); };
      /* TV'nin simgesi yoksa ya da boş Tizen simgesiyse adıyla mağazadan aranır; bulunana kadar adı yazar. */
      const seek = () => { plain(); if (a.name && (!a.kind || a.own)) S.brands.find(a.name).then(b => (b ? this.real(b.icon) : null)).then(c => c && put(c)); };
      if (a.icon) this.real(a.icon).then(c => (c ? put(c) : seek())); else seek(); return face;
    },
    /* TV'nin kendi simgeleri kare, kutularımız geniş: logonun simgedeki yerini bulur, kutuya sığdırır, zemini kenarından uzatır. */
    icons: {},
    real(path) {
      return this.icons[path] || (this.icons[path] = S.splash.quiet.then(() => new Promise(ok => {
        const x = new XMLHttpRequest(); x.open('GET', file(path)); x.responseType = 'blob'; x.onerror = () => ok(null);
        x.onload = () => {
          if (!x.response || !x.response.size) return ok(null);
          const src = URL.createObjectURL(x.response), i = new Image(); i.onerror = () => ok(null);
          i.onload = () => { let c = null; try { c = fit(i); } catch (e) { console.warn('Simge okunamadı', path, e); } URL.revokeObjectURL(src); ok(c); };
          i.src = src;
        };
        try { x.send(); } catch (e) { ok(null); }
      })));
    }
  };
  /* ---- HDMI'daki cihazlar (konsol, bilgisayar, kutu): TV hangi girişte bir şey takılı olduğunu söyler, adı TV'den ya da kullanıcıdan gelir. ---- */
  S.plugs = {
    all: S.db.get('plugs', {}), save() { S.db.set('plugs', this.all); },
    ports() { const tz = window.tizen; return new Promise(ok => { try { tz.systeminfo.getPropertyValue('VIDEOSOURCE', v => { const on = Array.from(v.connected).filter(s => s.type === 'HDMI'); ok({ on, all: on.concat(Array.from(v.disconnected).filter(s => s.type === 'HDMI')) }); }, () => ok(null)); } catch (e) { ok(window.NVZ_HDMI || null); } }); },
    async look() {
      const p = await this.ports(); if (!p) return; const was = JSON.stringify(this.all);
      p.on.forEach(s => { const a = this.all[s.number] = this.all[s.number] || {}, n = String(s.editName || '').trim(); if (n && !/^hdmi/i.test(n)) a.tv = n; }); if (JSON.stringify(this.all) !== was) this.save();
    },
    name(n) { const a = this.all[n] || {}; return a.name || a.tv || 'HDMI ' + n; },
    tiles() { return Object.keys(this.all).filter(n => !this.all[n].off).map(n => Object.assign({ id: 'hdmi' + n, name: this.name(n), kind: 'hdmi', port: +n }, this.all[n].name || this.all[n].tv ? { own: 1 } : {})); },
    set(n, part) { this.all[n] = Object.assign({}, this.all[n], part); this.save(); Apps.put(Apps.list.filter(a => !a.kind || a.kind === 'web')); }
  };

  /* ---- Adından logo: Apple'ın açık mağaza araması (hesap istemiyor). Yalnızca adı tam tutan, çok oylanmış uygulama alınır. Sonuç saklanır. ---- */
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const B = S.brands = {
    kept: S.db.get('brands', {}), line: Promise.resolve(), busy: {},
    /* Mağazadaki ad "MUBI: Stream Great Cinema", "TV+ Movies, Series & Live TV" gibi uzundur: başı tutuyorsa odur. */
    fits(name, r) {
      const words = s => S.fold(s).replace(/([\p{L}\p{N}])\+/gu, '$1 plus ').split(/[^\p{L}\p{N}]+/u).filter(Boolean), maker = words(r.sellerName || ''), bare = x => x.replace(/s$/, '');
      const starts = (a, b) => a.length > 0 && a.every((x, i) => bare(x) === bare(b[i] || '')), n = words(name), t = words(r.trackName), rest = n.filter(x => !maker.includes(x));
      return (r.userRatingCount || 0) >= 1000 && (starts(n, t) || (n.length > 1 && starts(n, t.slice(1))) || (rest.length < n.length && starts(rest, t))); // "Prime Video" ↔ "Amazon Prime Video"
    },
    known(name) { const h = this.kept[tag(name)]; return h && Date.now() - h.at < (h.icon ? 60 : 10) * 864e5 ? h : null; },
    /* Klasör adı bir platform mu? Önce TV'deki uygulama, sonra daha önce bulunan logo. */
    of(name) { const a = Apps.named(name), h = this.known(name); return a || (h && h.icon ? { id: 'b:' + tag(name), name: h.name, icon: h.icon } : null); },
    /* Tür, konu ya da ülke adı olan klasörler hiç sorulmaz; uzun adlar da. */
    ask(name) { return !S.hint(name) && !S.landCode(name) && !/\d{4}|18/.test(name) && name.trim().split(/\s+/).length < 4 && !this.known(name) && !Apps.named(name); },
    async learn(names) { const l = names.filter(n => this.ask(n)); let got = false; for (const n of l) got = !!(await this.find(n)) || got; return got; },
    find(name) {
      const k = tag(name), h = this.known(name); if (h) return Promise.resolve(h.icon ? h : null); if (k.length < 2) return Promise.resolve(null); if (this.busy[k]) return this.busy[k];
      const ask = async () => {
        let hit = null; for (const land of Array.from(new Set([S.country || 'US', 'US']))) {
          const r = await fetch('https://itunes.apple.com/search?entity=software&limit=8&country=' + land.toLowerCase() + '&term=' + encodeURIComponent(name)); if (!r.ok) throw new Error(r.status);
          const l = ((await r.json()).results || []).filter(x => x.primaryGenreName !== 'Games' && this.fits(name, x)); hit = l.find(x => tag(x.trackName) === k) || l.find(x => x.primaryGenreName === 'Entertainment') || l[0]; await wait(300); if (hit) break;
        }
        this.kept[k] = hit ? { at: Date.now(), name: brief(hit.trackName), icon: hit.artworkUrl512 || hit.artworkUrl100 } : { at: Date.now() }; S.db.set('brands', this.kept); return hit ? this.kept[k] : null;
      };
      return this.busy[k] = this.line = this.line.then(ask).catch(e => { console.warn('Logo aranamadı', name, e); return null; }).then(x => { delete this.busy[k]; return x; });
    }
  };

  function round(g, w, h, r) { g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.closePath(); g.clip(); return g; }
  /* Tizen'in, uygulama simge vermediğinde koyduğu boş simge: 4x4 parlaklık özeti. */
  const BLANK = [23, 93, 77, 23, 82, 134, 155, 79, 62, 132, 155, 61, 15, 70, 56, 16];
  function blank(d, N) { const q = N / 4; let off = 0; for (let c = 0; c < 16; c++) { let s = 0; for (let y = 0; y < q; y++) for (let x = 0; x < q; x++) { const p = (((c >> 2) * q + y) * N + (c % 4) * q + x) * 4; s += (d[p] + d[p + 1] + d[p + 2]) / 3 * d[p + 3] / 255; } off += Math.abs(s / q / q - BLANK[c]); } return off < 16 * 7; }
  function fit(i) {
    const W = 384, H = 234, N = 96, sw = i.naturalWidth, sh = i.naturalHeight, small = S.el('canvas'), c = S.el('canvas'); small.width = small.height = N; c.width = W; c.height = H;
    const g = small.getContext('2d'), o = c.getContext('2d'); g.drawImage(i, 0, 0, N, N);
    const d = g.getImageData(0, 0, N, N).data, clear = d[(4 * N + 4) * 4 + 3] < 200, diff = (a, b) => Math.abs(d[a] - d[b]) + Math.abs(d[a + 1] - d[b + 1]) + Math.abs(d[a + 2] - d[b + 2]) + Math.abs(d[a + 3] - d[b + 3]);
    if (blank(d, N)) return null;
    let x0 = N, y0 = N, x1 = 0, y1 = 0;
    for (let y = 4; y < N - 5; y++) for (let x = 4; x < N - 5; x++) { const p = (y * N + x) * 4; if (diff(p, p + 4) > 70 || diff(p, p + N * 4) > 70) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); } }
    if (x1 <= x0) { x0 = y0 = 0; x1 = y1 = N; }
    const bw = (x1 - x0) / N * sw, bh = (y1 - y0) / N * sh, s = Math.min(.74 * W / bw, .6 * H / bh, 3.2), ix = sw * .02, iy = sh * .02;
    const L = Math.round(W / 2 - ((x0 + x1) / 2 / N * sw - ix) * s), T = Math.round(H / 2 - ((y0 + y1) / 2 / N * sh - iy) * s), w = Math.round((sw - 2 * ix) * s), h = Math.round((sh - 2 * iy) * s);
    o.imageSmoothingQuality = 'high';
    if (clear) { o.fillStyle = '#f2f4fa'; o.fillRect(0, 0, W, H); }
    o.drawImage(i, ix, iy, sw - 2 * ix, sh - 2 * iy, L, T, w, h);
    if (clear) return c;
    const R = L + w, B = T + h, t = Math.max(0, T), b = Math.min(H, B);
    if (L > 0) o.drawImage(c, L + 1, t, 1, b - t, 0, t, L + 1, b - t);
    if (R < W) o.drawImage(c, R - 2, t, 1, b - t, R - 1, t, W - R + 1, b - t);
    if (T > 0) o.drawImage(c, 0, T + 1, W, 1, 0, 0, W, T + 1);
    if (B < H) o.drawImage(c, 0, B - 2, W, 1, 0, B - 1, W, H - B + 1);
    return c;
  }

  /* ---- Yeni bölümler (TVmaze: ücretsiz, hesap istemiyor). Gün gün okunur, saklanır; her gün yalnızca yenisi alınır. ---- */
  const API = 'https://api.tvmaze.com';
  const TYPE = { Scripted: 14, Documentary: 12, Animation: 10, Reality: 4, Variety: 0, 'Game Show': 0, 'Talk Show': -12, Sports: -45, News: -70, 'Panel Show': -10, 'Award Show': -10 };
  const day = n => { const t = Date.now() - n * 864e5; return new Date(t - new Date(t).getTimezoneOffset() * 60e3).toISOString().slice(0, 10); }, nap = ms => new Promise(r => setTimeout(r, ms));
  const L = S.latest = {
    days: S.db.get('lat.days', {}), tags: S.db.get('lat.tags', []), art: S.db.get('lat.art', {}), at: S.db.get('lat.at', 0), top: {}, listeners: [],
    on(f) { this.listeners.push(f); },
    async load() {
      if (this.busy) return; const want = Apps.list.filter(a => !a.kind).map(a => tag(a.name)); if (!want.length) return;
      if (want.some(k => !this.tags.includes(k))) { this.days = {}; this.at = 0; } // yeni uygulama yüklenmiş: eski günlerde onun bölümleri tutulmamıştı
      if (Date.now() - this.at < 6 * 3600e3) return; this.busy = true; this.want = new Set(want);
      try {
        for (let n = 0; n < 21; n++) {
          const d = day(n), got = Object.values(this.top); if (n > 9 && got.length && got.every(l => l.length > 4)) break;
          if (this.days[d] && n > 1) continue;
          const r = await fetch(API + '/schedule/web?date=' + d); if (!r.ok) { if (r.status === 429) { await nap(6000); n--; } continue; }
          this.days[d] = (await r.json()).map(e => this.slim(e, d)).filter(Boolean);
          if (n % 3 === 2) this.build(); await nap(450);
        }
        Object.keys(this.days).forEach(d => { if (d < day(22)) delete this.days[d]; });
        this.at = Date.now(); S.db.set('lat.days', this.days); S.db.set('lat.at', this.at); this.tags = want; S.db.set('lat.tags', want);
      } catch (e) { console.warn('Yeni bölümler alınamadı', e); }
      this.busy = false; this.build(); this.warm();
    },
    slim(e, d) {
      const s = e._embedded && e._embedded.show, k = s && s.webChannel && tag(s.webChannel.name); if (!k || !s.image || !this.want.has(k)) return null;
      return { k, id: s.id, t: s.name, s: e.season, n: e.number, d, img: e.image ? e.image.original : '', po: s.image.original, w: (s.weight || 0) + (TYPE[s.type] || 0) + (s.language === S.speech ? 40 : s.language === 'English' ? 8 : 0), g: (s.genres || []).slice(0, 2).filter(x => S.topic(x)) };
    },
    build() {
      const by = {}; Object.keys(this.days).sort().reverse().forEach(d => this.days[d].forEach(e => { const m = by[e.k] = by[e.k] || {}; if (!m[e.id]) m[e.id] = e; else if (!m[e.id].img && e.img) m[e.id].img = e.img; }));
      const age = e => (Date.now() - Date.parse(e.d)) / 864e5; this.top = {};
      Object.keys(by).forEach(k => { this.top[k] = Object.values(by[k]).sort((a, b) => (b.w - age(b) * 1.2) - (a.w - age(a) * 1.2)).slice(0, 6); });
      this.listeners.forEach(f => f());
    },
    /* Tam ekran görsel: yapımın yatay arka planı, yoksa bölümün karesi, o da yoksa afişi. */
    async picture(e) {
      if (e.bg) return e.bg;
      if (this.art[e.id] === undefined) {
        try { const l = await fetch(API + '/shows/' + e.id + '/images').then(r => (r.ok ? r.json() : [])); const b = l.filter(i => i.type === 'background' && i.resolutions.original.width >= 1280); this.art[e.id] = b.length ? (b.find(i => i.main) || b[0]).resolutions.original.url : ''; S.db.set('lat.art', this.art); } catch (x) { return e.img || e.po; }
      }
      return this.art[e.id] || e.img || e.po;
    },
    /* Telefondan gönderilen YouTube videosunun gerçek adı. */
    async title(e) {
      if (!e.v) return e.t; const names = this.names = this.names || {};
      if (!names[e.v]) names[e.v] = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://youtu.be/' + e.v)).then(r => r.json()).then(j => j.title.replace(/\s*[([][^)\]]*[)\]]/g, '').trim() || j.title, () => '');
      return names[e.v] || e.t;
    },
    async warm() { for (let i = 0; i < 3; i++) for (const k in this.top) if (this.top[k][i] && this.art[this.top[k][i].id] === undefined) { await this.picture(this.top[k][i]); await nap(600); } },
    of(a) {
      const mine = tag(a.name) === 'youtube' ? S.link.links.filter(l => l.kind === 'youtube').map(l => (l.url.match(/(?:v=|youtu\.be\/|shorts\/|live\/)([\w-]{11})/) || [])[1]).filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 2).map(v => ({ id: 'y' + v, v, t: 'YouTube', bg: 'https://i.ytimg.com/vi/' + v + '/maxresdefault.jpg', po: 'https://i.ytimg.com/vi/' + v + '/hqdefault.jpg', g: [] })) : [];
      return mine.concat(this.top[tag(a.name)] || []).slice(0, 6);
    }
  };
  if (!Apps.list.length) Apps.list = [{ id: TV.home, name: S.t('TV home screen'), kind: 'home' }]; // ilk açılış: gerisi birkaç saniye içinde TV'den gelir
  L.build();
})();
