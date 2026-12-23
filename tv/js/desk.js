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
  const find = async (kind, k) => { const it = kept.get(k) || (/^x:/.test(k) ? await S.app.source.one(kind, k) : null); if (!it) throw new Error('Bu kayıt bulunamadı. Listeyi yenileyip yeniden dene.'); return it; };
  const about = it => ({ it: keep(it), kind: it.kind, name: it.name, year: it.year, genre: it.genre, rating: it.rating, length: it.length, plot: it.plot, director: it.director, cast: it.cast, pic: safe(S.pic(it.logo, 'w342')), back: safe(S.pic(it.back, 'w780')) });
  const OPS = {
    /* Açılış: kaldığın yer, yeni bölümler ve klasörler. */
    async start() {
      const src = S.app.source, wide = (it, sub, p) => Object.assign(card(it), { sub, p, pic: safe(S.pic(it.back || it.logo, 'w300')) });
      const on = S.lib.upNext().map(u => [u.at, () => wide(u.show, V.epName(u.ep, u.fresh), part(u.ep.id))]).concat(S.lib.watching('vod').map(w => [w.at, () => wide(w.item, S.time(w.dur - w.pos) + ' kaldı', part(w.item.id))]));
      const [vod, series] = await Promise.all(['vod', 'series'].map(k => src.cats(k).catch(() => []))), slim = l => l.map(c => ({ id: c.id, name: c.name, n: c.n }));
      return { go: on.sort((a, b) => b[0] - a[0]).slice(0, 12).map(x => x[1]()), fresh: S.fresh.row().map(r => wide(r.show, S.fresh.says(r))), vod: slim(vod), series: slim(series) };
    },
    async page(q) { const r = await S.app.source.page(q.kind, String(q.cat), Math.max(0, +q.from || 0), Math.max(1, Math.min(60, +q.n || 30))); return { items: r.items.map(card), total: r.total }; },
    async find(q) { const t = String(q.q || '').slice(0, 80), [vod, series] = await Promise.all(['vod', 'series'].map(k => S.app.source.find(k, t, 30))); return { vod: vod.map(card), series: series.map(card) }; },
    async about(q) {
      const src = S.app.source, it = await find(q.kind, q.it), d = await src.details(it).catch(() => it), out = about(d);
      if (it.kind !== 'series') { const w = S.lib.progress[it.id]; if (w) out.left = S.time(w.dur - w.pos); return out; }
      const all = (await src.episodes(it)).filter(s => s.items.length), u = S.lib.shows[it.id], nu = S.fresh.of(it.id).map(e => e.id); if (!all.length) throw new Error('Bu dizide bölüm bulunamadı.');
      out.seasons = all.map(s => ({ name: s.name, eps: s.items.map(e => ({ it: key(e.id), num: e.num, name: e.name, length: e.length, p: part(e.id) || undefined, nu: nu.includes(e.id) || undefined, pic: safe(S.pic(e.logo, 'w300')) })) }));
      const first = nu.length && !u ? all.reduce((a, s) => a.concat(s.items), []).find(e => e.id === nu[0]) : null, e = u ? u.ep : first || all[0].items[0];
      out.next = { it: key(e.id), says: (u ? (u.fresh ? 'Sıradaki: ' : 'Devam et: ') : first ? 'Yeni: ' : 'Baştan başla: ') + V.epName(e), season: Math.max(0, all.findIndex(s => s.items.some(x => x.id === e.id))) };
      return out;
    },
    async play(q) {
      const it = await find(q.kind, q.it), opts = q.first ? { fromStart: true } : undefined; let what = it;
      if (it.kind === 'series') { const all = await V.allEpisodes(it), i = all.findIndex(e => key(e.id) === q.ep); if (i < 0) throw new Error('Bu bölüm artık listede yok.'); what = all[i]; S.app.play(what, all, i, opts); } else S.app.play(it, null, 0, opts);
      for (let n = 0; n < 75; n++) { // 15 sn: başladığını görmeden "başladı" deme
        await wait(200); if (P.item !== what) throw new Error('TV’de bu arada başka bir şey açıldı.'); if (P.failed) throw new Error('TV’de açılamadı. ' + P.why); if (P.started) return { message: 'TV’de başladı.' };
      }
      return { message: 'TV’de açılıyor.' };
    }
  };
  S.desk = {
    key,
    async answer(q) {
      let out; try { if (!S.app.source) throw new Error('TV’de henüz IPTV listesi yok. Aşağıdaki IPTV sekmesinden ekle.'); if (!Object.prototype.hasOwnProperty.call(OPS, q.op)) throw new Error('Bilinmeyen istek.'); out = Object.assign({ ok: true }, await OPS[q.op](q)); } catch (e) { out = { ok: false, message: (e && e.message) || 'TV’de bir hata oldu.' }; }
      return S.link.post('/ui/answer', { id: q.id, out }).catch(() => {});
    }
  };
})();
