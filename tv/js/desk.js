'use strict';
/* Telefondaki "İzle" sayfası: sorular servisten gelir (/ui/events 'ask'), yanıtlar /ui/answer ile döner. Telefona yalnızca ad, konu ve görsel gider;
   yayın adresi, kullanıcı adı ve şifre gitmez. */
(function () {
  const V = S.views, P = S.player, wait = ms => new Promise(ok => setTimeout(ok, ms)), kept = new Map();
  /* Düz M3U'da kayıt numarası yayın adresinin kendisi: telefona onun yerine kısa bir özet verilir. */
  const key = id => { if (/^x:/.test(id)) return id; let a = 5381, b = 52711; for (let i = 0; i < id.length; i++) { const c = id.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 ^ c) >>> 0; } return 'k' + a.toString(36) + b.toString(36); };
  const safe = u => { const p = S.app.source && (S.app.source.p || (S.app.source.full && S.app.source.full.p)) || {}; return /^https?:/i.test(u || '') && !(p.user && u.includes(p.user)) && !(p.pass && u.includes(p.pass)) ? u : ''; };
  const keep = it => { const k = key(it.id); kept.delete(k); kept.set(k, it); if (kept.size > 3000) kept.delete(kept.keys().next().value); return k; };
  const part = id => { const w = S.lib.progress[id]; return w && w.dur ? Math.round(w.pos / w.dur * 100) : 0; };
  const card = it => ({ it: keep(it), kind: it.kind, name: it.name, year: it.year, pic: safe(S.pic(it.logo, 'w342')), p: part(it.id) || undefined });
  const wide = (it, sub, p) => Object.assign(card(it), { sub, p, pic: safe(S.pic(it.back || it.logo, 'w500')) }), slim = l => l.map(c => ({ id: c.id, name: c.name, n: c.n }));
  const chan = it => ({ it: keep(it), kind: 'live', name: it.name, q: it.q, epg: it.epg ? 1 : undefined, pics: [it.logo, it.logo2].map(safe).filter(Boolean) }), favs = () => S.lib.favs.filter(f => f.kind === 'live');
  /* TV'deki uygulama kutusunun resmi: simge TV'nin kendi dosyasıdır, dışarıdan açılamaz; küçük bir resim olarak gider. */
  const tile = async a => {
    const c = a.icon ? await S.apps.real(a.icon) : null, b = c || !a.name || (a.kind && !a.own) ? null : await Promise.race([S.brands.find(a.name), wait(4000)]), d = c || (b && b.icon ? await S.apps.real(b.icon) : null);
    return d ? d.toDataURL('image/webp', .9) : '';
  };
  const find = async (kind, k) => { const it = kept.get(k) || (/^x:/.test(k) ? await S.app.source.one(kind, k) : null); if (!it) throw new Error(S.t('That title was not found. Refresh the list and try again.')); return it; };
  const about = it => ({ it: keep(it), kind: it.kind, name: it.name, q: it.q, year: it.year, genre: S.genres(it.genre), rating: it.rating, length: it.length, plot: it.plot, director: it.director, cast: it.cast, pic: safe(S.pic(it.logo, 'w342')), back: safe(S.pic(it.back, 'w780')) });
  let kin = {}; const OPS = {
    /* Açılış: kaldığın yer, yeni bölümler ve klasörler. */
    async start() {
      const src = S.app.source;
      const on = S.lib.upNext().map(u => [u.at, () => wide(u.show, V.epName(u.ep, u.fresh), part(u.ep.id))]).concat(S.lib.watching('vod').map(w => [w.at, () => wide(w.item, S.t('{time} left', { time: S.time(w.dur - w.pos) }), part(w.item.id))]));
      const [vod, series] = await Promise.all(['vod', 'series'].map(k => src.cats(k).catch(() => [])));
      return { go: on.sort((a, b) => b[0] - a[0]).slice(0, 12).map(x => x[1]()), fresh: S.fresh.row().map(r => wide(r.show, S.fresh.says(r))), vod: slim(vod), series: slim(series) };
    },
    async page(q) { const r = await S.app.source.page(q.kind, String(q.cat), Math.max(0, +q.from || 0), Math.max(1, Math.min(60, +q.n || 30)), q.sort); return { items: r.items.map(q.kind === 'live' ? chan : card), total: r.total }; },
    /* Bilgisayardaki süzgeç. Yazının öbür dildeki adları bir kez öğrenilir: sonraki parçalar gelirken sıra değişmesin. */
    async query(q) {
      const src = S.app.source, f = q.f || {}, t = f.text || ''; if (t && kin.t !== t) kin = { t, l: await Promise.race([S.alias(t), wait(1500).then(() => S.aliasNow(t))]) };
      const r = await src.query(q.kind, { cat: q.cat || '', f, sort: q.sort || 'fresh', from: Math.max(0, +q.from || 0), n: Math.max(1, Math.min(100, +q.n || 60)), also: t ? kin.l : [], half: q.kind === 'series' ? Object.keys(S.lib.shows) : S.lib.watching('vod').map(w => w.item.id), done: S.lib.done || [] });
      return { items: r.items.map(it => Object.assign(card(it), { r: it.rating, q: it.q })), total: r.total, counts: r.counts, menu: r.menu && Object.assign({}, r.menu, { genres: r.menu.genres.map(g => ({ id: g, name: S.genreName(g, q.kind) })) }) };
    },
    async people(q) { return { items: String(q.q || '').trim().length < 2 ? [] : await S.app.source.people(q.kind, String(q.q).slice(0, 80), 8) }; },
    async newest(q) { const l = await S.app.source.newest(q.kind, Math.max(1, Math.min(60, +q.n || 24))); return { items: l.map(it => (q.kind === 'series' ? wide(it, S.genres(it.genre) || it.year || '') : card(it))) }; },
    /* Canlı TV: klasörler, favoriler, son izlenenler; now: bir kanalın yayın akışı. */
    async live() { return { cats: slim(await S.app.source.cats('live')), fav: favs().map(chan), rec: S.lib.recent.map(chan) }; },
    async now(q) { const g = await S.app.source.now(await find('live', q.it)); return { list: g.slice(0, 6).map(e => ({ title: e.title, plot: e.plot, start: e.start, end: e.end })) }; },
    async apps() { return { items: await Promise.all(S.apps.list.filter(a => a.kind !== 'home').map(async a => ({ id: a.id, name: a.name, kind: a.kind, pic: await tile(a).catch(() => '') }))) }; },
    async open(q) { const a = S.apps.list.find(x => x.kind === 'hdmi' && x.id === q.it); if (!a) throw new Error(S.t('Unknown request.')); if (P.active) P.close(); S.app.open(new V.Plug(a.port)); return { message: S.t('It is opening on the TV.') }; },
    async find(q) { const t = String(q.q || '').slice(0, 80), also = await Promise.race([S.alias(t), wait(1500).then(() => S.aliasNow(t))]), [vod, series, live] = await Promise.all(['vod', 'series', 'live'].map(k => S.app.source.find(k, t, k === 'live' ? 12 : 30, also).catch(e => { if (k === 'live') return []; throw e; }))); return { vod: vod.map(card), series: series.map(card), live: live.map(chan) }; },
    async about(q) {
      const src = S.app.source, it = await find(q.kind, q.it), d = await src.details(it).catch(() => it), out = about(d), crew = [d.director, d.cast].filter(Boolean).join(', '); if (crew && src.people) out.who = await src.people(it.kind, crew.split(', ').slice(0, 12)).catch(() => []);
      if (it.kind !== 'series') { const w = S.lib.progress[it.id]; if (w) out.left = S.time(w.dur - w.pos); return out; }
      const all = (await src.episodes(it)).filter(s => s.items.length), u = S.lib.shows[it.id], nu = S.fresh.of(it.id).map(e => e.id); if (!all.length) throw new Error(S.t('No episodes were found for this series.'));
      out.seasons = all.map(s => ({ name: s.name, eps: s.items.map(e => ({ it: key(e.id), num: e.num, name: S.plainEp(e) ? '' : e.name, length: e.length, p: part(e.id) || undefined, nu: nu.includes(e.id) || undefined, pic: safe(S.pic(e.logo, 'w300')) })) }));
      const first = nu.length && !u ? all.reduce((a, s) => a.concat(s.items), []).find(e => e.id === nu[0]) : null, e = u ? u.ep : first || all[0].items[0];
      out.next = { it: key(e.id), says: S.t(u ? (u.fresh ? 'Up next: {what}' : 'Resume: {what}') : first ? 'New: {what}' : 'Start: {what}', { what: V.epName(e) }), season: Math.max(0, all.findIndex(s => s.items.some(x => x.id === e.id))) };
      return out;
    },
    async play(q) {
      const it = await find(q.kind, q.it), opts = q.first ? { fromStart: true } : undefined; let what = it;
      if (it.kind === 'series') { const all = await V.allEpisodes(it), i = all.findIndex(e => key(e.id) === q.ep); if (i < 0) throw new Error(S.t('That episode is no longer in the list.')); what = all[i]; S.app.play(what, all, i, opts); }
      else if (it.kind === 'live') { const l = q.cat === 'fav' ? favs() : q.cat === 'rec' ? S.lib.recent.slice() : q.cat ? (await S.app.source.page('live', q.cat, 0, 0)).items : [], i = l.findIndex(x => x.id === it.id); if (i >= 0) what = l[i]; S.app.play(what, i >= 0 ? l : null, Math.max(0, i)); }
      else S.app.play(it, null, 0, opts);
      for (let n = 0; n < 75; n++) { // 15 sn: başladığını görmeden "başladı" deme
        await wait(200); if (P.item !== what) throw new Error(S.t('Something else was opened on the TV in the meantime.')); if (P.failed) throw new Error(S.t('It could not be opened on the TV.') + ' ' + P.why); if (P.started) return { message: S.t('It is playing on the TV.') };
      }
      return { message: S.t('It is opening on the TV.') };
    }
  };
  S.desk = {
    key, face: it => safe(S.pic((it.show && (it.show.back || it.show.logo)) || it.back || it.logo, 'w500')),
    async answer(q) {
      let out; try { if (!S.app.source) throw new Error(S.t('There is no IPTV list on the TV yet. Add one from the Settings tab below.')); if (!Object.prototype.hasOwnProperty.call(OPS, q.op)) throw new Error(S.t('Unknown request.')); out = Object.assign({ ok: true }, await OPS[q.op](q)); } catch (e) { out = { ok: false, message: (e && e.message) || S.t('Something went wrong on the TV.') }; }
      return S.link.post('/ui/answer', { id: q.id, out }).catch(() => {});
    }
  };
})();
