'use strict';
/* Yeni bölümler: başlanan, sonuna gelinen ve favorilenen diziler dört saatte bir yeniden okunur, son bilinen bölümden sonrası "yeni"dir.
   Yarım kalan dizide "İzlemeye devam et" kartına işaret konur; bitirilmiş ya da yalnızca favori olan dizi ana ekranda kendi satırında çıkar. */
(function () {
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  const F = S.fresh = {
    all: S.db.get('follow', {}), EVERY: 4 * 3600e3, KEEP: 30 * 864e5,
    rank: e => (+e.season || 0) * 10000 + (+e.num || 0),
    save() { S.db.set('follow', this.all); },
    rec(show) { return this.all[show.id] || (this.all[show.id] = { show: { id: show.id, sid: show.sid, kind: 'series', name: show.name, logo: show.logo, back: show.back, year: show.year, genre: show.genre, rating: show.rating, plot: show.plot } }); },
    /* Takip edilenler: favoriler, yarım kalanlar, sonuna gelinenler. */
    followed() {
      const m = new Map(); S.lib.favs.filter(f => f.kind === 'series').concat(Object.values(S.lib.shows).map(u => u.show)).forEach(s => m.set(s.id, s));
      Object.keys(this.all).forEach(id => { if (this.all[id].done) m.set(id, this.all[id].show); }); return m;
    },
    /* İzlenen bölüm ve öncesi artık yeni değildir. */
    seen(ep) { if (!ep.show) return; const r = this.rec(ep.show), n = this.rank(ep); if ((r.last || 0) >= n) return; r.last = n; if (r.eps) r.eps = r.eps.filter(e => this.rank(e) > n); this.save(); },
    finished(ep) { this.seen(ep); const r = this.rec(ep.show); if (!r.done) { r.done = 1; this.save(); } },
    compare(r, eps) {
      const top = Math.max.apply(null, eps.map(this.rank)), from = r.top; r.top = Math.max(top, from || 0); if (from === undefined) return 0;
      const add = eps.filter(e => this.rank(e) > Math.max(from, r.last || 0)).map(e => ({ id: e.id, season: e.season, num: e.num })); if (!add.length) return 0;
      r.eps = (r.eps || []).concat(add); r.since = Date.now(); return add.length;
    },
    of(id) { const r = this.all[id]; return r && r.eps && r.eps.length && Date.now() - r.since < this.KEEP ? r.eps : []; },
    row() { const f = this.followed(); return Object.keys(this.all).filter(id => f.has(id) && !S.lib.shows[id] && this.of(id).length).map(id => this.all[id]).sort((a, b) => b.since - a.since); },
    says(r) { const e = r.eps, n = e.length - 1; const what = S.views.epName(e[0]); return n ? S.n(n, '{what} and {n} more episode', '{what} and {n} more episodes', { what }) : what; },
    async check(now) {
      const src = S.app.source; if (!src || !src.renew || this.busy) return; this.busy = true; const news = [];
      try {
        for (const id of S.lib.done) if (/^x:series:/.test(id) && !this.all[id]) { const s = await src.one('series', id).catch(() => null); if (s) this.rec(s).done = 1; }
        const f = this.followed(); Object.keys(this.all).forEach(id => { if (!f.has(id)) delete this.all[id]; });
        for (const show of f.values()) {
          const r = this.rec(show); if (!now && r.at && Date.now() - r.at < this.EVERY) continue;
          if (S.player.item || document.hidden || src !== S.app.source) break;
          await src.renew(show); const eps = await S.views.allEpisodes(show).catch(() => []);
          r.at = eps.length ? Date.now() : Date.now() - this.EVERY + 30 * 60e3; if (eps.length && this.compare(r, eps)) news.push(r);
          this.save(); await wait(700);
        }
      } finally { this.busy = false; }
      if (!news.length) return; S.app.changed();
      if (!S.player.item) S.toast(news.length > 1 ? S.t('{n} series have new episodes.', { n: news.length }) : S.t('New episode: {show}, {what}', { show: news[0].show.name, what: this.says(news[0]) }), 9000);
    },
    /* Bitirilmiş dizide yeni bölüm hemen oynar, yalnızca favori olanda dizinin sayfası açılır. */
    async pick(r) {
      const list = r.last ? await S.views.allEpisodes(r.show).catch(() => []) : [], i = list.findIndex(e => e.id === r.eps[0].id);
      if (i < 0) S.app.open(new S.views.Show(r.show)); else S.app.play(list[i], list, i);
    },
    start() { setTimeout(() => this.check(), 45000); setInterval(() => this.check(), 10 * 60e3); }
  };
})();
