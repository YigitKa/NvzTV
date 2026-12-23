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
      if (!r.ok) throw new Error(r.status === 401 || r.status === 403 ? S.t('The server did not accept this account ({code}).', { code: r.status }) : S.t('The server returned an error ({code}).', { code: r.status }));
      return r;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error(S.t('The server did not answer. Try again in a moment.'));
      if (e instanceof TypeError) throw new Error(S.t('Could not reach the server. Check the address and your internet connection.'));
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
    put('country', String(i.country || '').trim()); put('trailer', /^[\w-]{11}$/.test(i.youtube_trailer || '') ? i.youtube_trailer : ''); put('back', /^https?:/i.test(back || '') ? back : '');
    if (Array.isArray(i.subtitles) && i.subtitles.length) out.langs = Array.from(new Set(i.subtitles.map(s => s && s.language).filter(Boolean)));
    return out;
  }
  const slim = s => ({ id: s.id, sid: s.sid, kind: 'series', name: s.name, logo: s.logo, back: s.back, year: s.year, genre: s.genre, rating: s.rating, plot: s.plot });
  const arr = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);

  /* ----- Büyük listeler: gerçek bir listede 25 bin film 30 MB tutuyor. Hepsi ayrı bir iş parçacığında durur, ekrana yalnızca
     gösterilecek parça gelir. Bu işlev metne çevrilip orada çalıştırılır: dışarıdaki hiçbir şeyi kullanamaz. ----- */
  function engine() {
    const K = {}, fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
    const list = (v, n) => Array.from(new Set(String(v || '').split(/[,/]/).map(s => s.trim()).filter(Boolean))).slice(0, n).join(', ');
    let rules = [], adult = /xxx|\+18|18\+/; const kinds_ = new Map(); // tanınan sözcükler 'words' ile gelir (util.js, S.rules)
    const genre = g => { if (!kinds_.has(g)) { const f = fold(g.split('&')[0]).trim(), hit = rules.find(r => r[1].test(f)); kinds_.set(g, hit ? hit[0] : g); } return kinds_.get(g); };
    /* Kanal adı: "TR.TRT 1 4K vɪᴘ" → TRT 1 ve 4K. "[(TR SPOR)VIP PACK]" gibi satırlar kanal değil, sağlayıcının ara başlığı. */
    const divider = /^\s*(\[\(.*|[#=*_|•●►▬═-]{2,}.*)$/, mark = /(?:^|\s)(8K|4K|UHD|FHD|HD|SD|HEVC|H\.?265|RAW|50 ?FPS)(?=\s|$)/gi;
    const channel = raw => { let q = ''; const n = String(raw || '').replace(/\S*[ᴀ-ᵥɪʙ-ʟɴʀꜰ]{2,}\S*/g, ' ').replace(/\bVIP\b/gi, ' ').replace(/^\s*[A-Z]{2,3}\s*[.:|]\s*/, '').replace(mark, (m, t) => { q = q || t.toUpperCase().replace('UHD', '4K').replace('FHD', 'Full HD'); return ' '; }).replace(/\(\s*\)|\[\s*\]/g, ' ').replace(/\s+/g, ' ').trim(); return { name: n || String(raw || '?'), q }; };
    /* Sağlayıcı bazı kanallara başkasının akışını bağlamış (beIN Movies Turk ← 24.tr). Akışın adı kanalın adına hiç benzemiyorsa gösterilmez. */
    const core = s => fold(s).replace(/[^a-z0-9]/g, ''), own = (id, name) => {
      const a = core(String(id).replace(/\.\w{2,3}$/, '')), b = core(name); if (!a || !b || /^\d{4,}$/.test(a) || a.includes(b) || b.includes(a)) return !!a;
      for (let i = 0; i + 3 <= a.length; i++) if (b.includes(a.slice(i, i + 3))) return true; return false;
    };
    /* Film/dizi adından yılı ve varsa kaliteyi ("4K", "(4K)", "1080p") ayır: aynı filmin iki kaynağı kalitesiyle ayırt edilir.
       RAW ve 50 FPS kanal sözcüğüdür, filmde adın parçası olabilir. Çözünürlük, sıkıştırma türünden (HEVC) önce gelir. */
    const grade = /(^|[\s([|-])(8K|4K|2160p|UHD|FHD|1080p|HD|720p|SD|HEVC|H\.?265)(?=$|[\s)\]|-])/gi, same = { UHD: '4K', '2160P': '4K', FHD: 'Full HD', '1080P': 'Full HD', '720P': 'HD', 'H.265': 'HEVC', H265: 'HEVC' };
    const year4 = s => s.match(/^(.*\S)\s*[([](\d{4})[)\]]\s*$/);
    const film = (name, year) => {
      const raw = String(name || '?'), tags = [], s = raw.replace(grade, (x, a, t) => { t = t.toUpperCase(); tags.push(same[t] || t); return a + ' '; }).replace(/\(\s*\)|\[\s*\]/g, ' ').replace(/\s+/g, ' ').trim();
      let m = year4(s), n = m ? m[1] : s; if (tags.length) n = n.replace(/^[\s|:·-]+|[\s|:·-]+$/g, '');
      const ok = !tags.length || /[^\s()[\]|:·-]/.test(n.replace(/[([]\d{4}[)\]]/g, '')); if (!ok) { m = year4(raw); n = m ? m[1] : raw; } // ad yalnızca kalite sözcüğünden oluşuyorsa dokunma
      return { name: n, year: (String(year || '').match(/\d{4}/) || [])[0] || (m ? m[2] : undefined), q: ok ? tags.find(t => t !== 'HEVC') || tags[0] || '' : '' };
    };
    const make = {
      live: s => (divider.test(s.name || '') ? null : Object.assign({ id: 'x:live:' + s.stream_id, sid: s.stream_id, num: s.num, logo: s.stream_icon, epg: own(s.epg_channel_id || '', channel(s.name).name) }, channel(s.name))),
      vod: s => Object.assign({ id: 'x:vod:' + s.stream_id, sid: s.stream_id, logo: s.stream_icon, added: +s.added || 0, rating: +s.rating || 0, genre: list(s.genre, 3), plot: String(s.plot || '').trim().slice(0, 420), length: +s.episode_run_time || 0, director: list(s.director, 2), cast: list(s.cast, 5), trailer: /^[\w-]{11}$/.test(s.youtube_trailer || '') ? s.youtube_trailer : '', ext: s.container_extension || 'mp4' }, film(s.title || s.name || '?', s.year || s.release_date)),
      series: s => Object.assign({ id: 'x:series:' + s.series_id, sid: s.series_id, logo: s.cover, back: [].concat(s.backdrop_path || [])[0], added: +s.last_modified || 0, rating: +s.rating || 0, genre: list(s.genre, 3), plot: String(s.plot || '').trim().slice(0, 420), director: list(s.director, 2), cast: list(s.cast, 5), trailer: /^[\w-]{11}$/.test(s.youtube_trailer || '') ? s.youtube_trailer : '' }, film(s.title || s.name || '?', s.year || s.releaseDate || s.release_date))
    };
    const clean = i => { i.rating = i.rating > 0 && i.rating <= 10 ? Math.round(i.rating * 10) / 10 : 0; for (const k in i) if (i[k] === '' || i[k] === undefined || i[k] === null || i[k] === 0) delete i[k]; return i; };
    /* Çoğu sağlayıcı kaliteyi film adına değil klasöre yazıyor ("4K Movies"). İki ayrı kalite yazan klasör bir şey söylemez. */
    const shelf = name => { const t = new Set(Array.from(String(name || '').matchAll(grade), x => same[x[2].toUpperCase()] || x[2].toUpperCase()).filter(q => q !== 'HEVC')); return t.size === 1 ? Array.from(t)[0] : ''; };
    function put(kind, items, cats) {
      const shut = new Set(cats.filter(c => adult.test(fold(c.name))).map(c => c.id)), by = {}, q = new Map(kind === 'live' ? [] : cats.map(c => [c.id, shelf(c.name)]).filter(c => c[1]));
      if (q.size) items.forEach(i => { const c = !i.q && i.cats.find(c => q.has(c)); if (c) i.q = q.get(c); });
      items.forEach((i, n) => { i.at = n; i.shut = i.cats.some(c => shut.has(c)); i.cats.forEach(c => (by[c] = by[c] || []).push(i)); });
      K[kind] = { items, by, sorted: {} }; const say = {}; Object.keys(by).forEach(c => { say[c] = kind === 'live' ? by[c].length : new Set(by[c].map(i => fold(i.name) + '|' + (i.year || '') + '|' + (i.q || ''))).size; }); return { n: items.length, say };
    }
    const ORDER = { panel: (a, b) => a.at - b.at, fresh: (a, b) => (b.added || 0) - (a.added || 0) || a.at - b.at, best: (a, b) => (b.rating || 0) - (a.rating || 0) || (b.added || 0) - (a.added || 0), year: (a, b) => (b.year || 0) - (a.year || 0) || (b.added || 0) - (a.added || 0), name: (a, b) => (a.key = a.key || fold(a.name)).localeCompare(b.key = b.key || fold(b.name)) };
    /* Aynı filmin iki kopyası (farklı dosya) yan yana gösterilmez. */
    const single = l => { const had = new Set(); return l.filter(i => { const k = (i.key || (i.key = fold(i.name))) + '|' + (i.year || '') + '|' + (i.q || ''); return had.has(k) ? false : had.add(k); }); };
    const split = g => Array.from(new Set(String(g || '').split(', ').filter(Boolean).map(genre))), tags = i => i.tags || (i.tags = split(i.genre)); // "Dram", "Drama" ve "Drama & Suspense" aynı tür
    const out = l => l.map(i => { const o = Object.assign({}, i); delete o.at; delete o.key; delete o.shut; delete o.tags; return o; });
    return function (m) {
      if (m.op === 'words') { rules = m.rules.map(r => [r[0], new RegExp(r[1], 'u')]); if (m.adult) adult = new RegExp(m.adult, 'u'); kinds_.clear(); return true; }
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
      if (m.op === 'like') { const own = new Set(split(m.genre)), near = i => tags(i).filter(g => own.has(g)).length; return own.size ? out(single(open).filter(i => i.id !== m.id && i.logo && i.rating >= 6 && near(i) >= Math.min(2, own.size)).map(i => { i.near = near(i) * 2 + i.rating / 2 + (m.year && i.year ? Math.max(0, 2 - Math.abs(i.year - m.year) / 4) : 0); return i; }).sort((a, b) => b.near - a.near).filter(i => fold(i.name) !== m.name)).slice(0, m.n) : []; }
      if (m.op === 'find') { const ws = [m.q].concat(m.also || []).map(q => fold(q).split(/[\s:.,-]+/).filter(Boolean)).filter(w => w.length), w = ws[0] || ['']; return out(open.filter(i => { const n = i.key || (i.key = fold(i.name)); return ws.some(w => w.every(x => n.includes(x))); }).sort((a, b) => b.key.startsWith(w[0]) - a.key.startsWith(w[0]) || (b.added || 0) - (a.added || 0) || a.at - b.at).reduce((l, i) => { const tag = m.kind === 'live' ? i.key + '|' + (i.cats && i.cats[0]) : i.key + '|' + i.year + '|' + (i.q || ''); if (!l.had.has(tag)) { l.had.add(tag); l.push(i); } return l; }, Object.assign([], { had: new Set() })).slice(0, m.n)); }
      /* Süzgeç ekranındaki kaliteler: yalnızca listede gerçekten bulunanlar, çoktan aza. */
      if (m.op === 'quals') { const s = {}; open.forEach(i => { if (i.q) s[i.q] = (s[i.q] || 0) + 1; }); return Object.keys(s).sort((a, b) => s[b] - s[a]); }
      /* Süzgeç: kategori + en az puan + kalite + (varsa) metin. Aynı film/dizinin aynı kalitedeki kopyası tek görünür.
         cats boş dizi ise seçilen kategori bu türde yoktur: hiçbir şey gelmez. */
      if (m.op === 'sift') {
        const cats = m.cats ? new Set(m.cats) : null;
        const wss = [m.text].concat(m.also || []).filter(Boolean).map(t => fold(t).split(/[\s:.,-]+/).filter(Boolean)).filter(a => a.length), w0 = (wss[0] || [''])[0];
        const l = open.filter(i => {
          if (cats && !i.cats.some(c => cats.has(c))) return false;
          if (m.min && !(i.rating >= m.min)) return false;
          if (m.q && (i.q || '') !== m.q) return false;
          if (wss.length) { const n = i.key || (i.key = fold(i.name)); if (!wss.some(ws => ws.every(x => n.includes(x)))) return false; }
          return true;
        }).sort(wss.length ? (a, b) => (b.key.startsWith(w0) - a.key.startsWith(w0)) || (b.added || 0) - (a.added || 0) || a.at - b.at : ORDER[m.sort] || ORDER[m.kind === 'live' ? 'panel' : 'fresh']);
        const seen = l.reduce((acc, i) => { const tag = m.kind === 'live' ? (i.key || (i.key = fold(i.name))) + '|' + (i.cats && i.cats[0]) : (i.key || (i.key = fold(i.name))) + '|' + i.year + '|' + (i.q || ''); if (!acc.had.has(tag)) { acc.had.add(tag); acc.push(i); } return acc; }, Object.assign([], { had: new Set() }));
        return { items: out(seen.slice(0, m.n || 240)), total: seen.length };
      }
      return [];
    };
  }
  S.engine = engine;
  const ADULT = Object.keys(S.LANGS).map(l => (S.LANGS[l].words || {}).Adult).filter(Boolean).join('|') || 'xxx', shy = name => new RegExp(ADULT, 'u').test(S.fold(name)); S.WORDS = { op: 'words', rules: S.rules, adult: ADULT };

  /* İki kaynağın ortak yüzü: soruları iş parçacığına (yoksa buradaki kopyasına) sorar. */
  class Base {
    ask(m, move) {
      if (this.worker === undefined) {
        this.worker = null; this.jobs = new Map(); this.n = 0;
        try {
          if (window.Worker && window.Blob && this.far) this.worker = new Worker(URL.createObjectURL(new Blob(['var f=(' + engine + ')();onmessage=function(e){var o;try{o={id:e.data.id,r:f(e.data.m)}}catch(x){o={id:e.data.id,x:String(x)}}postMessage(o)}'], { type: 'text/javascript' })));
        } catch (e) { this.worker = null; }
        if (this.worker) this.worker.onmessage = e => { const j = this.jobs.get(e.data.id); this.jobs.delete(e.data.id); if (j) e.data.x ? j.no(new Error(S.t('The list could not be read.'))) : j.ok(e.data.r); };
        else this.near = engine();
        if (this.worker) this.worker.postMessage({ id: 0, m: S.WORDS }); else this.near(S.WORDS);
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
    async find(kind, q, n, also) { await this.ready(kind); return (await this.ask({ op: 'find', kind, q, also: kind === 'live' ? [] : also || [], n: n || 60 })).map(i => this.fit(i)); }
    /* Süzgeç ekranı: kategori/puan/kalite/metin ile süz; sonuçlar logo ve adresle giydirilir. */
    async sift(kind, o) { await this.ready(kind); const r = await this.ask({ op: 'sift', kind, cats: o.cats, min: o.min, q: o.q, text: o.text, also: kind === 'live' ? [] : o.also || [], sort: o.sort, n: o.n }); r.items = r.items.map(i => this.fit(i)); return r; }
    async quals(kind) { await this.ready(kind); return this.ask({ op: 'quals', kind }); }
    /* Yerli yapım mı? Ülkeyi önce sağlayıcının film bilgisi söyler, dizide TVmaze'e sorulur; ikisi de bilmiyorsa klasörün adına bakılır. Anlaşılmazsa undefined. */
    async local(it) {
      const more = await this.details(it).catch(() => it); if (more.country) return S.isHome(more.country);
      const far = it.kind === 'series' ? await S.origin(it.name, more.year || it.year).catch(() => undefined) : undefined; if (far !== undefined) return far;
      await this.ready(it.kind); const [full] = await this.ask({ op: 'get', kind: it.kind, want: [{ sid: String(it.sid || ''), name: it.name }] }), cats = full && full.cats || [];
      return (await this.rawCats(it.kind)).some(c => cats.includes(c.id) && S.hint(c.name) === 'Domestic') || undefined;
    }
    async like(it, n) { await this.ready(it.kind); return (await this.ask({ op: 'like', kind: it.kind, id: it.id, name: S.fold(it.name), genre: it.genre, year: +it.year || 0, n: n || 12 })).map(i => this.fit(i)); }
    /* Düz M3U'dan kalma yarım filmlerin tam kaydı bulunur; konu, puan, geniş görsel gelir. */
    async adopt() {
      const old = Object.keys(S.lib.progress).map(k => S.lib.progress[k]).filter(p => p.item.kind === 'vod' && !/^x:/.test(p.item.id)), sid = p => (/\/(\d+)(?:\.\w+)?(?:\?.*)?$/.exec((p.item.urls || [])[0] || '') || [])[1]; if (!old.length) return 0;
      await this.ready('vod'); const got = await this.ask({ op: 'get', kind: 'vod', want: old.map(p => ({ sid: sid(p), name: p.item.name })) }); let n = 0;
      old.forEach((p, x) => { const i = got[x]; if (!i) return; Object.keys(S.lib.progress).forEach(k => { if (S.lib.progress[k] === p) delete S.lib.progress[k]; }); p.item = this.fit(i); S.lib.progress[i.id] = p; n++; }); if (n) S.db.set('progress', S.lib.progress); return n;
    }
    /* Kategoriler, panelin sırasıyla; yetişkin olanlar en sonda durur ve aramaya, yenilere karışmaz. */
    async cats(kind) { const [c, r] = await Promise.all([this.rawCats(kind), this.ready(kind)]), last = x => +shy(x.name); return c.filter(x => r.say[x.id]).map(x => Object.assign({ n: r.say[x.id] }, S.catName(x.name, kind), { id: x.id, raw: x.name })).sort((a, b) => last({ name: a.raw }) - last({ name: b.raw })); }
    setLands(cats) { this.lands = {}; cats.forEach(c => { this.lands[c.id] = S.catName(c.name, 'live').land || S.country; }); }
    dress(i) { return i; }
    async renew() {} // bölümleri bir dahaki soruda sunucudan yeniden al
    end() { if (this.worker) this.worker.terminate(); this.worker = undefined; }
  }

  /* ----- Xtream hesabı ----- */
  class Xtream extends Base {
    constructor(p) { super(); this.p = p; this.cache = {}; this.far = true; this.at = {}; }
    url(action, extra) { return this.p.server + '/player_api.php?' + new URLSearchParams(Object.assign({ username: this.p.user, password: this.p.pass }, action ? { action } : {}, extra)); }
    api(action, extra) { return get(this.url(action, extra), 60000).then(r => r.json()).catch(e => { throw e instanceof SyntaxError ? new Error(S.t('The server sent something that is not a channel list. Is the address right?')) : e; }); }
    once(key, make) { return this.cache[key] || (this.cache[key] = make().catch(e => { delete this.cache[key]; throw e; })); }
    login() {
      return this.once('login', async () => {
        const r = await this.api();
        const u = r && r.user_info;
        if (!u || String(u.auth) === '0') throw new Error(S.t('The username or password is wrong.'));
        if (u.status && u.status !== 'Active') throw new Error(S.t('Your IPTV subscription is not active ({status}).', { status: u.status }));
        return u;
      });
    }
    rawCats(kind) { return this.once('cats' + kind, async () => { await this.login(); return arr(await this.api({ live: 'get_live_categories', vod: 'get_vod_categories', series: 'get_series_categories' }[kind])).map(c => ({ id: String(c.category_id), name: c.category_name || S.t('Other') })); }); }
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
      const eps = r.episodes || {};
      return Object.keys(eps).sort((a, b) => a - b).map(n => ({
        id: n, name: S.t('Season {n}', { n }),
        items: arr(eps[n]).map(e => ({
          id: 'x:ep:' + e.id, kind: 'ep', num: e.episode_num, season: +n, series: series.name, show: slim(series),
          logo: (e.info && e.info.movie_image) || series.back || series.logo, plot: (e.info && e.info.plot) || '', length: minutes(e.info && (e.info.duration_secs || e.info.duration)), date: (e.info && (e.info.release_date || e.info.releasedate)) || '',
          name: S.epName(S.cleanEpisode(e.title, series.name), e.episode_num),
          title: series.name + ', ' + S.t('season {s} episode {e}', { s: n, e: e.episode_num }),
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

  S.genreName = (g, kind) => (g === '?' ? S.t(kind === 'vod' ? 'Other movies' : 'Other series') : S.genre(g));

  /* "Episode 3", "3. Bölüm", "Folge 3" ad değil, numaradır: bölümün numarasıysa ekrandaki dille yazılır. */
  const bare = (t, n) => { const m = /^(?:(\d+)|\p{L}+\.?\s*(\d+)|(\d+)\s*\.?\s*\p{L}+)$/u.exec(String(t || '').trim()); return !!m && +(m[1] || m[2] || m[3]) === +n; };
  S.plainEp = e => !e.name || bare(e.name, e.num); S.epName = (t, n) => { const s = String(t || '').trim(); return !s || bare(s, n) ? S.t('Episode {n}', { n }) : s; };

  /* Listede film kimi zaman yerel, kimi zaman özgün adıyla durur ("Avengers" / "Yenilmezler"). Öteki adı Vikipedi'nin dil bağlantılarından öğrenilir. */
  const other = new Map(), pair = () => { const b = S.lang !== 'en' ? S.lang : S.tongue(S.country); return b && b !== 'en' ? [['en', b], [b, 'en']] : []; };
  S.alias = q => {
    const f = S.fold(q).trim(); if (f.length < 4) return Promise.resolve([]); if (other.has(f)) return other.get(f);
    const base = t => t.replace(/\s*\([^)]*\)$/, '').trim(), key = t => S.fold(t).replace(/^the /, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), k = key(q);
    const ask = async ([from, to]) => {
      const c = new AbortController(), t = setTimeout(() => c.abort(), 4000);
      try {
        const r = await fetch('https://' + from + '.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&generator=search&gsrlimit=8&prop=langlinks&lllimit=20&lllang=' + to + '&gsrsearch=' + encodeURIComponent('intitle:' + q + ' film'), { signal: c.signal }); if (!r.ok) throw new Error(r.status);
        const l = (((await r.json()).query || {}).pages || []).sort((a, b) => a.index - b.index); return l.filter(p => p.langlinks && p.langlinks[0] && key(base(p.title)).startsWith(k)).map(p => base(p.langlinks[0].title));
      } finally { clearTimeout(t); }
    };
    const out = Promise.all(pair().map(p => ask(p).catch(() => { other.delete(f); return []; }))).then(l => l[0].concat(l[1] || []).filter((t, i, all) => key(t).length > 2 && !key(t).startsWith(k) && all.findIndex(x => key(x) === key(t)) === i).slice(0, 5));
    other.set(f, out); if (other.size > 200) other.delete(other.keys().next().value); return out;
  };

  /* ---- Ülke ---- Sağlayıcı ülkeyi adıyla ("Turkey", "Germany, USA") ya da koduyla yazar. Intl'ın bilmediği yazılışlar dil dosyalarında ("lands"). */
  const REGION = /^[A-Z]{2}$/; let lands = null;
  S.landCode = text => {
    if (!lands) {
      lands = {}; const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; Object.keys(S.LANGS).forEach(l => { let d; try { d = new Intl.DisplayNames([l], { type: 'region' }); } catch (e) { return; } for (const a of abc) for (const b of abc) { const n = d.of(a + b); if (n && n !== a + b && !lands[S.fold(n)]) lands[S.fold(n)] = a + b; } });
      Object.keys(S.LANGS).forEach(l => Object.assign(lands, S.LANGS[l].lands || {}));
    }
    const t = String(text || '').trim(); return lands[S.fold(t)] || (REGION.test(t) && S.landName(t) ? t : '');
  };
  S.isHome = text => String(text).split(/[,/|]/).map(S.landCode).includes(S.country);
  /* Dizinin ülkesi TVmaze'den: adı (biliniyorsa yılı da) tutan dizinin kanalı hangi ülkede, yoksa dili ne? */
  S.origin = async (name, year) => {
    const r = await fetch('https://api.tvmaze.com/search/shows?q=' + encodeURIComponent(name)); if (!r.ok) return undefined; const k = S.fold(name);
    const l = (await r.json()).map(x => x.show).filter(x => S.fold(x.name) === k && (!year || !x.premiered || Math.abs(+x.premiered.slice(0, 4) - year) < 2)), at = x => ((x.network || x.webChannel || {}).country || {}).code;
    const say = l.map(x => (at(x) ? at(x) === S.country : x.language ? S.langCode(x.language) === S.tongue(S.country) : undefined)).filter(x => x !== undefined); return say.length && say.every(x => x === say[0]) ? say[0] : undefined;
  };

  /* Kategori adları sağlayıcıdan "AKSiYON-ACTION", "DE.GERMANY", "4K MOVIES vɪᴘ" gibi gelir. Konu ya da ülke adıysa ekrandaki dille yazılır, değilse yalnızca harfleri düzeltilir. */
  const nice = s => {
    const k = S.topic(s); if (k) return S.t(k === 'New' ? 'Recently added' : k); const own = S.brands && S.brands.of(s); if (own && own.name) return own.name;
    const loud = s.replace(/i/g, '') === s.replace(/i/g, '').toUpperCase() || s === s.toLowerCase(); if (!loud) return s; // sağlayıcı büyük I yerine küçük i yazıyor: "AKSiYON"
    const w = s.split(' ').map(x => (/\d/.test(x) || (x.length < 5 && !/[aeıioöuüy]/i.test(x)) ? x.toUpperCase() : S.low(S.lang === 'tr' ? x.replace(/i/g, 'İ') : x))).join(' '); return S.up(w.charAt(0)) + w.slice(1);
  };
  S.catName = function (raw, kind) {
    const t = String(raw || '').replace(/\S*[ᴀ-ᵥɪʙ-ʟɴʀꜰ]{2,}\S*/g, ' ').replace(/\s+/g, ' ').trim(), land = kind === 'live' && t.match(/^([A-Z]{2})\s*[.:|-]\s*(.+)$/);
    if (land) {
      const label = land[2].trim(), topic = S.topic(label), named = S.landCode(label), code = named || S.landCode(land[1]) || '', tongue = named ? '' : S.langName(label.length > 3 ? label : ''), name = code && S.landName(code);
      if (code && code === S.country) return { name: named ? name : nice(label), land: code };
      if (named) return { name, land: code }; if (tongue) return { name: tongue, land: code || undefined }; if (!name) return { name: nice(label), land: undefined };
      return { name: name + ', ' + (topic ? S.low(nice(label)) : nice(label)), land: code };
    }
    const two = t.match(/^(.+?)\s*-\s*[A-Z ]{3,}$/); return { name: nice(two && S.topic(two[1]) ? two[1] : t) };
  };

  /* Logosu bulunmayan kanala harf rozeti: "Lider Haber" → LH, "Exxen 3" → EX3 */
  S.mono = function (name) {
    let w = String(name || '').replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean); if (w.length > 1) w = w.filter((x, i) => !i || !/^tv$/i.test(x)); if (w.length > 1 && /^\d+$/.test(w[0])) w = w.slice(1); const num = w.length > 1 && /^\d+$/.test(w[w.length - 1]) ? String(+w.pop()) : '', up = S.up;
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
        this.info = { name: (comma >= 0 ? rest.slice(comma + 1).trim() : '') || attrs['tvg-name'] || '?', logo: attrs['tvg-logo'], cat: attrs['group-title'] || '' };
      } else if (l.slice(0, 8) === '#EXTGRP:') { if (this.info && !this.info.cat) this.info.cat = l.slice(8).trim(); }
      else if (l[0] !== '#') { this.add(l, this.info || { name: l, cat: '' }); this.info = null; }
    }
    add(url, i) {
      if (!/^https?:\/\//i.test(url)) return;
      const cat = i.cat || S.t('Other');
      const path = url.split(/[?|]/)[0].toLowerCase();
      const ep = i.name.match(/^(.*?)[\s._\-|]*S(\d{1,2})[\s._-]*E(\d{1,3})(.*)$/i);
      const file = /\.(mp4|mkv|avi|mov|m4v|webm)$/.test(path) || path.includes('/movie/') || path.includes('/series/');
      if (file && ep) {
        const name = ep[1].trim() || i.name, key = cat + '|' + name;
        let show = this.shows.get(key);
        if (!show) this.shows.set(key, show = { id: 'm:s:' + key, kind: 'series', name, cat, logo: i.logo, eps: [] });
        show.eps.push({ id: 'm:' + url, kind: 'ep', show: slim(show), season: +ep[2], num: +ep[3], series: name, logo: i.logo, name: S.epName(ep[4].replace(/^[\s\-–:.|]+/, ''), +ep[3]), title: name + ', ' + S.t('season {s} episode {e}', { s: +ep[2], e: +ep[3] }), urls: [url] });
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
        if (!parser.live.length && !parser.vod.length && !parser.shows.size) throw new Error(S.t('No channels at this address. Check the M3U link.'));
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
      return Object.keys(by).sort((a, b) => a - b).map(n => ({ id: n, name: S.t('Season {n}', { n }), items: by[n].sort((a, b) => a.num - b.num) }));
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
  ['cats', 'kinds', 'page', 'items', 'newest', 'find', 'sift', 'quals', 'one', 'renew', 'like', 'local', 'ready', 'details', 'episodes', 'now', 'adopt'].forEach(f => { Auto.prototype[f] = function (...a) { return this.pick().then(s => s[f](...a)); }; });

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
