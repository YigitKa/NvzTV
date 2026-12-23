'use strict';
/* TV'de yüklü uygulamalar, logoları, kullanım sırası ve her uygulamanın yeni bölümleri. */
(function () {
  const G = 'M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814z';
  const word = (t, x, y, size, w, more) => '<text x="' + x + '" y="' + y + '" font-size="' + size + '" font-weight="' + w + '" text-anchor="middle" fill="var(--word)" font-family="Bricolage,sans-serif" ' + (more || '') + '>' + t + '</text>';
  const at = (x, y, s, body) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + body + '</g>';
  /* Logo TV'deki uygulamanın kendi simgesidir; buradaki çizim yalnızca TV simge vermezse kullanılır (YouTube'da verdiği boş Tizen simgesi: drawn).
     Çizim alanı 220×134. --mark logonun, --word yazının rengi. */
  const KNOWN = [
    { key: 'yt', on: 'YouTube’da', name: 'YouTube', ids: ['9Ur5IzDKqV.TizenYouTube', '111299001912'], re: /^youtube$/, web: ['YouTube'], drawn: true, tile: ['#ffffff', '#eceff5', '#ff0033', '#0f0f0f'],
      art: at(22, 43, 2, '<path d="' + G + '" fill="var(--mark)"/><path d="M9.545 15.568V8.432L15.818 12z" fill="#fff"/>') + word('YouTube', 142, 79, 33, 700, 'letter-spacing="-1.600"') },
    { key: 'nf', on: 'Netflix’te', name: 'Netflix', ids: ['org.tizen.netflix-app', '3201907018807', '11101200001'], re: /^netflix/, web: ['Netflix'], tile: ['#ffffff', '#f4f4f4', '#e50914', '#e50914'],
      art: at(71, 27, 3.3, '<path d="M5.4 0h4.7v23.55c-1.600.05-3.100.2-4.700.45zM13.900 0h4.700v24a45 45 0 0 0-4.700-.45z" fill="#b1060f"/><path d="M5.400 0h4.710L18.600 24a45 45 0 0 0-4.850-.45z" fill="var(--mark)"/>') },
    { key: 'dp', on: 'Disney+’ta', name: 'Disney+', ids: ['MCmYXNxgcu.DisneyPlus', '3201901017640'], re: /^disney/, web: ['Disney+'], tile: ['#0b2a3c', '#0a6a78', '#ffffff', '#ffffff'],
      art: '<path d="M44 56C74 22 146 20 178 58" fill="none" stroke="var(--mark)" stroke-width="4.500" stroke-linecap="round"/>' + word('Disney+', 110, 96, 44, 650, 'letter-spacing="-1.500"') },
    { key: 'pv', on: 'Prime Video’da', name: 'Prime Video', ids: ['org.tizen.primevideo', '3201910019365', '3201512006785'], re: /prime ?video/, web: ['Prime Video'], tile: ['#1a98ff', '#0f7be0', '#ffffff', '#ffffff'],
      art: word('prime', 110, 58, 38, 700, 'letter-spacing="-1"') + word('video', 110, 90, 38, 700, 'letter-spacing="-1"') + '<path d="M70 101c24 15 56 15 79 1M151 111l1-12-12 1" fill="none" stroke="var(--mark)" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"/>' },
    { key: 'hb', on: 'HBO Max’te', name: 'HBO Max', ids: ['5b8c3eb16b.BeamCTVDev', '3202301029760', '3201601007230'], re: /^(hbo )?max$/, web: ['HBO Max', 'Max'], tile: ['#14161f', '#05060a', '#ffffff', '#ffffff'],
      art: word('HBO', 110, 71, 52, 800, 'letter-spacing="-1"') + word('max', 110, 102, 36, 700, 'letter-spacing="0"') },
    { key: 'tv', on: 'Apple TV’de', name: 'Apple TV', ids: ['com.samsung.tv.aria-video', '3201807016597'], re: /^apple tv/, web: ['Apple TV', 'Apple TV+'], tile: ['#333333', '#0f0f0f', '#ffffff', '#ffffff'],
      art: at(44, 34, 2.55, '<path fill="var(--mark)" d="M12.152 6.896c-.948 0-2.415-1.078-3.960-1.040-2.040.027-3.910 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.090 1.013 1.454 2.208 3.090 3.792 3.039 1.520-.065 2.090-.987 3.935-.987 1.831 0 2.350.987 3.960.948 1.637-.026 2.676-1.480 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.220-4.857-.026-3.040 2.480-4.494 2.597-4.559-1.429-2.090-3.623-2.324-4.390-2.376-2-.156-3.675 1.090-4.610 1.090zM15.530 3.830c.843-1.012 1.400-2.427 1.245-3.830-1.207.052-2.662.805-3.532 1.818-.780.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/>') + word('tv', 144, 94, 70, 600, 'letter-spacing="-3"') },
    { key: 'sp', name: 'Spotify', ids: ['rJeHak5zRg.Spotify', '3201606009684'], re: /^spotify/, tile: ['#1ed760', '#1ed760', '#0a0a0a', '#0a0a0a'],
      art: at(72, 29, 3.17, '<path fill="var(--mark)" d="M12 0C5.400 0 0 5.400 0 12s5.400 12 12 12 12-5.400 12-12S18.660 0 12 0zm5.521 17.340c-.240.359-.660.480-1.021.240-2.820-1.740-6.360-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.120-.421.180-.780.540-.900 4.560-1.021 8.520-.600 11.640 1.320.420.180.479.659.301 1.020zm1.440-3.300c-.301.420-.841.600-1.262.300-3.239-1.980-8.159-2.580-11.939-1.380-.479.120-1.020-.120-1.140-.600-.120-.480.120-1.021.600-1.141C9.600 9.900 15 10.561 18.720 12.840c.361.181.540.780.241 1.200zm.120-3.360C15.240 8.400 8.820 8.160 5.160 9.301c-.600.179-1.200-.181-1.380-.721-.180-.601.180-1.200.720-1.381 4.260-1.260 11.280-1.020 15.721 1.621.539.300.719 1.020.419 1.560-.299.421-1.020.599-1.559.300z"/>') },
    { key: 'tw', name: 'Twitch', ids: ['Jz7aUrV2Q4.Twitch', '3202203026841'], re: /^twitch/, tile: ['#9146ff', '#9146ff', '#ffffff', '#ffffff'],
      art: at(72, 29, 3.17, '<path fill="var(--mark)" fill-rule="evenodd" d="M11.571 4.714h1.715v5.143H11.570zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z"/>') },
    { key: 'xb', name: 'Xbox', ids: ['GHI3a0zMSx.XboxGamePass', '3202203026799'], re: /^xbox/, wild: /xbox|gamepass|xcloud/i, tile: ['#107c10', '#0b5e0b', '#ffffff', '#ffffff'],
      art: word('XBOX', 110, 81, 44, 700, 'letter-spacing="2"') },
    { key: 'web', name: 'İnternet', ids: ['org.tizen.browser', '3202010022079', '3201907018784'], re: /^(internet|browser|web browser|samsung internet)/, tile: ['#5f7dfa', '#5f7dfa', '#ffffff', '#ffffff'],
      art: at(72, 29, 3.17, '<g fill="none" stroke="var(--mark)" stroke-width="1.700"><circle cx="12" cy="12" r="10.500"/><path d="M1.500 12h21M12 1.500c6 6.500 6 14.500 0 21M12 1.500c-6 6.500-6 14.500 0 21M3.500 6.300c5 2.600 12 2.600 17 0M3.500 17.700c5-2.600 12-2.600 17 0"/></g>') },
    { key: 'home', name: 'TV ana ekranı', ids: ['com.samsung.tv.csfs'], re: /^tv ana ekrani$/, drawn: true, tile: ['#4a5cae', '#232c66', '#ffffff', '#ffffff'],
      art: at(72, 27, 3.17, '<g fill="none" stroke="var(--mark)" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"><rect x="1.500" y="3" width="21" height="14.500" rx="2.600"/><path d="M8 21.500h8M8.300 10.800L12 7.500l3.700 3.300M9.300 10.200v3.600h5.400v-3.600"/></g>') }
  ];
  const css = KNOWN.map(k => '.k-' + k.key + '{--mark:' + k.tile[2] + ';--word:' + k.tile[3] + '}.face.k-' + k.key + '{background-image:linear-gradient(165deg,' + k.tile[0] + ',' + k.tile[1] + ')}').join('');
  document.head.appendChild(S.el('style', { text: css }));

  /* TV, mağaza uygulamalarıyla birlikte yüzlerce gizli sistem parçasını da "görünür" diye verir; kimliğinden ayırıyoruz. */
  const system = a => /^(org\.(tizen|volt)|com\.samsung|samsung|2\d{3}ePop)/.test(a.id) || (!/\./.test(a.id) && !/^\d{8,}$/.test(a.id)) || /emanual$|\.SecurityCenter$/i.test(a.id);
  const byId = a => KNOWN.find(k => k.ids.includes(a.id)), known = a => byId(a) || (system(a) && !a.met ? null : KNOWN.find(k => k.re.test(S.fold(a.name).trim())));
  const file = p => (/^(https?|file|data):|^logo\//.test(p) ? p : 'file://' + p);
  const BRAND = [['netflix', 'nf'], ['disney+', 'dp'], ['primevideo', 'pv'], ['hbomax', 'hb'], ['appletv+', 'tv'], ['exxen', '', 'exxen'], ['tabii', '', 'tabii'], ['gain', '', 'gain'], ['mubi', '', 'mubi'], ['tv+', '', 'tvplus'], ['beinconnect', '', 'bein'], ['reelshorts', '', 'reel'], ['imdbilk250', '', 'imdb']];
  const Apps = S.apps = {
    list: S.db.get('apps', [{ id: '111299001912', name: 'YouTube', key: 'yt' }, { id: 'org.tizen.browser', name: 'İnternet', key: 'web' }]), listeners: [], from: '',
    on(f) { this.listeners.push(f); },
    /* Önce TV'nin kendi uygulama listesi; vermezse servis bilinen uygulamaları TV'ye tek tek sorar. */
    async load() {
      const own = await this.installed().catch(e => { console.warn('Uygulama listesi alınamadı', e); return []; });
      own.push(...this.extra.filter(x => !own.some(a => a.id === x.id))); let list = this.tidy(own); this.from = 'tv';
      if (list.filter(a => a.key).length < 2) { const more = await fetch(S.link.base + '/ui/apps').then(r => r.json()).then(r => r.apps, () => []); list = this.tidy(own.concat(more)); this.from = 'service'; }
      if (!list.length) return;
      [['web', 'org.tizen.browser', 'İnternet'], ['home', 'com.samsung.tv.csfs', 'TV ana ekranı']].forEach(([key, id, name]) => { if (!list.some(a => a.key === key)) list.push({ id, name, key }); });
      if (!list.some(a => a.key === 'xb')) list.push({ id: '', name: 'Xbox', key: 'xb', icon: 'logo/xbox.jpg' }); // TV bildirmiyor: konsol HDMI'da, uygulaması listede yok
      list = this.order(list);
      if (JSON.stringify(list) !== JSON.stringify(this.list)) { this.list = list; S.db.set('apps', list); this.listeners.forEach(f => f()); }
    },
    installed() {
      const tz = window.tizen; if (!tz || !tz.application || !tz.application.getAppsInfo) return Promise.resolve([]);
      let me = ''; try { me = tz.application.getCurrentApplication().appInfo.packageId; } catch (e) { /* bilinmiyor */ }
      return new Promise((ok, no) => tz.application.getAppsInfo(l => ok(Array.from(l).filter(a => a.show !== false && a.name && a.packageId !== me).map(a => ({ id: a.id, name: a.name, icon: a.iconPath || '' }))), no));
    },
    /* TV'nin listede vermediği uygulamalar (Xbox gibi): bir kez öne geldiklerinde tanınır ve kutuları eklenir. */
    extra: S.db.get('appExtra', []),
    hunt: 0, // Xbox sayfasından Samsung ekranına geçildiyse bu ana kadar açılan, TV'nin listesinde olmayan ilk uygulama Xbox'tır
    met(id) {
      const k = byId({ id }) || KNOWN.find(x => x.wild && x.wild.test(id)) || (Date.now() < this.hunt && !system({ id }) && !this.list.some(a => a.id === id) ? KNOWN.find(x => x.key === 'xb') : null); if (!k || !k.wild || this.extra.some(a => a.id === id) || this.list.some(a => a.id === id)) return false;
      this.hunt = 0; const a = { id, name: k.name, met: true, icon: 'logo/xbox.jpg' }; try { const i = window.tizen.application.getAppInfo(id); if (i.iconPath) a.icon = i.iconPath; } catch (e) { /* TV bilgisini vermiyor: kendi çizimimiz */ }
      this.extra.push(a); S.db.set('appExtra', this.extra); this.load(); return true;
    },
    tidy(raw) {
      const seen = {}, out = [];
      raw.filter(a => byId(a) || a.met || !system(a)).sort((a, b) => !byId(a) - !byId(b)).forEach(a => { const k = known(a), tag = k ? k.key : S.fold(a.name); if (seen[tag]) return; seen[tag] = 1; const o = { id: a.id, name: k ? k.name : a.name }; if (k) o.key = k.key; if (a.icon) o.icon = a.icon; out.push(o); });
      const rank = a => { const i = KNOWN.findIndex(k => k.key === a.key); return i < 0 ? KNOWN.length : i; };
      return this.order(out.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'tr')));
    },
    /* Son kullanılan başta. Telefondan açılanları servis bildirir. */
    use: S.db.get('appUse', {}),
    order(l) { const t = a => this.use[a.key || a.id] || 0; return l.map((a, i) => [a, i]).sort((x, y) => t(y[0]) - t(x[0]) || x[1] - y[1]).map(x => x[0]); },
    used(a, when) { const k = byId(a), id = a.key || (k ? k.key : a.id); if ((this.use[id] || 0) >= (when || Date.now())) return; this.use[id] = when || Date.now(); S.db.set('appUse', this.use); },
    sort() { const l = this.order(this.list); if (l.some((a, i) => a !== this.list[i])) { this.list = l; S.db.set('apps', l); this.listeners.forEach(f => f()); } },
    /* Klasör adına göre logo: önce TV'deki uygulamanınki, yoksa bizimki */
    brand(name) {
      const f = S.fold(name).replace(/[^a-z0-9+]/g, ''), own = BRAND.find(b => b[0] === f); if (own && own[1] && KNOWN.some(k => k.key === own[1])) return this.list.find(a => a.key === own[1]) || { key: own[1], name };
      const app = f.length > 2 && this.list.find(a => a.icon && a.key !== 'xb' && S.fold(a.name).replace(/[^a-z0-9+]/g, '').startsWith(f)); return app || (own && own[2] ? { name, icon: 'logo/' + own[2] + '.jpg' } : null);
    },
    where(key) { const k = KNOWN.find(x => x.key === key); return k && k.on || ''; },
    /* w: kutunun rem genişliği. Köşeyi resmin kendisi yuvarlar: TV, kutunun yuvarlak köşesiyle tuvali kırpmıyor. */
    logo(a, w) {
      const k = KNOWN.find(x => x.key === a.key), face = S.el('div', { class: 'face k-' + (k ? k.key : 'other') });
      const draw = () => { if (k) face.innerHTML = '<svg viewBox="0 0 220 134" aria-hidden="true">' + k.art + '</svg>'; else face.appendChild(S.el('b', { text: a.name })); };
      if (!a.icon || (k && k.drawn)) draw(); else this.real(a.icon).then(c => { if (!c) return draw(); const m = S.el('canvas'); m.width = c.width; m.height = c.height; round(m.getContext('2d'), c.width, c.height, 2.6 / (1.11 * (w || 18)) * c.width).drawImage(c, 0, 0); face.appendChild(m); });
      return face;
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
  function round(g, w, h, r) { g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.closePath(); g.clip(); return g; }
  function fit(i) {
    const W = 384, H = 234, N = 96, sw = i.naturalWidth, sh = i.naturalHeight, small = S.el('canvas'), c = S.el('canvas'); small.width = small.height = N; c.width = W; c.height = H;
    const g = small.getContext('2d'), o = c.getContext('2d'); g.drawImage(i, 0, 0, N, N);
    const d = g.getImageData(0, 0, N, N).data, clear = d[(4 * N + 4) * 4 + 3] < 200, diff = (a, b) => Math.abs(d[a] - d[b]) + Math.abs(d[a + 1] - d[b + 1]) + Math.abs(d[a + 2] - d[b + 2]) + Math.abs(d[a + 3] - d[b + 3]);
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
  const API = 'https://api.tvmaze.com', KEY = {}; KNOWN.forEach(k => (k.web || []).forEach(w => { KEY[w] = k.key; }));
  const GENRE = { Drama: 'Dram', Comedy: 'Komedi', Crime: 'Suç', Thriller: 'Gerilim', 'Science-Fiction': 'Bilim kurgu', Fantasy: 'Fantastik', Action: 'Aksiyon', Adventure: 'Macera', Mystery: 'Gizem', Romance: 'Romantik', Horror: 'Korku', History: 'Tarih', Family: 'Aile', Anime: 'Anime', Music: 'Müzik', Nature: 'Doğa', Food: 'Yemek', Travel: 'Gezi', Sports: 'Spor', War: 'Savaş', Medical: 'Hastane', Supernatural: 'Doğaüstü', Legal: 'Hukuk', Children: 'Çocuk', Western: 'Kovboy', Espionage: 'Casusluk' };
  const TYPE = { Scripted: 14, Documentary: 12, Animation: 10, Reality: 4, Variety: 0, 'Game Show': 0, 'Talk Show': -12, Sports: -45, News: -70, 'Panel Show': -10, 'Award Show': -10 };
  const day = n => new Date(Date.now() + 3 * 3600e3 - n * 864e5).toISOString().slice(0, 10), nap = ms => new Promise(r => setTimeout(r, ms));
  const L = S.latest = {
    days: S.db.get('lat.days', {}), art: S.db.get('lat.art', {}), at: S.db.get('lat.at', 0), top: {}, listeners: [],
    on(f) { this.listeners.push(f); },
    async load() {
      if (this.busy || Date.now() - this.at < 6 * 3600e3) return; this.busy = true;
      try {
        for (let n = 0; n < 21; n++) {
          const d = day(n), want = Apps.list.filter(a => a.key && KNOWN.find(k => k.key === a.key).web).map(a => a.key);
          if (n > 9 && want.every(k => (this.top[k] || []).length > 4)) break;
          if (this.days[d] && n > 1) continue;
          const r = await fetch(API + '/schedule/web?date=' + d); if (!r.ok) { if (r.status === 429) { await nap(6000); n--; } continue; }
          this.days[d] = (await r.json()).map(e => this.slim(e, d)).filter(Boolean);
          if (n % 3 === 2) this.build(); await nap(450);
        }
        Object.keys(this.days).forEach(d => { if (d < day(22)) delete this.days[d]; });
        this.at = Date.now(); S.db.set('lat.days', this.days); S.db.set('lat.at', this.at);
      } catch (e) { console.warn('Yeni bölümler alınamadı', e); }
      this.busy = false; this.build(); this.warm();
    },
    slim(e, d) {
      const s = e._embedded && e._embedded.show, k = s && s.webChannel && KEY[s.webChannel.name]; if (!k || !s.image) return null;
      return { k, id: s.id, t: s.name, s: e.season, n: e.number, d, img: e.image ? e.image.original : '', po: s.image.original, w: (s.weight || 0) + (TYPE[s.type] || 0) + (s.language === 'Turkish' ? 40 : s.language === 'English' ? 8 : 0), g: (s.genres || []).slice(0, 2).map(x => GENRE[x]).filter(Boolean) };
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
    of(key) {
      const mine = key === 'yt' ? S.link.links.filter(l => l.kind === 'youtube').map(l => (l.url.match(/(?:v=|youtu\.be\/|shorts\/|live\/)([\w-]{11})/) || [])[1]).filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 2).map(v => ({ id: 'y' + v, v, t: 'YouTube videosu', bg: 'https://i.ytimg.com/vi/' + v + '/maxresdefault.jpg', po: 'https://i.ytimg.com/vi/' + v + '/hqdefault.jpg', g: [] })) : [];
      return mine.concat(this.top[key] || []).slice(0, 6);
    }
  };
  L.build();
})();
