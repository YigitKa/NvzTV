'use strict';
/* Bölüm ve film bitince olanlar: 10'dan geri sayan sonraki bölüm kartı, oynatıcının içindeki bölüm listesi,
   uzun süre kumandaya dokunulmayınca gelen soru ve film sonundaki öneri ekranı. Kurallar S.ending'de (util.js). */
(function () {
  const el = S.el, V = S.views, P = S.player, R = S.ending, { go, stage, facts } = V.h;
  const box = () => document.getElementById('player');
  const saver = on => { try { const c = webapis.appcommon, s = c.AppCommonScreenSaverState; c.setScreenSaver(on ? s.SCREEN_SAVER_ON : s.SCREEN_SAVER_OFF); } catch (e) { /* bilgisayarda yok */ } };
  const proper = e => (S.plainEp(e) ? '' : e.name);

  Object.assign(P, {
    nextEp() { return this.item && this.item.kind === 'ep' && this.list ? this.list[this.index + 1] || null : null; },
    /* Bölüm listesi olmadan açıldıysa (liste o an gelmediyse) arkadan tamamlanır; yoksa sonraki bölüme geçilemez. */
    fill() {
      const it = this.item; if (it.kind !== 'ep' || this.list || !it.show || !S.app.source) return;
      V.allEpisodes(it.show).then(l => { const i = l.findIndex(e => e.id === it.id); if (this.item !== it || this.list || i < 0) return; this.list = this.wishList = l; this.index = i; this.refreshBar(); }).catch(() => {});
    },
    goTo(i, auto) { this.auto = !!auto; this.open(this.list[i], this.list, i, this.opts); },

    /* ---- Saniyede dört kez: kart zamanı geldi mi, sayaç, takılma ---- */
    watch() {
      const now = performance.now(), dt = Math.min(1000, now - (this.beat || now)), u = this.ui; this.beat = now;
      if (!this.item || !u || this.live || this.failed || !this.started || document.hidden) { this.movedAt = now; return; }
      const next = this.nextEp(), left = this.dur - this.pos, seek = this.seekTo !== null && this.seekTo !== undefined, c = u.card;
      if (this.pos !== this.moved || this.paused || this.seeking || seek) { this.moved = this.pos; this.movedAt = now; }
      if (!(c && c.over) && R.over(this.pos, this.dur, now - this.movedAt)) return this.ended();
      if (!(c && c.over) && R.stuck(this.pos, this.dur, now - this.movedAt, this.nudged)) return this.tail();
      if (left < 60000 && this.dur && this.warm !== this.item.id) { this.warm = this.item.id; if (next) S.sky.warm(S.pic(next.logo, 'w300')); else if (this.item.kind === 'vod' && S.app.source) V.recs(this.item).catch(() => {}); }
      if (c) {
        if (!c.over && left > 15000) return this.dropCard(); // geri sarıldı
        if (c.over || !(this.paused || seek || this.seeking || this.filling)) c.ms -= dt;
        const n = Math.max(0, Math.ceil(c.ms / 1000)); if (n !== c.n) { c.n = n; const b = el('b', { text: String(n) }); c.num.textContent = ''; c.num.appendChild(b); }
        if (c.ms <= 0) this.advance(true);
      } else if (next && !this.skipCard && !this.paused && !seek && !u.sheet && !u.eps && R.due(this.pos, this.dur)) this.offer(false);
    },
    /* Yayın sona yakın takıldı. Önce aynı yerden bir kez yeniden bağlanılır (ağ kopmuş olabilir); yine takılırsa dosya burada bitiyordur. */
    tail() {
      this.movedAt = performance.now(); if (this.nudged) return this.ended();
      this.nudged = this.pos; this.save(); this.resumeAt = this.pos; this.load();
    },
    offer(over) {
      const u = this.ui, n = this.nextEp(); if (!u || !n) return; this.hideBar(); this.closeSheet(); this.closeEps(); this.dropCard();
      const num = el('div', { class: 'num' }), name = proper(n), pic = S.img(S.pic(n.logo, 'w300')), c = u.card = { ms: R.COUNT * 1000, n: R.COUNT, num, over }; num.appendChild(el('b', { text: String(R.COUNT) }));
      c.acts = el('div', { class: 'gos' }); c.el = el('div', { class: 'upnext' }, [el('div', { class: 'still' }, [pic, num]), el('div', { class: 'tx' }, [el('small', { text: S.t('Next episode') }), el('h2', { text: V.epName(n) }), name ? el('p', { text: name }) : null, c.acts])]);
      this.cardActs(); box().appendChild(c.el); box().classList.add('card-on'); S.focus(c.acts.firstChild);
    },
    cardActs() {
      const c = this.ui.card, had = c.acts.contains(document.activeElement); c.acts.textContent = '';
      c.acts.appendChild(go('main', 'play', S.t('Watch now'), () => this.advance(false)));
      c.acts.appendChild(c.over ? go('', 'list', S.t('Back to the list'), () => this.close()) : go('', 'close', S.t('Watch the credits'), () => { this.skipCard = true; this.dropCard(); })); if (had) S.focus(c.acts.firstChild);
    },
    dropCard() { const u = this.ui; if (!u || !u.card) return; u.card.el.remove(); u.card = null; box().classList.remove('card-on'); },
    advance(auto) {
      if (!this.nextEp()) return this.finish(); this.pos = this.dur; this.save(); this.dropCard();
      if (auto) { this.row = (this.row || 0) + 1; if (R.tired(this.row, Date.now() - (this.touched || 0))) return this.askStill(); }
      this.goTo(this.index + 1, auto);
    },
    ended() {
      if (this.live) return this.error('PLAYER_ERROR_CONNECTION_FAILED');
      this.pos = this.dur; this.save(); if (!this.nextEp()) return this.finish(); if (this.skipCard) return this.advance(true);
      const c = this.ui && this.ui.card; if (c) { c.over = true; this.cardActs(); } else this.offer(true);
    },
    /* Film ya da dizinin son bölümü bitti: oynatıcı kapanır, öneriler açılır. */
    finish() {
      const it = this.item, what = it.kind === 'vod' ? it : it.kind === 'ep' ? it.show : null; this.pos = this.dur; this.save(); this.close();
      if (what) { S.lib.markDone(what.id); if (S.app.source) S.app.open(new V.After(what)); }
    },
    credits() { return !this.live && this.dur > 0 && this.pos > this.dur * R.END && (this.item.kind === 'vod' || (this.item.kind === 'ep' && !!this.item.show && !this.nextEp())); },

    /* ---- Uzun süre kumandaya dokunulmadı ---- */
    askStill() {
      const n = this.nextEp(), u = this.ui; this.hideBar(); this.closeSheet(); this.halt(); this.waiting(''); this.text(''); saver(true); this.report();
      const yes = go('main', 'play', S.t('Resume'), () => { this.row = 0; this.touched = Date.now(); saver(false); this.goTo(this.index + 1); }), art = S.img(S.pic((n.show && n.show.back) || n.logo, 'w1280'));
      u.ask = el('div', { class: 'still-there' }, [art, el('div', { class: 'tx' }, [el('h1', { text: S.t('Are you still watching?') }), el('p', { text: S.t('{show}, next is {what}', { show: n.series || (n.show && n.show.name) || '', what: V.epName(n) + (proper(n) ? ': ' + proper(n) : '') }) }), el('div', { class: 'gos' }, [yes, go('', 'list', S.t('Back to the list'), () => this.close())])])]);
      box().appendChild(u.ask); S.focus(yes); this.askTimer = setTimeout(() => { if (this.ui && this.ui.ask) this.close(); }, R.QUIET);
    },

    /* ---- Bölümler: izlerken sağda açılır, video oynamaya devam eder ---- */
    openEps() {
      const u = this.ui, all = this.list, now = this.item; if (!u || !all) return; this.hideBar(); this.closeSheet(); this.dropCard(); this.closeEps();
      const seasons = []; all.forEach(e => { const s = seasons.find(x => x.id === e.season); if (s) s.items.push(e); else seasons.push({ id: e.season, items: [e] }); });
      const e = u.eps = { seasons, at: Math.max(0, seasons.findIndex(s => s.items.includes(all[this.index]))), tabs: el('div', { class: 'chips' }) };
      e.list = new S.VList({ rowH: 18.2, draw: x => V.epCard(x, x.id === now.id), pick: x => (x.id === now.id ? this.closeEps() : this.goTo(all.indexOf(x))) });
      seasons.forEach((s, i) => e.tabs.appendChild(S.btn('chip', S.t('Season {n}', { n: s.id || 1 }), () => { this.epsSeason(i); e.list.focus(); })));
      e.el = el('div', { class: 'epsheet' }, el('div', { class: 'eps' }, [el('div', { class: 'chipbox' }, e.tabs), e.list.el])); box().appendChild(e.el); box().classList.add('sheet-on');
      this.epsSeason(e.at, seasons[e.at].items.findIndex(x => x.id === now.id)); e.list.focus();
    },
    epsSeason(i, at) { const e = this.ui.eps; e.at = i; Array.from(e.tabs.children).forEach((c, n) => c.classList.toggle('here', n === i)); const c = e.tabs.children[i]; e.tabs.style.transform = 'translateX(' + -Math.max(0, Math.min(c.offsetLeft - innerWidth * .15, e.tabs.scrollWidth - e.tabs.parentNode.clientWidth)) + 'px)'; e.list.set(e.seasons[i].items, Math.max(0, at || 0)); },
    closeEps() { const u = this.ui; if (!u || !u.eps) return; u.eps.el.remove(); u.eps = null; box().classList.remove('sheet-on'); if (document.activeElement) document.activeElement.blur(); },
    epsKey(k, act) {
      const e = this.ui.eps; if (k === 'back') return this.closeEps();
      if (e.tabs.contains(act)) { if (k === 'down' || k === 'ok') return e.list.focus(); const n = e.at + (k === 'left' ? -1 : k === 'right' ? 1 : 0); if (n !== e.at && e.seasons[n]) { this.epsSeason(n); S.focus(e.tabs.children[n]); } return; }
      if (k === 'ok') return act.run && act.run(); if (k === 'left') return S.focus(e.tabs.children[e.at]); if (k === 'right') return;
      if (!e.list.key(k) && k === 'up') S.focus(e.tabs.children[e.at]);
    },

    /* Bu ekranlar açıkken tuşlar önce buraya gelir; true dönerse iş bitmiştir. */
    endKey(k, act) {
      const u = this.ui, c = u.card; this.touched = Date.now(); this.row = 0;
      if (u.ask) { if (k === 'back') this.close(); else if (k === 'ok' || k === 'play' || k === 'toggle') (k === 'ok' && act.run ? act : u.ask.querySelector('.main')).run(); else S.move(u.ask, k); return true; }
      if (u.eps && ['back', 'ok', 'left', 'right', 'up', 'down', 'chup', 'chdown'].includes(k)) { this.epsKey(k, act); return true; }
      if (c && !(u.bar && u.bar.contains(act))) {
        if (!c.acts.contains(act)) act = S.focus(c.acts.firstChild) && document.activeElement;
        if (k === 'ok') { act.run(); return true; } if (k === 'left' || k === 'right') { S.move(c.acts, k); return true; } if (k === 'up' || k === 'down') return true;
        if (k === 'back') { if (c.over) this.close(); else { this.skipCard = true; this.dropCard(); } return true; }
        if (c.over && ['play', 'toggle', 'forward', 'rewind', 'pause'].includes(k)) { if (k !== 'rewind' && k !== 'pause') this.advance(false); return true; }
      }
      if (k === 'back' && !u.sheet && !(u.bar && u.bar.contains(act)) && this.credits()) { this.finish(); return true; }
      return false;
    }
  });
  setInterval(() => P.watch(), 250);

  /* ================= Film ya da dizi bitti: benzerleri ================= */
  const kept = {};
  V.recs = it => kept.id === it.id ? kept.list : (Object.assign(kept, { id: it.id, list: gather(it).catch(e => { kept.id = null; throw e; }) }), kept.list);
  async function gather(it) {
    const src = S.app.source, ids = new Set([it.id].concat(S.lib.done)), names = new Set([R.bare(it.name)]), out = [];
    const add = l => l.forEach(x => { const n = R.bare(x.name); if (ids.has(x.id) || names.has(n) || !x.logo) return; ids.add(x.id); names.add(n); out.push(x); }), ask = p => Promise.resolve(p).catch(() => []);
    const stem = it.kind === 'vod' ? R.stem(it.name) : '', [same, like] = await Promise.all([stem ? ask(src.find('vod', stem, 40)) : [], src.like ? ask(src.like(it, 20)) : []]), y = +it.year || 0;
    add(same.filter(x => R.sequel(x.name, stem)).sort((a, b) => ((+a.year || 0) < y) - ((+b.year || 0) < y) || (+a.year || 0) - (+b.year || 0)).slice(0, 4)); add(like); // önce devam filmleri, yenisi başta
    if (out.length < 8) add(await ask(src.newest(it.kind, 24)));
    return out.slice(0, 20);
  }
  V.After = class {
    constructor(it) { this.it = it; this.main = el('div', { class: 'sheet2' }); this.rows = new S.Rows({ gap: 2.4 }); this.rows.onFocus = x => this.look(x); this.el = el('div', { class: 'page detail after' }, [el('p', { class: 'done' }, [S.icon('check'), el('span', { text: S.t(it.kind === 'series' ? 'You finished the series {name}' : 'You finished {name}', { name: it.name }) })]), this.main, this.rows.el]); }
    show() {
      S.sky.set('art'); S.sky.el.classList.add('calm'); stage(this.cur || this.it); if (this.list) return;
      V.recs(this.it).then(l => {
        this.list = l; if (!l.length) { if (S.app.detail === this) S.app.close(); return; }
        const film = this.it.kind !== 'series'; this.rows.set([{ id: 'after', title: S.t(film ? 'You might like one of these next' : 'You can look at these too'), icon: film ? 'vod' : 'series', w: 20, h: 30, items: l, card: x => V.poster(x), pick: x => S.app.open(new V[film ? 'Film' : 'Show'](x)) }]); if (S.app.detail === this) this.enter();
      }).catch(() => { if (S.app.detail === this) S.app.close(); });
    }
    look(x) { if (!x) return; const was = this.cur; this.cur = x; this.write(x);
      V.h.later(this, 't', was ? 1200 : 0, () => { if (S.app.detail === this && this.cur === x && !S.player.item) stage(x); });
      if (!x.plot) V.h.later(this, 't2', 600, async () => { const d = await S.app.source.details(x).catch(() => x); if (this.cur !== x || !d.plot) return; Object.assign(x, d); this.write(x); });
    }
    write(x) { this.main.textContent = ''; [el('h1', { text: x.name }), facts(x), x.plot ? el('p', { class: 'plot', text: x.plot }) : null].forEach(e => e && this.main.appendChild(e)); }
    enter() { return this.rows.rows.length ? this.rows.focus() : false; }
    key(k) { if (k === 'back') return 'close'; if (this.rows.rows.length) this.rows.key(k); }
  };
})();
