'use strict';
/* IPTV kaynakları. Hepsi aynı arayüzü sunar: cats(kind), page(kind, cat, from, n, sort), items(kind, cat), newest(kind), find(kind, q),
   like(item), details(item), episodes(series), now(item) */
(function () {
  const TIMEOUT = 25000;

  async function get(url, ms) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms || TIMEOUT);
    try {
      const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
      if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? 'Sunucu bu hesabı kabul etmedi (' + r.status + ').' : 'Sunucu hata verdi (' + r.status + ').');
      return r;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('Sunucu yanıt vermedi. Biraz sonra tekrar dene.');
      if (e instanceof TypeError) throw new Error('Sunucuya bağlanılamadı. Adresi ve interneti kontrol et.');
      throw e;
    } finally { clearTimeout(t); }
  }

  /* Sağlayıcılar aynı bilgiyi farklı adlarla gönderiyor; tek biçime getir, boşları atla. */
  const score = v => { const n = parseFloat(v); return n > 0 && n <= 10 ? Math.round(n * 10) / 10 : 0; };
  const minutes = v => { if (!v) return 0; const m = String(v).match(/^(\d+):(\d+)(?::\d+)?$/); return m ? +m[1] * 60 + +m[2] : /^\d+$/.test(v) ? Math.round(v / 60) : 0; };
  const names = (v, n) => Array.from(new Set(String(v || '').split(',').map(s => s.trim()).filter(Boolean))).slice(0, n).join(', ');
  function facts(i) {
    const out = {}, put = (k, v) => { if (v) out[k] = v; };
    const back = Array.isArray(i.backdrop_path) ? i.backdrop_path[0] : i.backdrop_path;
    put('plot', String(i.plot || i.description || '').trim()); put('genre', String(i.genre || '').split(/[,/]/).map(s => s.trim()).filter(Boolean).slice(0, 3).join(', '));
    put('year', (String(i.releasedate || i.releaseDate || i.release_date || i.year || '').match(/\d{4}/) || [])[0]); put('rating', score(i.rating));
    put('length', minutes(i.duration_secs || i.duration)); put('director', names(i.director, 2)); put('cast', names(i.cast || i.actors, 5));
    put('trailer', /^[\w-]{11}$/.test(i.youtube_trailer || '') ? i.youtube_trailer : ''); put('back', /^https?:/i.test(back || '') ? back : '');
    if (Array.isArray(i.subtitles) && i.subtitles.length) out.langs = Array.from(new Set(i.subtitles.map(s => s && s.language).filter(Boolean)));
    return out;
  }
  const slim = s => ({ id: s.id, sid: s.sid, kind: 'series', name: s.name, logo: s.logo, back: s.back, year: s.year, genre: s.genre, rating: s.rating, plot: s.plot });
  const arr = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);

  /* ----- Büyük listeler: gerçek bir listede 25 bin film 30 MB tutuyor. Hepsi ayrı bir iş parçacığında durur, ekrana yalnızca
     gösterilecek parça gelir. Bu işlev metne çevrilip orada çalıştırılır: dışarıdaki hiçbir şeyi kullanamaz. ----- */
  function engine() {
    const K = {}, fold = s => String(s || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
    const list = (v, n) => Array.from(new Set(String(v || '').split(/[,/]/).map(s => s.trim()).filter(Boolean))).slice(0, n).join(', ');
    const adult = /adult|yetiskin|xxx|\+18|18\+/;
    /* Kanal adı: "TR.TRT 1 4K vɪᴘ" → TRT 1 ve 4K. "[(TR SPOR)VIP PACK]" gibi satırlar kanal değil, sağlayıcının ara başlığı. */
    const divider = /^\s*(\[\(.*|[#=*_|•●►▬═-]{2,}.*)$/, mark = /(?:^|\s)(8K|4K|UHD|FHD|HD|SD|HEVC|H\.?265|RAW|50 ?FPS)(?=\s|$)/gi;
    const channel = raw => { let q = ''; const n = String(raw || '').replace(/\S*[ᴀ-ᵥɪʙ-ʟɴʀꜰ]{2,}\S*/g, ' ').replace(/\bVIP\b/gi, ' ').replace(/^\s*[A-Z]{2,3}\s*[.:|]\s*/, '').replace(mark, (m, t) => { q = q || t.toUpperCase().replace('UHD', '4K').replace('FHD', 'Full HD'); return ' '; }).replace(/\(\s*\)|\[\s*\]/g, ' ').replace(/\s+/g, ' ').trim(); return { name: n || String(raw || 'Adsız'), q }; };
    /* Sağlayıcı bazı kanallara başkasının akışını bağlamış (beIN Movies Turk ← 24.tr). Akışın adı kanalın adına hiç benzemiyorsa gösterilmez. */
    const core = s => fold(s).replace(/[^a-z0-9]/g, ''), own = (id, name) => {
      const a = core(String(id).replace(/\.\w{2,3}$/, '')), b = core(name); if (!a || !b || /^\d{4,}$/.test(a) || a.includes(b) || b.includes(a)) return !!a;
      for (let i = 0; i + 3 <= a.length; i++) if (b.includes(a.slice(i, i + 3))) return true; return false;
    };
    const film = (name, year) => { const m = String(name).match(/^(.*\S)\s*[([](\d{4})[)\]]\s*$/); return { name: m ? m[1] : String(name), year: (String(year || '').match(/\d{4}/) || [])[0] || (m ? m[2] : undefined) }; };
    const make = {
      live: s => (divider.test(s.name || '') ? null : Object.assign({ id: 'x:live:' + s.stream_id, sid: s.stream_id, num: s.num, logo: s.stream_icon, epg: own(s.epg_channel_id || '', channel(s.name).name) }, channel(s.name))),
      vod: s => Object.assign({ id: 'x:vod:' + s.stream_id, sid: s.stream_id, logo: s.stream_icon, added: +s.added || 0, rating: +s.rating || 0, genre: list(s.genre, 3), plot: String(s.plot || '').trim().slice(0, 420), length: +s.episode_run_time || 0, director: list(s.director, 2), cast: list(s.cast, 5), trailer: s.youtube_trailer, ext: s.container_extension || 'mp4' }, film(s.title || s.name || 'Adsız', s.year || s.release_date)),
      series: s => Object.assign({ id: 'x:series:' + s.series_id, sid: s.series_id, logo: s.cover, back: [].concat(s.backdrop_path || [])[0], added: +s.last_modified || 0, rating: +s.rating || 0, genre: list(s.genre, 3), plot: String(s.plot || '').trim().slice(0, 420), director: list(s.director, 2), cast: list(s.cast, 5), trailer: s.youtube_trailer }, film(s.title || s.name || 'Adsız', s.year || s.releaseDate || s.release_date))
    };
    const clean = i => { i.rating = i.rating > 0 && i.rating <= 10 ? Math.round(i.rating * 10) / 10 : 0; for (const k in i) if (i[k] === '' || i[k] === undefined || i[k] === null || i[k] === 0) delete i[k]; return i; };
    function put(kind, items, cats) {
      const shut = new Set(cats.filter(c => adult.test(fold(c.name))).map(c => c.id)), by = {};
      items.forEach((i, n) => { i.at = n; i.shut = i.cats.some(c => shut.has(c)); i.cats.forEach(c => (by[c] = by[c] || []).push(i)); });
      K[kind] = { items, by, sorted: {} }; const say = {}; Object.keys(by).forEach(c => { say[c] = kind === 'live' ? by[c].length : new Set(by[c].map(i => fold(i.name) + '|' + (i.year || ''))).size; }); return { n: items.length, say };
    }
    const ORDER = { panel: (a, b) => a.at - b.at, fresh: (a, b) => (b.added || 0) - (a.added || 0) || a.at - b.at, best: (a, b) => (b.rating || 0) - (a.rating || 0) || (b.added || 0) - (a.added || 0), year: (a, b) => (b.year || 0) - (a.year || 0) || (b.added || 0) - (a.added || 0), name: (a, b) => (a.key = a.key || fold(a.name)).localeCompare(b.key = b.key || fold(b.name)) };
    /* Aynı filmin iki kopyası (farklı dosya) yan yana gösterilmez. */
    const single = l => { const had = new Set(); return l.filter(i => { const k = (i.key || (i.key = fold(i.name))) + '|' + (i.year || ''); return had.has(k) ? false : had.add(k); }); };
    const SAME = { 'Bilim Kurgu': 'Bilim-Kurgu', Drama: 'Dram', 'Aksiyon & Macera': 'Aksiyon', Action: 'Aksiyon', Comedy: 'Komedi', Crime: 'Suç', Adventure: 'Macera' }, tags = i => i.tags || (i.tags = Array.from(new Set(String(i.genre || '').split(', ').filter(Boolean).map(g => SAME[g] || g))));
    const out = l => l.map(i => { const o = Object.assign({}, i); delete o.at; delete o.key; delete o.shut; delete o.tags; return o; });
    return function (m) {
      if (m.op === 'load') {
        let raw = JSON.parse(m.text !== undefined ? m.text : new TextDecoder().decode(m.buf)); m.buf = m.text = null; if (!Array.isArray(raw)) raw = Object.values(raw || {});
        const items = [], once = new Map(); for (let n = 0; n < raw.length; n++) { const s = raw[n], i = s && make[m.kind](s); raw[n] = null; if (!i) continue; i.kind = m.kind; i.cats = [s.category_id].concat(s.category_ids || []).filter(c => c !== null && c !== undefined).map(String); const same = once.get(i.id); if (same) { same.cats = same.cats.concat(i.cats); continue; } once.set(i.id, i); items.push(clean(i)); } /* sağlayıcı aynı filmi her kategorisi için bir daha yazıyor */
        items.forEach(i => { i.cats = Array.from(new Set(i.cats)); });
        return put(m.kind, items, m.cats);
      }
      if (m.op === 'put') return put(m.kind, m.items.filter(i => m.kind !== 'live' || !divider.test(i.name)).map(i => clean(Object.assign(i, m.kind === 'live' ? channel(i.name) : film(i.name, i.year), { cats: [i.cat] }))), m.cats);
      const k = K[m.kind]; if (!k) return m.op === 'page' ? { items: [], total: 0 } : [];
      /* Klasörün içindeki türler, kalabalıktan seyreğe. Türü olmayanlar ya da türü çok seyrek olanlar '?' altında toplanır. */
      const kinds = cat => { const c = k.kinds || (k.kinds = {}); if (c[cat]) return c[cat]; const l = single(k.by[cat] || []), n = {}; l.forEach(i => tags(i).forEach(g => { n[g] = (n[g] || 0) + 1; })); const keep = Object.keys(n).filter(g => n[g] >= Math.max(3, Math.min(8, l.length / 60))).sort((a, b) => n[b] - n[a]), rest = l.filter(i => !tags(i).some(g => keep.includes(g))).length; return (c[cat] = { keep, list: keep.map(g => ({ genre: g, n: n[g] })).concat(rest ? [{ genre: '?', n: rest }] : []) }); };
      if (m.op === 'kinds') return kinds(m.cat).list;
      if (m.op === 'page') {
        const sort = m.sort || (m.kind === 'live' ? 'panel' : 'fresh'), key = m.cat + ' ' + sort, whole = k.sorted[key] || (k.sorted[key] = (l => (m.kind === 'live' ? l : single(l)))((k.by[m.cat] || []).slice().sort(ORDER[sort])));
        let all = whole; if (m.genre) { const gk = key + ' ' + m.genre, keep = m.genre === '?' ? kinds(m.cat).keep : null; all = k.sorted[gk] || (k.sorted[gk] = whole.filter(i => (keep ? !tags(i).some(g => keep.includes(g)) : tags(i).includes(m.genre)))); }
        return { items: out(all.slice(m.from || 0, (m.from || 0) + (m.n || 1e6))), total: all.length };
      }
      const open = k.items.filter(i => !i.shut);
      if (m.op === 'newest') return out(single(open.filter(i => i.added).sort(ORDER.fresh).slice(0, m.n * 6)).slice(0, m.n));
      /* Eski kayıtlar: önce numarası, yoksa adı ve yılı tutan film */
      if (m.op === 'get') return m.want.map(w => { const f = film(w.name || ''), n = fold(f.name), hit = (w.sid && k.items.find(i => String(i.sid) === w.sid)) || k.items.find(i => (i.key || (i.key = fold(i.name))) === n && (!f.year || !i.year || i.year === f.year)); return hit ? out([hit])[0] : null; });
      if (m.op === 'one') { const i = k.items.find(x => x.id === m.id); return i ? out([i])[0] : null; }
      if (m.op === 'like') { const own = new Set(String(m.genre || '').split(', ').filter(Boolean)), near = i => String(i.genre || '').split(', ').filter(g => own.has(g)).length; return own.size ? out(single(open).filter(i => i.id !== m.id && i.logo && i.rating >= 6 && near(i) >= Math.min(2, own.size)).map(i => { i.near = near(i) * 2 + i.rating / 2 + (m.year && i.year ? Math.max(0, 2 - Math.abs(i.year - m.year) / 4) : 0); return i; }).sort((a, b) => b.near - a.near).filter(i => fold(i.name) !== m.name)).slice(0, m.n) : []; }
      if (m.op === 'find') { const ws = [m.q].concat(m.also || []).map(q => fold(q).split(/[\s:.,-]+/).filter(Boolean)).filter(w => w.length), w = ws[0] || ['']; return out(open.filter(i => { const n = i.key || (i.key = fold(i.name)); return ws.some(w => w.every(x => n.includes(x))); }).sort((a, b) => b.key.startsWith(w[0]) - a.key.startsWith(w[0]) || (b.added || 0) - (a.added || 0) || a.at - b.at).reduce((l, i) => { if (m.kind === 'live' || !l.had.has(i.key + i.year)) { l.had.add(i.key + i.year); l.push(i); } return l; }, Object.assign([], { had: new Set() })).slice(0, m.n)); }
      return [];
    };
  }
  S.engine = engine;

  /* İki kaynağın ortak yüzü: soruları iş parçacığına (yoksa buradaki kopyasına) sorar. */
  class Base {
    ask(m, move) {
      if (this.worker === undefined) {
        this.worker = null; this.jobs = new Map(); this.n = 0;
        try {
          if (window.Worker && window.Blob && this.far) this.worker = new Worker(URL.createObjectURL(new Blob(['var f=(' + engine + ')();onmessage=function(e){var o;try{o={id:e.data.id,r:f(e.data.m)}}catch(x){o={id:e.data.id,x:String(x)}}postMessage(o)}'], { type: 'text/javascript' })));
        } catch (e) { this.worker = null; }
        if (this.worker) this.worker.onmessage = e => { const j = this.jobs.get(e.data.id); this.jobs.delete(e.data.id); if (j) e.data.x ? j.no(new Error('Liste okunamadı.')) : j.ok(e.data.r); };
        else this.near = engine();
      }
      if (!this.worker) return new Promise(ok => ok(this.near(m)));
      return new Promise((ok, no) => { const id = ++this.n; this.jobs.set(id, { ok, no }); this.worker.postMessage({ id, m }, move || []); });
    }
    fit(i) { if (i.kind === 'live') { const art = S.tvLogo(i.name, this.lands && this.lands[i.cats[0]]); if (art) { i.logo2 = i.logo; i.logo = art; } } return this.dress(i); }
    async kinds(kind, cat) { await this.ready(kind); return this.ask({ op: 'kinds', kind, cat }); }
    async page(kind, cat, from, n, sort, genre) { await this.ready(kind); const r = await this.ask({ op: 'page', kind, cat, from, n, sort, genre }); r.items = r.items.map(i => this.fit(i)); return r; }
    async items(kind, cat) { return (await this.page(kind, cat, 0, 0)).items; }
    async newest(kind, n) { await this.ready(kind); return (await this.ask({ op: 'newest', kind, n: n || 20 })).map(i => this.fit(i)); }
    async one(kind, id) { await this.ready(kind); const i = await this.ask({ op: 'one', kind, id }); return i ? this.fit(i) : null; }
    async find(kind, q, n) { await this.ready(kind); return (await this.ask({ op: 'find', kind, q, also: kind === 'live' ? [] : S.alias(q), n: n || 60 })).map(i => this.fit(i)); }
    /* Yerli yapım mı? Listedeki kaydın klasörlerinden ve oyuncularından anlaşılır (ek istek yapılmaz). */
    async local(it) {
      await this.ready(it.kind); const [full] = await this.ask({ op: 'get', kind: it.kind, want: [{ sid: String(it.sid || ''), name: it.name }] }), cats = full && full.cats || [];
      return S.turkish(Object.assign({}, it, full), (await this.cats(it.kind)).filter(c => cats.includes(c.id)).map(c => c.name));
    }
    async like(it, n) { await this.ready(it.kind); return (await this.ask({ op: 'like', kind: it.kind, id: it.id, name: S.fold(it.name), genre: it.genre, year: +it.year || 0, n: n || 12 })).map(i => this.fit(i)); }
    /* Düz M3U'dan kalma yarım filmlerin tam kaydı bulunur; konu, puan, geniş görsel gelir. */
    async adopt() {
      const old = Object.keys(S.lib.progress).map(k => S.lib.progress[k]).filter(p => p.item.kind === 'vod' && !/^x:/.test(p.item.id)), sid = p => (/\/(\d+)(?:\.\w+)?(?:\?.*)?$/.exec((p.item.urls || [])[0] || '') || [])[1]; if (!old.length) return 0;
      await this.ready('vod'); const got = await this.ask({ op: 'get', kind: 'vod', want: old.map(p => ({ sid: sid(p), name: p.item.name })) }); let n = 0;
      old.forEach((p, x) => { const i = got[x]; if (!i) return; Object.keys(S.lib.progress).forEach(k => { if (S.lib.progress[k] === p) delete S.lib.progress[k]; }); p.item = this.fit(i); S.lib.progress[i.id] = p; n++; }); if (n) S.db.set('progress', S.lib.progress); return n;
    }
    /* Kategoriler, panelin sırasıyla; yetişkin olanlar en sonda durur ve aramaya, yenilere karışmaz. */
    async cats(kind) { const [c, r] = await Promise.all([this.rawCats(kind), this.ready(kind)]), last = x => +/adult|yetiskin|xxx|\+18|18\+/.test(S.fold(x.name)); return c.filter(x => r.say[x.id]).map(x => Object.assign({ n: r.say[x.id] }, S.catName(x.name, kind), { id: x.id, raw: x.name })).sort((a, b) => last({ name: a.raw }) - last({ name: b.raw })); }
    setLands(cats) { this.lands = {}; cats.forEach(c => { this.lands[c.id] = S.catName(c.name, 'live').land || 'TR'; }); }
    dress(i) { return i; }
    async renew() {} // bölümleri bir dahaki soruda sunucudan yeniden al
    end() { if (this.worker) this.worker.terminate(); this.worker = undefined; }
  }

  /* ----- Xtream hesabı ----- */
  class Xtream extends Base {
    constructor(p) { super(); this.p = p; this.cache = {}; this.far = true; this.at = {}; }
    url(action, extra) { return this.p.server + '/player_api.php?' + new URLSearchParams(Object.assign({ username: this.p.user, password: this.p.pass }, action ? { action } : {}, extra)); }
    api(action, extra) { return get(this.url(action, extra), 60000).then(r => r.json()).catch(e => { throw e instanceof SyntaxError ? new Error('Sunucudan anlaşılmayan bir yanıt geldi. Adres doğru mu?') : e; }); }
    once(key, make) { return this.cache[key] || (this.cache[key] = make().catch(e => { delete this.cache[key]; throw e; })); }
    login() {
      return this.once('login', async () => {
        const r = await this.api();
        const u = r && r.user_info;
        if (!u || String(u.auth) === '0') throw new Error('Kullanıcı adı ya da şifre yanlış.');
        if (u.status && u.status !== 'Active') throw new Error('IPTV aboneliğin aktif değil (' + u.status + ').');
        return u;
      });
    }
    rawCats(kind) { return this.once('cats' + kind, async () => { await this.login(); return arr(await this.api({ live: 'get_live_categories', vod: 'get_vod_categories', series: 'get_series_categories' }[kind])).map(c => ({ id: String(c.category_id), name: c.category_name || 'Diğer' })); }); }
    ready(kind) {
      return this.once('all' + kind, async () => {
        const cats = await this.rawCats(kind), r = await get(this.url({ live: 'get_live_streams', vod: 'get_vod_streams', series: 'get_series' }[kind]), 90000), buf = await r.arrayBuffer(); if (kind === 'live') this.setLands(cats);
        const got = await this.ask({ op: 'load', kind, buf, cats }, [buf]); this.at[kind] = Date.now(); return got;
      });
    }
    /* TV günlerce açık kalabiliyor: altı saatten eski liste, sekmeye girilince arkada tazelenir. */
    stale(kind) { if (!this.at[kind] || Date.now() - this.at[kind] < 6 * 3600e3) return false; delete this.cache['all' + kind]; delete this.cache['cats' + kind]; delete this.at[kind]; return true; }
    dress(i) {
      const u = this.p.server, auth = '/' + encodeURIComponent(this.p.user) + '/' + encodeURIComponent(this.p.pass) + '/' + i.sid;
      if (i.kind === 'live') i.urls = [u + '/live' + auth + '.m3u8', u + '/live' + auth + '.ts']; if (i.kind === 'vod') i.urls = [u + '/movie' + auth + '.' + i.ext]; return i;
    }
    async renew(series) { delete this.cache['ep' + series.sid]; }
    async episodes(series) {
      const { server, user, pass } = this.p;
      const r = await this.once('ep' + series.sid, () => this.api('get_series_info', { series_id: series.sid }));
      const eps = r.episodes || {}, bare = t => (/^(\d+|(bölüm|episode|part)\s*\d+|\d+\s*\.?\s*bölüm)$/i.test(t) ? '' : t);
      return Object.keys(eps).sort((a, b) => a - b).map(n => ({
        id: n, name: n + '. sezon',
        items: arr(eps[n]).map(e => ({
          id: 'x:ep:' + e.id, kind: 'ep', num: e.episode_num, season: +n, series: series.name, show: slim(series),
          logo: (e.info && e.info.movie_image) || series.back || series.logo, plot: (e.info && e.info.plot) || '', length: minutes(e.info && (e.info.duration_secs || e.info.duration)), date: (e.info && (e.info.release_date || e.info.releasedate)) || '',
          name: bare(S.cleanEpisode(e.title, series.name)) || e.episode_num + '. bölüm',
          title: series.name + ', ' + n + '. sezon ' + e.episode_num + '. bölüm',
          urls: [server + '/series/' + encodeURIComponent(user) + '/' + encodeURIComponent(pass) + '/' + e.id + '.' + (e.container_extension || 'mp4')]
        }))
      }));
    }
    async details(item) {
      if (!item.sid) return item;
      if (item.kind === 'series') {
        const r = await this.once('ep' + item.sid, () => this.api('get_series_info', { series_id: item.sid }));
        return Object.assign({}, item, facts(r.info || {}));
      }
      const r = await this.once('vod' + item.sid, () => this.api('get_vod_info', { vod_id: item.sid }));
      return Object.assign({}, item, facts(r.info || {}));
    }
    now(item) {
      if (!item.sid || item.kind !== 'live' || item.epg === undefined) return Promise.resolve([]);
      const c = this.guide || (this.guide = new Map()), hit = c.get(item.sid);
      if (hit && Date.now() - hit.at < 4 * 60e3) return hit.data;
      const data = this.epg(item).catch(() => []);
      const rec = { at: Date.now(), data }; data.then(v => { rec.v = v; }); c.set(item.sid, rec); if (c.size > 400) c.delete(c.keys().next().value);
      return data;
    }
    /* Az önce okunan program: söz değil, elde olan (yoksa null) */
    known(item) { const h = this.guide && this.guide.get(item.sid); return h && h.v && Date.now() - h.at < 4 * 60e3 ? h.v.filter(e => e.end > Date.now()) : null; }
    async epg(item) {
      const r = await this.api('get_short_epg', { stream_id: item.sid, limit: 6 });
      const text = b => { try { return new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0))).trim(); } catch (e) { return ''; } };
      return arr(r && r.epg_listings).map(e => ({ title: text(e.title), plot: text(e.description), start: e.start_timestamp * 1000, end: e.stop_timestamp * 1000 })).filter(e => e.title && e.end > Date.now()).sort((a, b) => a.start - b.start);
    }
  }

  /* Türlerin ekrandaki adı */
  const GENRE = { 'Bilim-Kurgu': 'Bilim kurgu', 'Bilim Kurgu & Fantazi': 'Bilim kurgu ve fantastik', 'Savaş & Politik': 'Savaş ve politika', 'TV film': 'TV filmleri', 'Gerçeklik': 'Gerçek hayat', Talk: 'Söyleşi', 'Vahşi Batı': 'Vahşi Batı', 'Pembe Dizi': 'Pembe dizi' };
  S.genreName = (g, kind) => (g === '?' ? (kind === 'vod' ? 'Diğer filmler' : 'Diğer diziler') : GENRE[g] || g);
  /* Listede film kimi zaman Türkçe, kimi zaman özgün adıyla durur: biri yazılınca ötekiyle de aranır. */
  const TWIN = 'avengers=yenilmezler|lord of the rings=yuzuklerin efendisi|fast furious=hizli ofkeli|spider-man=orumcek adam|spiderman=orumcek adam|iron man=demir adam|ant-man=karinca adam|black panther=kara panter|black widow=kara dul|captain america=kaptan amerika|guardians of the galaxy=galaksinin koruyuculari|dark knight=kara sovalye|wonder woman=wonder woman|suicide squad=intihar timi|justice league=adalet birligi|pirates of the caribbean=karayip korsanlari|hunger games=aclik oyunlari|mission impossible=gorevimiz tehlike|star wars=yildiz savaslari|planet of the apes=maymunlar cehennemi|ice age=buz devri|toy story=oyuncak hikayesi|lion king=aslan kral|frozen=karlar ulkesi|beauty and the beast=guzel ve cirkin|how to train your dragon=ejderhani nasil egitirsin|despicable me=cilgin hirsiz|minions=minyonlar|finding nemo=kayip balik nemo|finding dory=kayip balik dori|inside out=ters yuz|monsters inc=sevimli canavarlar|incredibles=inanilmaz aile|ratatouille=ratatuy|puss in boots=cizmeli kedi|snow white=pamuk prenses|little mermaid=kucuk deniz kizi|tangled=karmakarisik|home alone=evde tek basina|scary movie=korkunc bir film|conjuring=korku seansi|insidious=ruhlar bolgesi|final destination=son durak|quiet place=sessiz bir yer|interstellar=yildizlararasi|inception=baslangic|gladiator=gladyator|godfather=baba|shawshank redemption=esaretin bedeli|green mile=yesil yol|fight club=dovus kulubu|prestige=prestij|shutter island=zindan adasi|silence of the lambs=kuzularin sessizligi|back to the future=gelecege donus|devil wears prada=seytan marka giyer|knives out=bicaklar cekildi|twilight=alacakaranlik|now you see me=sihirbazlar cetesi|expendables=cehennem melekleri|taken=takip|saw=testere|cars=arabalar|walking dead=yuruyen oluler|game of thrones=taht oyunlari|squid game=kalamar oyunu|money heist=la casa de papel'.split('|').map(p => p.split('='));
  S.alias = q => { const f = S.fold(q).replace(/^the /, '').replace(/[^a-z0-9]+/g, ' ').trim(), fits = side => { const s = side.replace(/[^a-z0-9]+/g, ' '); return s === f || f.startsWith(s + ' ') || (f.length > 3 && s.startsWith(f)); }; return TWIN.reduce((l, [a, b]) => { if (fits(a)) l.push(b); else if (fits(b)) l.push(a); return l; }, []).filter((x, i, l) => l.indexOf(x) === i).slice(0, 4); };

  /* Kategori adları sağlayıcıdan "AKSiYON-ACTION", "DE.GERMANY", "4K MOVIES vɪᴘ" gibi gelir. */
  const LAND = { EN: 'GB', UK: 'GB', SR: 'RS' }, TOPIC = [[/^(spor|sports?)$/, 'Spor'], [/^ulusal|national/, 'Ulusal'], [/^sinema|^cinema|^movies?$/, 'Sinema'], [/^belgesel|^docu/, 'Belgesel'], [/^haber|^news/, 'Haber'], [/^cocuk|^kids?/, 'Çocuk'], [/^muzik|^music/, 'Müzik'], [/^yerel|^local/, 'Yerel'], [/^radyo|^radio/, 'Radyo']];
  const TITLE = [[/^yeni (yuklenen|eklenen)|^son eklenen/, 'Yeni eklenenler'], [/^4k movies/, '4K filmler'], [/^3d movies/, '3D filmler'], [/^box movies/, 'Gişe filmleri'], [/^imdb top 250/, 'IMDb ilk 250'], [/^tv film/, 'TV filmleri'], [/^diziler$/, 'Yeni ve güncel'], [/^netflix/, 'Netflix'], [/^disney/, 'Disney+'], [/^amazon|^prime video/, 'Prime Video'], [/^hbo/, 'HBO Max'], [/^apple/, 'Apple TV+'], [/^turkcell|^tv\+/, 'TV+'], [/^bein/, 'beIN Connect'], [/^tabii/, 'tabii'], [/^gain/, 'GAİN'], [/^exxen/, 'Exxen'], [/^mubi/, 'MUBI'], [/^reel ?shorts/, 'ReelShorts'], [/^vahsi bati/, 'Vahşi Batı'], [/^tiyatro/, 'Tiyatro'], [/^final$/, 'Final yapanlar'], [/^adult live/, 'Yetişkin'], [/^adult/, 'Yetişkin'], [/^live webcam/, 'Canlı kameralar'], [/^sinema saloon/, 'Sinema salonu']];
  S.catName = function (raw, kind) {
    const t = String(raw || '').replace(/\S*[ᴀ-ᵥɪʙ-ʟɴʀꜰ]{2,}\S*/g, ' ').replace(/\s+/g, ' ').trim(), land = kind === 'live' && t.match(/^([A-Z]{2})\s*[.:|-]\s*(.+)$/);
    const nice = s => { const f = S.fold(s), hit = TITLE.find(x => x[0].test(f)); if (hit) return hit[1]; if (s !== s.toUpperCase().replace(/İ/g, 'i') && s !== s.replace(/i/g, 'İ').toLocaleUpperCase('tr').replace(/İ/g, 'i') && /[a-zçğıöşü]{2}/.test(s)) return s; const w = s.replace(/I/g, 'i').toLocaleLowerCase('tr'); return w.charAt(0).toLocaleUpperCase('tr') + w.slice(1); };
    if (land) {
      const f = S.fold(land[2]), topic = TOPIC.find(x => x[0].test(f)), code = LAND[land[1]] || land[1]; let country = '';
      try { country = new Intl.DisplayNames(['tr'], { type: 'region' }).of(code); } catch (e) { /* eski motor */ }
      if (code === 'TR') return { name: topic ? topic[1] : nice(land[2]), land: 'TR' };
      if (code === 'SA') country = 'Arap ülkeleri'; if (code === 'GB') country = 'İngiltere'; if (country && country !== code) return { name: country + (topic ? ', ' + topic[1].toLocaleLowerCase('tr') : ''), land: code };
      return { name: nice(land[2]), land: code };
    }
    const two = t.match(/^(.+?)\s*-\s*[A-Z ]{3,}$/); return { name: nice(two && /^[^a-z]*$/.test(two[1].replace(/i/g, '')) ? two[1] : t) };
  };

  /* Kanal logosu: önce kendi ülkesinin arşivi, sonra uluslararası olanlar. "beIN SPORTS 1 Yedek" → beIN SPORTS 1 → beIN SPORTS. */
  const LOGO_AT = 'https://cdn.jsdelivr.net/gh/tv-logo/tv-logos@main/countries/', shelf = {}, SAME = { number1: 'nr1', number1turk: 'nr1turk', '360': '360', '24': '24', kanal24: '24', tv360: '360', anadolu: 'anadoludernek', nationalgeographic: 'nationalgeographic' };
  const plain = s => { const k = S.fold(s).replace(/[^a-z0-9]/g, ''), a = k.replace(/(hd|fhd|uhd|4k)$/, '') || k; return a.length > 4 ? a.replace(/tv$/, '') : a; };
  const rack = land => shelf[land] || (shelf[land] = (() => { const m = new Map(), l = S.LOGOS && S.LOGOS[land]; if (l) l[2].split(' ').sort((a, b) => /-hd\b/.test(a) - /-hd\b/.test(b)).forEach(n => { const bare = n.replace(/!$/, ''), k = plain(bare.split('/').pop()); if (!m.has(k)) m.set(k, l[0] + '/' + (n === bare ? n + '-' + l[1] : bare) + '.png'); }); return m; })());
  const WORLD = /^(bein|eurosport|natgeo|nationalgeo|discovery|dmax|tlc|bbc|cnn|cnbc|france24|aljazeera|cartoon|nick|disney|euronews|bloomberg|mtv|history|animalplanet|lovenature|viasat|filmbox|sky|dazn|boomerang|babytv|duck|travel|crime|fashion|stingray|docubox|fightbox|fastnfun|filmbox|trace|mezzo|englishclub|nasa|redbull|nba|nfl)/;
  S.tvLogo = function (name, land) {
    if (!S.LOGOS) return ''; let k = plain(name); const back = /^(TR|AZ)$/.test(land || 'TR') ? ['FR', 'GB', 'DE', 'US', 'NL', 'RO', 'PL'] : ['GB', 'US', 'DE', 'FR'];
    for (let i = 0; i < 3 && k.length > 1; i++) {
      const key = SAME[k] || k, from = [land || 'TR', 'XX'].concat(land === 'AT' || land === 'CH' ? ['DE'] : land === 'BA' ? ['RS', 'HR'] : land === 'QA' || land === 'IQ' ? ['SA', 'AE'] : [], WORLD.test(key) ? back : []); for (const l of from) { const hit = rack(l).get(key); if (hit) return LOGO_AT + hit; }
      const less = k.replace(/(yedek|auto|cep|plus|live|raw|event|backup)+\d*$/, '').replace(i ? /\d+$/ : /$^/, ''); if (less !== k) { k = less; continue; } if (i) break;
    }
    return '';
  };
  /* Logosu bulunmayan kanala harf rozeti: "Lider Haber" → LH, "Exxen 3" → EX3 */
  S.mono = function (name) {
    let w = String(name || '').replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean); if (w.length > 1) w = w.filter((x, i) => !i || !/^tv$/i.test(x)); if (w.length > 1 && /^\d+$/.test(w[0])) w = w.slice(1); const num = w.length > 1 && /^\d+$/.test(w[w.length - 1]) ? String(+w.pop()) : '', up = s => s.toLocaleUpperCase('tr');
    const letters = !w.length ? '' : w.length === 1 ? (w[0].length <= 4 ? w[0] : w[0].slice(0, 2)) : w[0].charAt(0) + w[1].charAt(0); let h = 0; for (const c of w[0] || 'x') h = (h * 31 + c.charCodeAt(0)) % 360; return { t: (up(letters) + (num.length < 4 ? num : '')).slice(0, 5) || 'TV', h };
  };

  S.cleanEpisode = (title, series) => {
    let t = String(title || '').trim();
    if (series && t.toLowerCase().startsWith(series.toLowerCase())) t = t.slice(series.length);
    return t.replace(/^.*?\bS\d{1,2}\s*E\d{1,3}[\s\-–:.|]*/i, '').replace(/^[\s\-–:.|]+/, '').trim();
  };

  /* ----- M3U listesi: parça parça okunur, büyük listelerde ekran donmaz ----- */
  class M3UParser {
    constructor() { this.rest = ''; this.info = null; this.live = []; this.vod = []; this.shows = new Map(); this.n = 0; }
    push(text) {
      const lines = (this.rest + text).split(/\r?\n/);
      this.rest = lines.pop();
      for (const l of lines) this.line(l);
    }
    end() { if (this.rest) this.line(this.rest); this.rest = ''; return this; }
    line(raw) {
      const l = raw.trim();
      if (!l) return;
      if (l.slice(0, 7) === '#EXTINF') {
        const attrs = {};
        const rest = l.replace(/([\w-]+)="([^"]*)"/g, (m, k, v) => { attrs[k.toLowerCase()] = v; return ''; });
        const comma = rest.indexOf(',');
        this.info = { name: (comma >= 0 ? rest.slice(comma + 1).trim() : '') || attrs['tvg-name'] || 'Adsız', logo: attrs['tvg-logo'], cat: attrs['group-title'] || '' };
      } else if (l.slice(0, 8) === '#EXTGRP:') { if (this.info && !this.info.cat) this.info.cat = l.slice(8).trim(); }
      else if (l[0] !== '#') { this.add(l, this.info || { name: l, cat: '' }); this.info = null; }
    }
    add(url, i) {
      if (!/^https?:\/\//i.test(url)) return;
      const cat = i.cat || 'Diğer';
      const path = url.split(/[?|]/)[0].toLowerCase();
      const ep = i.name.match(/^(.*?)[\s._\-|]*S(\d{1,2})[\s._-]*E(\d{1,3})(.*)$/i);
      const file = /\.(mp4|mkv|avi|mov|m4v|webm)$/.test(path) || path.includes('/movie/') || path.includes('/series/');
      if (file && ep) {
        const name = ep[1].trim() || i.name, key = cat + '|' + name;
        let show = this.shows.get(key);
        if (!show) this.shows.set(key, show = { id: 'm:s:' + key, kind: 'series', name, cat, logo: i.logo, eps: [] });
        show.eps.push({ id: 'm:' + url, kind: 'ep', show: slim(show), season: +ep[2], num: +ep[3], series: name, logo: i.logo, name: ep[4].replace(/^[\s\-–:.|]+/, '').trim() || +ep[3] + '. bölüm', title: name + ', ' + +ep[2] + '. sezon ' + +ep[3] + '. bölüm', urls: [url] });
      } else {
        const kind = file ? 'vod' : 'live';
        this[kind].push({ id: 'm:' + url, kind, name: i.name, cat, logo: i.logo, num: kind === 'live' ? this.live.length + 1 : undefined, urls: [url] });
      }
    }
    get series() { return Array.from(this.shows.values()); }
  }

  class M3U extends Base {
    constructor(p) { super(); this.p = p; this.data = null; this.on = {}; }
    login() { return this.load(); }
    load() {
      return this.data || (this.data = (async () => {
        const r = await get(this.p.url, 60000);
        const parser = new M3UParser();
        const reader = r.body.getReader(), dec = new TextDecoder();
        for (let i = 1; ; i++) {
          const { done, value } = await reader.read();
          if (done) break;
          parser.push(dec.decode(value, { stream: true }));
          if (i % 8 === 0) await new Promise(f => setTimeout(f, 0));
        }
        parser.push(dec.decode()); parser.end();
        if (!parser.live.length && !parser.vod.length && !parser.shows.size) throw new Error('Bu adreste kanal bulunamadı. M3U adresini kontrol et.');
        return parser;
      })().catch(e => { this.data = null; throw e; }));
    }
    async rawCats(kind) { const seen = new Set((await this.load())[kind].map(i => i.cat)); return Array.from(seen, c => ({ id: c, name: c })); }
    ready(kind) { return this.on[kind] || (this.on[kind] = (async () => { const cats = await this.rawCats(kind); if (kind === 'live') this.setLands(cats); return this.ask({ op: 'put', kind, items: (await this.load())[kind], cats }); })().catch(e => { this.on[kind] = null; throw e; })); }
    stale() { return false; }
    async details(item) { return item; }
    async episodes(series) {
      const by = {};
      if (!series.eps) series = (await this.load()).series.find(s => s.id === series.id) || { eps: [] };
      for (const e of series.eps) (by[e.season] = by[e.season] || []).push(e);
      return Object.keys(by).sort((a, b) => a - b).map(n => ({ id: n, name: n + '. sezon', items: by[n].sort((a, b) => a.num - b.num) }));
    }
    async now() { return []; }
  }

  /* M3U adresi çoğu zaman bir Xtream hesabının kısa yoludur. Aynı bilgilerle hesabın tam listesi (konu, puan, afiş, yayın akışı) istenir;
     sağlayıcı bunu vermiyorsa düz M3U okunur. */
  S.xtreamOf = function (url) {
    let u; try { u = new URL(url); } catch (e) { return null; }
    const q = u.searchParams, p = u.pathname.split('/').filter(Boolean).map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } });
    if (q.get('username') && q.get('password')) return { type: 'xtream', server: u.origin, user: q.get('username'), pass: q.get('password') };
    return p[0] === 'playlist' && p.length >= 3 ? { type: 'xtream', server: u.origin, user: p[1], pass: p[2] } : null;
  };
  class Auto {
    constructor(p) { this.full = new Xtream(S.xtreamOf(p.url)); this.flat = new M3U(p); this.real = null; }
    pick() { return this.real || (this.real = this.full.login().then(() => this.full, () => this.flat.login().then(() => this.flat)).catch(e => { this.real = null; throw e; })); }
    login() { return this.pick(); }
    stale(kind) { return this.full.stale(kind); }
    end() { this.full.end(); this.flat.end(); }
  }
  ['cats', 'kinds', 'page', 'items', 'newest', 'find', 'one', 'renew', 'like', 'local', 'ready', 'details', 'episodes', 'now', 'adopt'].forEach(f => { Auto.prototype[f] = function (...a) { return this.pick().then(s => s[f](...a)); }; });

  /* Yayıncı Türkçe sesi "İngilizce" diye etiketleyebiliyor (2026-12-22, Karma). Kadroya bakılır: iki Türk ön adı ya da biri ve ğ, ş, ı, İ geçen bir ad. Harf tek başına yetmez: listede Japonca adlar da Türkçe yazılıyor (Toma İkuta).
     Kadro bilinmiyorsa klasör karar verir; önce klasöre bakılmaz, çünkü "Yerli"de yabancı filmler de var (F1, Ters Yüz 2). */
  const FIRST = new Set('abdullah adem adile ahmet ahu aleyna alp alper alperen altan aras arda asli aslihan asuman ata aybuke ayca aydan ayfer ayla aylin aynur ayse aysegul aysel aysen aytac ayten azra bade bahadir bahar banu baran baris basak batuhan bayram begum belcim bennu bensu berat beren berguzar berk berkay berna berrin besim beste betul beyza bilal binnur birce birkan birol bora bugra bulent burak burcak burcin burcu busra cagan cagatay cagla caglar cahit can canan caner cansel cansu celal celil cem cemal cemre cengiz cenk ceren ceyda ceyhun cihan cihangir cuneyt damla defne demet deniz derya devrim didem dilan dilara dilek dogu dogukan duygu ebru ece eda ege ekin ekrem elcin elif emel emin emine emir emrah emre ender engin enis ercan ercument erdal erdem eren ergun erhan erkan erkin erol ersan ersin ertan ertugrul esin esra evrim ezgi fadik fahriye farah fatih fatma ferhan ferhat feride ferit fikret filiz firat fulya funda furkan gamze giray gokce gokcen gokhan goksel gonca gonul gulcin gulden gulse gulsen gunes gurgen gurkan guven hakan hale halil halit haluk hande hare hasan hatice hayal haydar hazal hazar hilal hulya huseyin ibrahim idil ilayda ilhan ilker ilyas inci ipek irem irfan isil ismail ismet kaan kadir kamil kemal kenan kerem kerimcan kivanc koray korhan kubilay kubra kutsi leman levent mahir mahsun mazhar mehmet melek melih melis melisa meltem memet meral mert merve mete metin mine miray muge muhammet mujdat mujde mukaddes munir murat musa mustafa nazan nazli necati necip nehir nejat nese neslihan nevra nihal nihat nil nilay nilgun nur nurgul nuri nurseli oguz oguzhan okan oktay olgun onur orhan osman ozan ozcan ozge ozgu ozgur ozkan ozlem pelin perihan pinar rasim recep riza ruhi ruzgar saadet sahin sakir salih sarp sebnem seda sedat sedef selcuk selim selin selma sema semih sener sengul serap seray serdar serenay serhat serkan serpil sertac settar sevda sevinc sevket sevval seyma sezen sezin sibel sinan sinem songul suat sukran sule suleyman sumru tamer taner tarik tarkan tayfun taylan timucin tolga tolgahan toygan tuba tugba tugce tulin tuncay tuncel turgay turgut turkan ufuk ugur ulas umit umut unal uraz ushan vahide vildan volkan yagmur yalcin yaprak yasemin yasin yavuz yetkin yigit yildiz yilmaz yunus yusuf zafer zehra zeki zerrin zeynep zihni zuhal'.split(' '));
  S.turkish = (it, folders) => {
    const all = ((it.cast || '') + ', ' + (it.director || '')).split(', ').filter(Boolean); if (all.length < 2) return (folders || []).some(n => /^(yerli|exxen|tabii|gain)\b/.test(S.fold(n)));
    const own = all.filter(p => FIRST.has(S.fold(p).split(/[\s-]/)[0])).length; return own > 1 || (own === 1 && all.some(p => /[ğĞşŞıİ]/.test(p)));
  };

  /* Adresten yayın geliyor mu? Boş ya da web sayfası dönüyorsa kanal susmuştur. */
  /* Kanal önce parçalı (m3u8) açılır. Tek parça .ts yayını sunucudan gerçek zamandan yavaş geliyor ve birkaç saniyede bir donuyor;
     m3u8 parçaları 5 kat hızlı iniyor (TV'de ölçüldü, 2026-12-22: 75 sn'de 32 sn donmaya karşı 0). Eski sırayla saklanmış kanallar da düzelir. */
  S.steady = item => { const u = item.urls || []; if (item.kind === 'live' && u.length === 2 && /\.ts$/i.test(u[0]) && /\.m3u8$/i.test(u[1])) item.urls = [u[1], u[0]]; return item; };

  S.mutes = async url => {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 5000);
    try { const r = await fetch(url, { signal: c.signal }); return (!r.ok && r.status !== 403 && r.status !== 429) || /^text\/html/i.test(r.headers.get('content-type') || '') || (await r.body.getReader().read()).done; } catch (e) { return false; } finally { clearTimeout(t); c.abort(); }
  };

  S.M3UParser = M3UParser;
  S.makeSource = p => (!p ? null : p.type === 'xtream' ? new Xtream(p) : S.xtreamOf(p.url) ? new Auto(p) : new M3U(p));
})();
