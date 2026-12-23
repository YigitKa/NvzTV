'use strict';
/* GitHub Pages demosu: TV uygulamasını sunucusuz, tarayıcıda çalıştırır.
   - IPTV isteklerini sahte yanıtlarla karşılar (fake-iptv.js), film/dizileri TVmaze afişleriyle süsler.
   - Telefon servisini (SSE + /ui/*) susturur; uygulama servis bekleyip hata vermez.
   - Açılışta örnek listeyi ve şehri yükler. Gerçek bir TV ya da kurulum gerekmez. */
(function () {
  const F = window.NVZ_FAKE; if (!F) { console.error('fake-iptv.js yüklenmedi'); return; }
  const ROOT = new URL('.', document.currentScript.src).href;      // demo kökü (Pages alt yolu dahil)
  const API = ROOT + 'demo-api';                                   // sahte Xtream sunucusu
  const ORIGIN = location.origin;                                  // uygulamanın servis tabanı (SUPERAPP_BASE)
  const PLAYLIST = { type: 'xtream', server: API, user: 'test', pass: 'gizli&1', name: 'demo' };
  const PLACE = { name: 'Ankara', lat: 39.91987, lon: 32.85427 };

  const realFetch = window.fetch.bind(window);
  const json = d => new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } });

  /* ---- Film ve dizilere gerçek afiş ve arka plan (TVmaze), tasarım gerçeğe yakın görünsün diye. İnternet yoksa çizimler kalır. ---- */
  const TVM = 'https://api.tvmaze.com';
  let shows = [];
  const pics = {};
  const tget = u => realFetch(TVM + u).then(r => (r.ok ? r.json() : []), () => []);
  const back = s => pics[s.id] || (pics[s.id] = tget('/shows/' + s.id + '/images').then(l => { const b = l.filter(i => i.type === 'background' && i.resolutions.original.width >= 1280)[0]; return b ? b.resolutions.original.url : ''; }));
  const ready = Promise.all([tget('/shows?page=0'), tget('/shows?page=1')]).then(l => { shows = [].concat.apply([], l).filter(s => s.image && s.rating.average).sort((a, b) => b.weight - a.weight).slice(0, 320); }).catch(() => {});
  async function dress(q, d) {
    try { await ready; } catch (e) { /* çevrimdışı: çizimler kalır */ }
    if (!shows.length) return d;
    const vod = i => shows[(i * 7 + 40) % shows.length], ser = i => shows[i % shows.length], now = Math.floor(Date.now() / 1000);
    /* Gerçek IPTV listeleri gibi bazı adlara kalite eki koy: kalite rozetini ve kaliteye göre ayırt etmeyi gösterir. */
    const qtag = n => (n % 4 === 0 ? ' 4K' : n % 4 === 1 ? ' FHD' : n % 4 === 2 ? ' HD' : '');
    if (q.action === 'get_vod_streams') d.forEach(v => { const s = vod(v.stream_id - 5000); v.name = s.name + qtag(v.stream_id - 5000); v.stream_icon = s.image.medium; v.rating = s.rating.average; v.added = String(now - (v.stream_id - 5000) * 3600); });
    /* Liste için arka plan çekme (dizi başına bir istek, 300+ istek TVmaze'i hız sınırına sokar). Arka plan yalnızca detayda, teker teker alınır; afiş (cover) zaten gelir. */
    if (q.action === 'get_series') d.forEach(v => { const s = ser(v.series_id - 9000); Object.assign(v, { name: s.name + qtag(v.series_id - 9000 + 2), cover: s.image.medium, rating: s.rating.average, genre: s.genres.slice(0, 2).join(', '), last_modified: String(now - (v.series_id - 9000) * 7200) }); });
    if (q.action === 'get_vod_info') { const s = vod((+q.vod_id) - 5000), b = await back(s); Object.assign(d.info, { genre: s.genres.slice(0, 2).join(', '), rating: s.rating.average, backdrop_path: b ? [b] : [] }); }
    if (q.action === 'get_series_info') { const b = await back(ser((+q.series_id) - 9000)); if (b) Object.keys(d.episodes).forEach(k => d.episodes[k].forEach(e => { (e.info = e.info || {}).movie_image = b; })); }
    return d;
  }

  function fakeApi(url) {
    const u = new URL(url);
    if (u.pathname.endsWith('/player_api.php')) {
      const q = {}; u.searchParams.forEach((v, k) => { q[k] = v; });
      return Promise.resolve(dress(q, F.fakeIptv(q))).then(json);
    }
    return Promise.resolve(json([])); // görseller data: URI, ayrı istek yok
  }

  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url.indexOf(API) === 0) return fakeApi(url);
    if (url.indexOf(ORIGIN + '/ui/') === 0) return Promise.resolve(json({ ok: true, used: {} })); // telefon servisi demoda yok
    return realFetch(input, init);
  };

  /* Telefon servisinin olay akışı (SSE) demoda yok: boş bir akışla değiştir, uygulama sürekli yeniden bağlanmaya çalışmasın. */
  function DemoES() { this.readyState = 1; }
  DemoES.prototype.addEventListener = function () {};
  DemoES.prototype.close = function () { this.readyState = 2; };
  window.EventSource = DemoES;

  /* Uygulama hazır olunca örnek listeyi ve şehri yükle (normalde telefon/servis yapar). */
  (function kick() {
    const S = window.S;
    if (!S || !S.app || !S.app.setPlaylist) return setTimeout(kick, 40);
    try { if (!S.app.source) S.app.setPlaylist(PLAYLIST); } catch (e) { console.warn('demo liste', e); }
    try { if (S.weather && !S.weather.data) S.weather.move(PLACE); } catch (e) {}
    try { if (S.apps && S.apps.load) S.apps.load(); } catch (e) {}
  })();
})();
