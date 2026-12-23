'use strict';
/* Kanal izlerken soldan açılan panel: klasörler ve kanallar. Yayın arkada sürer. Seçilen kanal panel açıkken açılır;
   gelince panel kapanır, gelmezse panel kalır ve satırda nedeni yazar (listede yayın göndermeyen kanal çok). */
(function () {
  const el = S.el, V = S.views, P = S.player, L = V.Live.prototype, box = () => document.getElementById('player');

  class Pane {
    constructor() {
      this.groups = new S.VList({ rowH: 7, draw: c => this.drawCat(c), pick: () => this.toList(), onFocus: (c, i) => this.folder(i, 220) });
      this.list = new S.VList({ rowH: 11, draw: it => this.row(it), pick: (it, i) => this.choose(it, i) });
      this.head = el('h2'); this.msg = el('p', { class: 'note' });
      this.el = el('div', { class: 'zapper' }, [el('div', { class: 'cats' }, this.groups.el), el('div', { class: 'chans' }, [this.head, this.msg, this.list.el])]);
    }
    get page() { const p = S.app.pages.live; return p && p.cats && S.app.page === p && !S.app.detail ? p : null; }
    async start() {
      this.say(S.t('Loading channels…'));
      try {
        const page = this.page; this.cats = page ? page.cats : V.ownFolders().concat(await S.app.source.cats('live')); if (!P.ui || P.ui.chans !== this) return;
        const own = page && page.shown && page.list.items === P.list ? this.cats.indexOf(page.shown) : -1, at = own >= 0 ? own : this.cats.findIndex(c => !c.own && (P.item.cats || []).includes(c.id));
        this.wantList = true; this.groups.set(this.cats, Math.max(0, at)); this.folder(this.groups.at, 0);
      } catch (e) { this.say(e.message); }
    }
    folder(i, wait) { const was = this.cat; this.title(i); if (was === this.cat && !this.cat.own) return; clearTimeout(this.t3); if (wait) this.t3 = setTimeout(() => this.fill(this.cat), wait); else this.fill(this.cat); }
    async fill(c) {
      const run = this.run = (this.run || 0) + 1;
      try {
        const items = c.own ? c.get().slice() : await S.app.source.items('live', c.id); if (run !== this.run) return;
        this.shown = c; this.say(items.length ? '' : c.none || S.t('No channels in this folder.')); this.list.set(items, Math.max(0, items.findIndex(i => P.item && i.id === P.item.id)));
        if (this.wantList) { this.wantList = false; if (!this.toList()) this.toCats(); }
      } catch (e) { if (run === this.run) this.say(e.message); }
    }
    row(it) { const b = this.draw(it); if (P.item && P.item.id === it.id) b.classList.add('watching'); return b; }
    choose(it, i) {
      if (P.item.id === it.id && P.started) return P.closeChans();
      const items = this.list.items, page = this.page; this.moved = false; this.trying = it.id; P.hold = this;
      if (page) page.take(this.cat, items, it, i); else S.app.play(it, items, i);
      this.list.set(items, i); this.list.focus(i);
    }
    toList() { if (this.list.el.hidden || !this.list.items.length) return false; return this.list.focus(); }
    toCats() { return this.groups.focus(this.catAt); }
    end() { this.run = (this.run || 0) + 1; clearTimeout(this.t2); clearTimeout(this.t3); }
  }
  ['say', 'title', 'drawCat', 'draw', 'guide'].forEach(f => { Pane.prototype[f] = L[f]; });

  Object.assign(P, {
    openChans() {
      const u = this.ui; if (!u || !this.item || this.item.kind !== 'live' || !S.app.source || u.chans) return;
      this.hideBar(); this.closeSheet(); if (u.note) { u.note.remove(); u.note = null; }
      u.chans = new Pane(); this.holdChans(); u.chans.start();
    },
    holdChans() { box().appendChild(this.ui.chans.el); box().classList.add('sheet-on'); },
    closeChans() {
      const u = this.ui, c = u && u.chans; if (!c) return; c.end(); c.el.remove(); u.chans = null; box().classList.remove('sheet-on'); if (document.activeElement) document.activeElement.blur();
      if (this.failed) this.fail(this.why, this.silent);
    },
    /* Seçilen kanal geldi: kullanıcı bu arada gezmeye devam etmediyse panel çekilir. */
    tuned() { const c = this.ui && this.ui.chans; if (!c || c.trying !== this.item.id || c.moved) return; this.closeChans(); this.showBar(false); },
    chansKey(k, act) {
      const c = this.ui.chans; if (k === 'back') return this.closeChans(); if (k === 'stop') return this.close();
      if (k === 'ok') return act && act.run && c.el.contains(act) ? act.run() : undefined;
      c.moved = true;
      if (c.list.has()) {
        if (k === 'left') return c.toCats();
        if (k === 'red' || k === 'yellow') { const it = c.list.items[c.list.at]; S.toast(S.t(S.lib.toggleFav(it) ? 'Added to favourites.' : 'Removed from favourites.')); return c.list.redraw(c.list.at); }
        if (k !== 'right') c.list.key(k); return;
      }
      if (!c.groups.has()) return c.cats && (c.toList() || c.toCats());
      if (k === 'right') { if (c.shown === c.cat) return c.toList(); clearTimeout(c.t3); c.wantList = true; return c.fill(c.cat); }
      if (k !== 'left') c.groups.key(k);
    }
  });
})();
