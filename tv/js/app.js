'use strict';
(function () {
  const tz = window.tizen;

  /* ---- TV'nin içindeki servisle bağlantı (telefondan gelenler buradan geçer) ---- */
  const link = S.link = {
    base: 'http://127.0.0.1:8787', info: null, links: [], devices: [], playing: null, problem: '',
    start() {
      if (window.SUPERAPP_BASE) this.base = window.SUPERAPP_BASE;
      if (tz) this.wake();
      this.connect();
    },
    wake() {
      try {
        const pkg = tz.application.getCurrentApplication().appInfo.packageId;
        tz.application.launchAppControl(new tz.ApplicationControl('http://tizen.org/appcontrol/operation/service'), pkg + '.Service', () => {}, e => { this.problem = S.t('The phone link could not start: {why}', { why: e.message }); S.app.changed(); });
      } catch (e) { this.problem = S.t('The phone link could not start: {why}', { why: e.message }); }
    },
    connect() {
      const es = new EventSource(this.base + '/ui/events');
      const on = (n, f) => es.addEventListener(n, e => f(JSON.parse(e.data)));
      let misses = 0;
      es.onerror = () => {
        if (es.readyState !== 2 && ++misses < 5) return;
        es.close(); if (tz && misses) this.wake();
        setTimeout(() => this.connect(), 2000);
      };
      on('hello', d => {
        misses = 0; this.info = d; this.links = d.links || []; this.devices = d.devices || []; this.problem = ''; S.code.set(d.code); S.app.asleep(d.sleep);
        const mine = S.app.playlist;
        if (d.playlist && JSON.stringify(d.playlist) !== JSON.stringify(mine)) S.app.setPlaylist(d.playlist);
        else if (!d.playlist && mine) this.savePlaylist(mine);
        S.apps.told = ''; S.apps.tell(); const W = S.weather, own = S.db.get('place', null);
        if (this.due) this.savePlace(this.due); else if (d.place) { if (JSON.stringify(d.place) !== JSON.stringify(own)) W.move(d.place); } else if (own) this.savePlace(own);
        this.push(); S.app.changed();
      });
      on('links', d => { this.links = d; S.app.changed(); });
      on('code', d => S.code.set(d));
      on('host', d => { if (this.info) this.info.host = d; S.app.changed(); });
      on('devices', d => { this.devices = d.list; if (S.app.detail && S.app.detail.devices) S.app.detail.update(); S.app.changed(); if (d.fresh) S.toast(S.t('{name} is paired.', { name: d.fresh }), 6000); });
      on('playlist', d => { S.app.setPlaylist(d, true); S.toast(S.t('IPTV list added: {name}', { name: d.name })); });
      on('place', d => { this.due = null; S.weather.move(d); const v = S.app.detail; if (v && v.city) S.app.close(); S.app.changed(); S.toast(S.t('The weather is now for {place}.', { place: d.name })); });
      on('play', d => S.player.open({ id: 'l:' + d.url, kind: 'link', name: decode(d.url), urls: [d.url] }));
      on('subtitle', d => S.player.external(d.name, Uint8Array.from(atob(d.data), c => c.charCodeAt(0))));
      on('home', () => S.app.home());
      on('sleep', d => S.app.asleep(d.at));
      on('sleep-soon', () => S.toast(S.t('The TV turns off within a minute. To cancel, open Power in the top menu.'), 15000));
      on('text', d => S.app.text(d.text));
      on('key', d => S.press(d.code)); // telefon ya da bilgisayardaki kumanda
      on('volume', d => S.volume(d.key));
      on('ask', d => S.desk.answer(d)); // telefondaki film ve dizi listesi
      on('cmd', d => {
        const P = S.player; if (!P.active) return; if (d.cmd === 'close') return P.close();
        if (d.cmd === 'sub') P.setSub(d.id); if (d.cmd === 'audio') P.setAudio(d.id); if (d.cmd === 'toggle') P.toggle(); if (d.cmd === 'seek' && isFinite(d.by)) P.seek(+d.by); if (d.cmd === 'goto' && isFinite(d.ms)) P.seek(+d.ms - P.pos); P.refreshBar();
      });
    },
    /* Servise ulaşılamazsa bir sonraki bağlantıda yeniden denenir; yoksa servisteki eski şehir geri gelirdi. */
    savePlace(p) { this.due = p; this.post('/ui/place', p).then(() => { if (this.due === p) this.due = null; }).catch(() => {}); },
    post(path, data) { return fetch(this.base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }).then(r => r.json()); },
    state(playing) { this.playing = playing; this.push(); },
    push() { if (this.info) this.post('/ui/state', { visible: !document.hidden, playing: this.playing, lang: S.lang }).then(r => { const u = r.used || {}; Object.keys(u).forEach(id => S.apps.used({ id }, u[id])); if (!document.hidden) S.apps.sort(); }).catch(() => {}); },
    savePlaylist(pl) { this.post('/ui/playlist', { playlist: pl }).catch(() => {}); },
    home(on) { this.post('/ui/home', { on }).catch(() => {}); },
    /* Home tuşu: TV bu tuşu uygulamalara vermiyor, yalnızca Samsung ekranını açıyor. Sayfa, öndeki uygulamayı kendisi izler ve Samsung ekranını
       görür görmez öne gelir; servis (/ui/front) bunu yedekler. Saat bir işçide döner, çünkü arkadaki sayfanın kendi sayacı saniyede bire düşüyor. */
    HOME: S.TV.home, stay: 0,
    watch() {
      const front = () => { try { return webapis.appcommon.getForegroundAppId() || ''; } catch (e) { return ''; } }; let was = '', at = 0, ticker = null, gone = 0, rest = false, tried = 0, homing = 0, on = false;
      /* Ana sayfayı çizmek TV'de 0,2 sn sürüyor ve öne gelişi geciktiriyor: önce öne gelinir, sonra çizilir. */
      const land = () => { if (!homing) return; clearTimeout(homing); homing = 0; S.app.home(); };
      if (!tz) return; let me = ''; try { me = tz.application.getCurrentApplication().appInfo.id; } catch (e) { /* bilinmiyor */ }
      const look = () => {
        const now = Date.now(); if (homing && now - tried < 700) return; // TV bizi öne alırken sorularla oyalanmasın; geldiğimizi focus haber verir
        const id = front(); if (!id) return; // açılışın ilk anında boş dönebilir: sormaya devam et
        if (id === me) { land(); was = ''; rest = false; if (!document.hidden && now - gone > 1500) stop(); return; }
        const fresh = id !== was; if (fresh) { S.apps.met(id); rest = id === this.HOME && now < this.stay; if (rest || id !== this.HOME) this.stay = 0; tried = 0; }
        if (id === this.HOME && !rest && S.prefs.home === 'on' && !tried) { tried = now; try { tz.application.launch(me); if (!homing) homing = setTimeout(land, 2500); } catch (e) { /* servis dener */ } }
        const late = id === this.HOME && tried && now - tried < 900; // kendi denemesi tutmazsa servis açar
        if (late || (!fresh && now - at < 1000)) { was = id; return; } was = id; at = now; this.post('/ui/front', { id }).catch(() => {});
      };
      /* İşçi açılışta kurulur, hep durur: Home anında kurmak zaman yer.
         Her soru sayfayı 5 ms kadar durduruyor. Sayfa arkadaysa (1) bunun zararı yok; üstümüzde yalnızca bir TV bildirimi varsa (2) ekran hâlâ görünüyor
         ve kullanıcı geziniyor olabilir: ilk bir saniyeden sonra yarım saniyede bir sorulur. Home'a basılırsa sayfa arkaya düşer, hızlı tempoya dönülür. */
      try { ticker = new Worker(URL.createObjectURL(new Blob(['var n=0,t=0;onmessage=function(e){var m=e.data;clearInterval(t);n=0;if(m)t=setInterval(function(){n++;if(n<(m>1?40:50)||n%(m>1?20:3)===0)postMessage(0)},25)}'], { type: 'text/javascript' }))); ticker.onmessage = () => { if (on) look(); }; } catch (e) { setInterval(() => { if (on) look(); }, 100); }
      let pace = 0; const start = () => { look(); gone = Date.now(); const p = document.hidden ? 1 : 2; if (on && p === pace) return; on = true; pace = p; if (ticker) ticker.postMessage(p); };
      const stop = () => { on = false; if (ticker) ticker.postMessage(0); };
      window.addEventListener('blur', start); window.addEventListener('focus', land); document.addEventListener('visibilitychange', () => { if (document.hidden) start(); }); if (document.hidden) start();
    },
    /* Servise haber: birazdan öne gelen uygulamayı biz açıyoruz, Home tuşu sanma. */
    expect(stay) { return Promise.race([this.post('/ui/expect', { stay: !!stay }), new Promise(r => setTimeout(r, 300))]); },
    open(u) { this.post('/ui/open', { u }).then(r => S.toast(r.message)).catch(() => S.toast(S.t('The link could not be opened.'))); },
    clear() { this.links = []; this.post('/ui/clear-links', {}).catch(() => {}); S.app.changed(); },
    /* Telefon sayfasının adresi. Karekoddakinde ?qr var: sayfa kodu kendisi ister. Anahtar adreste durmaz, linki gören giremez. */
    site() { const i = this.info; return i && i.ips.length ? 'http://' + i.ips[0] + ':' + i.port : null; },
    address(page) { const a = this.site(); return a && a + '/?qr' + (page ? '#' + page : ''); },
    code(show) { this.post('/ui/code', { show }).catch(() => S.toast(S.t('The service on the TV cannot be reached.'))); },
    unpair(id) { this.post('/ui/unpair', { id }).catch(() => S.toast(S.t('The service on the TV cannot be reached.'))); }
  };
  const decode = u => { try { return decodeURIComponent(u.split(/[?#]/)[0].split('/').pop()) || u; } catch (e) { return u; } };

  /* ---- Eşleştirme kodu: yeni telefon ya da bilgisayar isteyince köşede durur. Odağı almaz, film sürer; Geri kapatır ---- */
  S.code = {
    el: null, gone: 0,
    set(d) {
      if (this.el) { this.el.remove(); this.el = null; this.gone = Date.now(); } clearTimeout(this.t); if (!d) return;
      this.el = S.el('div', { id: 'code', role: 'status' }, [S.el('p', { text: S.t('Enter this code on the new device') }), S.el('b', { text: d.value.slice(0, 3) + ' ' + d.value.slice(3) }), S.el('small', { text: S.t('It works for {n} min. If nobody here asked for it, press Back.', { n: Math.max(1, Math.round(d.left / 60000)) }) })]);
      document.body.appendChild(this.el); this.t = setTimeout(() => this.set(null), d.left);
    },
    /* Basılı kalan Geri tuşu, kodu kapattıktan sonra sayfayı da kapatmasın. */
    key(k) { if (k !== 'back') return false; if (this.el) { this.set(null); S.link.code(false); return true; } return Date.now() - this.gone < 400; }
  };

  /* ---- "Emin misin?" kutusu: Hayır seçili gelir, Geri tuşu da Hayır demektir ---- */
  S.sure = {
    el: null,
    open(o) {
      if (this.el) return; const no = S.btn('go', [S.icon('close'), S.el('span', { text: S.t('No') })], () => this.shut()), yes = S.btn('go', [S.icon(o.icon), S.el('span', { text: o.yes })], () => { this.shut(); o.run(); });
      this.el = S.el('div', { id: 'sure', role: 'alertdialog', 'aria-label': o.title }, S.el('div', { class: 'box' }, [S.el('h1', { text: o.title }), o.text ? S.el('p', { text: o.text }) : null, S.el('div', { class: 'gos' }, [no, yes])]));
      this.at = Date.now(); document.body.appendChild(this.el); S.focus(no);
    },
    shut(quiet) { const e = this.el; if (!e) return; this.el = null; e.remove(); if (!quiet) S.app.refocus(); },
    key(k) {
      const [no, yes] = this.el.querySelectorAll('.f'), at = document.activeElement;
      if (k === 'back') { if (Date.now() - this.at > 400) this.shut(); return; } // basılı kalan Geri tuşu kutuyu açar açmaz kapatmasın
      if (k === 'left') return S.focus(no); if (k === 'right') return S.focus(yes); if (k === 'ok') (at === yes ? yes : no).run(); else if (at !== yes) S.focus(no);
    }
  };

  /* ---- Kabuk: üstte cam menü, altında seçili bölüm, üstüne açılan film/dizi sayfası ---- */
  const TABS = [['apps', S.t('Apps'), 'Apps'], ['live', S.t('Live TV'), 'Live'], ['vod', S.t('Movies'), 'Films'], ['series', S.t('Series'), 'Series'], ['search', S.t('Search'), 'Search'], ['phone', S.t('Phone'), 'Phone'], ['setup', S.t('Settings'), 'Setup'], ['power', S.t('Power'), 'Power']];
  const NEEDS = ['live', 'vod', 'series', 'search'];
  const el = S.el, root = document.getElementById('root');
  const main = el('main', {}), over = el('div', { id: 'over' });
  const clock = el('div', { class: 'clock' }), chip = el('div', { class: 'wchip' }), glow = el('i', { class: 'glow' });
  const tabs = TABS.map(([id, name], i) => S.btn('tab' + (i > 3 ? ' small' : ''), [S.icon(id), el('span', { text: name })], () => { app.tab(i); app.toPage(); }, { 'aria-label': name }));
  const nav = el('nav', {}, [el('div', { class: 'pill glass' }, [glow].concat(tabs)), chip, S.cat.el, clock]);

  /* Menü, Nevzat ve saat yan yana sığmıyorsa (uzun tarih, açık sekme adı) önce küçük hava durumu çekilir, sekmelerin arası daralır. */
  let room = {}; // her sekme için bir kez ölçülür: her tuşta ölçmek 20 ms sürüyordu
  const measured = at => {
    const key = [at, clock.day, chip.textContent, tabs[TABS.length - 1].textContent].join('|'); if (room[key]) return room[key]; if (Object.keys(room).length > 60) room = {};
    const was = nav.classList.contains('tight'); nav.classList.remove('tight'); const tight = tabs[0].parentNode.offsetWidth + chip.offsetWidth + S.cat.el.offsetWidth + clock.offsetWidth > nav.offsetWidth * .9; nav.classList.toggle('tight', tight);
    const r = { tight, w: tabs[at].offsetWidth + 'px', x: 'translateX(' + tabs[at].offsetLeft + 'px)' }; nav.classList.toggle('tight', was); return room[key] = r;
  };

  const app = S.app = {
    playlist: S.db.get('playlist', null), source: null, at: 0, zone: 'nav', pages: {}, page: null, detail: null,
    tab(i) {
      this.at = i; const [id, , cls] = TABS[i];
      tabs.forEach((t, n) => t.classList.toggle('here', n === i)); this.slide();
      const key = NEEDS.includes(id) && !this.source ? 'need' : id, next = this.pages[key] || (this.pages[key] = new S.views[key === 'need' ? 'Need' : cls]());
      if (next === this.page) return;
      /* Açılmış sekme atılmaz, saydamlaşıp bekler: her geçişte baştan boyamak TV'yi 0,2-0,5 sn donduruyordu. */
      if (this.page) { if (this.page.hide) this.page.hide(); this.page.el.classList.add('off'); }
      this.page = next; if (next.el.parentNode !== main) main.appendChild(next.el); next.el.classList.remove('off'); next.show();
    },
    slide() { const { tight, w, x } = measured(this.at); nav.classList.toggle('tight', tight); if (glow.style.width !== w) glow.style.width = w; if (glow.style.transform !== x) glow.style.transform = x; },
    toNav() { this.zone = 'nav'; document.body.classList.remove('in', 'oncat'); if (this.page && this.page.blur) this.page.blur(); S.focus(tabs[this.at]); this.slide(); return true; },
    toPage() { if (this.page.enter()) { this.zone = 'page'; document.body.classList.add('in'); this.slide(); } },
    /* Tümü → film → benzer film gibi üst üste açılan sayfalar geri tuşuyla sırayla kapanır. */
    open(view) { if (this.detail) { view.from = this.detail; this.detail.el.remove(); } else if (this.page && this.page.hide) this.page.hide(); this.detail = view; over.appendChild(view.el); document.body.classList.add('over'); view.show(); view.enter(); },
    close() { const v = this.detail; if (!v) return; if (v.end) v.end(); S.apps.sort(); v.el.remove(); if (v.from) { this.detail = v.from; over.appendChild(v.from.el); v.from.show(); if (v.from.update) v.from.update(); v.from.enter(); return; } this.detail = null; document.body.classList.remove('over'); this.page.show(); if (this.page.update) this.page.update(); this.zone = 'page'; this.page.enter(); },
    refocus() {
      if (S.player.active) return;
      if (this.detail) return this.detail.enter();
      if (this.zone === 'page' && this.page.enter()) return;
      this.toNav();
    },
    play(item, list, i, opts) {
      if (this.page && this.page.stop) this.page.stop();
      S.player.open(item, list, i, Object.assign({ back: () => { const v = this.detail || this.page; if (v.update) v.update(); S.sky.paint(); this.refocus(); } }, opts));
    },
    changed() { if (this.page && !S.player.active && ['apps', 'phone', 'setup', 'power'].includes(TABS[this.at][0]) || this.page === this.pages.need) this.page.update(); },
    setPlaylist(pl, fresh) {
      this.playlist = pl; S.db.set('playlist', pl); if (this.source && this.source.end) this.source.end(); this.source = S.makeSource(pl); this.ahead();
      const keep = TABS[this.at][0], busy = S.player.active;
      if (this.page && this.page.hide) this.page.hide(); Object.keys(this.pages).forEach(k => { if (!['apps', 'phone', 'setup', 'power'].includes(k)) this.pages[k].el.remove(); });
      this.pages = { apps: this.pages.apps, phone: this.pages.phone, setup: this.pages.setup, power: this.pages.power }; if (this.detail) { this.detail.el.remove(); this.detail = null; document.body.classList.remove('over'); }
      if (this.page && !['apps', 'phone', 'setup', 'power'].includes(keep)) { this.page = null; this.tab(this.at); if (!busy) this.toNav(); } else this.changed();
      if (this.source) this.source.login().catch(e => S.toast(e.message, 9000));
    },
    /* Listeler, sen sekmeye varmadan arkada hazırlanır; izlerken beklenir. */
    ahead() { clearTimeout(this.pre); if (!this.source) return; const src = this.source, kinds = ['live', 'series', 'vod'], next = () => { if (src !== this.source || !kinds.length) return; if (document.hidden || S.player.item || S.cat.full) return this.pre = setTimeout(next, 5000); src.ready(kinds.shift()).then(() => { if (!kinds.length && src.adopt) src.adopt().then(n => { if (n && this.page && this.page === this.pages.vod && this.page.update) this.page.update(); }, () => {}); this.pre = setTimeout(next, 400); }, () => {}); }; this.pre = setTimeout(next, 5000); },
    text(t) {
      S.sure.shut(true); S.splash.end(); S.cat.close(true); if (S.player.active) return;
      if (this.detail && this.detail.text) return this.detail.text(t);
      if (!this.source) return S.toast(S.t('Add your IPTV list first to search.'));
      if (this.detail) this.close();
      this.tab(4); this.zone = 'page'; document.body.classList.add('in'); this.page.text(t);
    },
    launch(id, name) {
      if (!tz) return S.toast(S.t('{name} opens only on the TV.', { name }));
      const bad = () => S.toast(S.t('{name} could not be opened. Is it installed on the TV?', { name }));
      const go = () => { try { tz.application.launch(id, () => {}, bad); } catch (e) { bad(); } };
      S.link.expect().then(go, go);
    },
    samsung() { if (!tz) return S.toast(S.t('The Samsung home screen opens only on the TV.')); S.link.stay = Date.now() + 10000; const go = () => { try { tz.application.launch(S.TV.home, () => {}, () => this.hide()); } catch (e) { this.hide(); } }; S.link.expect(true).then(go, go); },
    /* Home tuşuyla gelindi: ne açıksa kapat, ana menüye dön. */
    home() { S.sure.shut(true); S.cat.close(true); if (S.player.item) S.player.close(); while (this.detail) this.close(); clearTimeout(this.wait); this.tab(0); this.page.top(); this.toNav(); },
    /* Güç ve uyku: işi servis yapar, burası yalnızca ister ve kalan süreyi gösterir. */
    power(what) { return S.link.post('/ui/power', { what }).then(r => { if (r.message) S.toast(r.message, 9000); }, () => S.toast(S.t('The service on the TV cannot be reached.'))); },
    relaunch() { if (!tz) return location.reload(); this.power('relaunch').then(() => { try { tz.application.getCurrentApplication().exit(); } catch (e) { location.reload(); } }); },
    sleep(min) { S.link.post('/ui/sleep', { min }).then(r => { this.asleep(r.at); S.toast(r.message || S.t('The TV turns off in {time}.', { time: this.sleepLeft() }), 6000); }, () => S.toast(S.t('The service on the TV cannot be reached.'))); },
    asleep(at) { this.sleepAt = at || 0; this.tick(); if (this.page && this.page === this.pages.power) this.page.update(); },
    sleepLeft() { const m = Math.ceil(((this.sleepAt || 0) - Date.now()) / 60000); return m > 0 ? S.t('{n} min', { n: m }) : ''; },
    /* Yalnızca gizlenmek yetmez: arkadan Samsung ekranı çıkınca Home'a basıldı sanılıp NvzTV yeniden açılıyordu. samsung() bunun isteyerek olduğunu bildirir. */
    leave() { S.sure.open({ title: S.t('Close NvzTV?'), text: S.t('The TV’s own home screen opens.'), yes: S.t('Yes, close'), icon: 'power', run: () => this.samsung() }); },
    hide() { if (tz) { try { tz.application.getCurrentApplication().hide(); } catch (e) { /* ana ekranda kal */ } } },
    fx() { S.lite = S.prefs.fx === 'lite' || (S.prefs.fx === 'auto' && Date.now() - S.db.get('slowAt', 0) < 14 * 864e5); document.body.classList.toggle('lite', S.lite); S.sky.paint(); },
    tick() { const z = this.sleepLeft(), t = tabs[TABS.length - 1]; if (t.zz !== z) { t.zz = z; t.classList.toggle('zz', !!z); t.replaceChild(S.icon(z ? 'moon' : 'power'), t.firstChild); t.lastChild.textContent = z || S.t('Power'); this.slide(); if (this.page && this.page === this.pages.power) this.page.update(); } const d = new Date(), a = S.hm(d), b = S.date(d, { weekday: 'long', day: 'numeric', month: 'long' }); if (clock.said === a + b) return; clock.said = a + b; clock.day = b; clock.textContent = ''; clock.appendChild(el('b', { text: a })); clock.appendChild(el('span', { text: b })); },
    chip() { const w = S.weather.data; chip.textContent = ''; if (w) { chip.appendChild(S.wicon(w.now.code, w.now.day)); chip.appendChild(el('b', { text: Math.round(w.now.t) + '°' })); } },
    navKey(k) {
      const cat = document.activeElement === S.cat.el;
      if (k === 'left' || k === 'right') { // menü halka gibi döner: iki ucun arasında Nevzat durur
        const last = TABS.length - 1, n = cat ? (k === 'left' ? last : 0) : this.at + (k === 'left' ? -1 : 1);
        if (n < 0 || n > last) { clearTimeout(this.wait); this.tab(this.at); document.body.classList.add('oncat'); return S.focus(S.cat.el); }
        document.body.classList.remove('oncat');
        this.at = n; tabs.forEach((t, i) => t.classList.toggle('here', i === n)); S.focus(tabs[n]); this.slide();
        clearTimeout(this.wait); this.wait = setTimeout(() => this.tab(n), 200); return;
      }
      clearTimeout(this.wait);
      if (cat && k === 'ok') return S.cat.open(); document.body.classList.remove('oncat'); if (cat && k === 'back') return this.toNav();
      if (k === 'down' || k === 'ok') { this.tab(this.at); return this.toPage(); }
      if (k === 'back') { if (this.at) { this.tab(0); return this.toNav(); } return this.leave(); }
    },
    key(k) {
      if (this.detail) { const r = this.detail.key(k); if (r === 'close') this.close(); return r; }
      if (this.zone === 'nav') return this.navKey(k);
      const r = this.page.key(k); if (r === 'nav') this.toNav(); return r;
    }
  };

  /* Otomatik kip: üst üste üç ölçümde saniyede 35 karenin altında kalan TV'de camı hafiflet, iki haftada bir yeniden dene. */
  function measure(bad) {
    if (S.prefs.fx !== 'auto' || S.lite) return;
    const again = () => setTimeout(() => measure(0), 20000);
    if (document.hidden || S.player.item || S.cat.full) return again();
    let n = 0; const t0 = performance.now(), step = t => {
      n++; if (t - t0 < 2000) return requestAnimationFrame(step);
      if (document.hidden || S.player.item || S.cat.full || t - t0 > 4000) return again();
      if (n / 2 >= 35) return;
      if (bad < 2) return setTimeout(() => measure(bad + 1), 3000);
      S.db.set('slowAt', Date.now()); app.fx();
    };
    requestAnimationFrame(step);
  }

  /* Kumanda tuşuna basılmış gibi */
  S.press = code => { const e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true }); Object.defineProperty(e, 'keyCode', { value: code }); (document.activeElement || document.body).dispatchEvent(e); };
  S.volume = key => {
    const v = tz && tz.tvaudiocontrol; if (!v) return;
    try { if (key === 'mute') v.setMute(!v.isMute()); else { if (v.isMute()) v.setMute(false); if (key === 'volup') v.setVolumeUp(); else v.setVolumeDown(); } S.toast(v.isMute() ? S.t('The sound is off.') : S.t('Volume: {n}', { n: v.getVolume() }), 1500); } catch (e) { S.toast(S.t('The TV did not let the volume change.')); }
  };
  document.addEventListener('keydown', e => {
    const typing = document.activeElement && document.activeElement.tagName === 'INPUT';
    if (typing && e.keyCode === 8) return;
    if (e.keyCode === 65376 || e.keyCode === 65385) { if (typing) S.app.key('down'); return; } // TV klavyesi kapandı
    if (S.cat.full) { S.cat.close(); if (document.activeElement === S.cat.el) app.toNav(); e.preventDefault(); return; }
    const k = S.KEY[e.keyCode];
    if (!k) return;
    if (S.splash.on) { S.splash.skip(); e.preventDefault(); return; }
    if (S.code.key(k)) { e.preventDefault(); return; }
    if (S.sure.el) { S.sure.key(k); e.preventDefault(); return; }
    const r = S.player.active ? S.player.key(k) : app.key(k);
    if (r !== false || !typing) e.preventDefault();
  });
  document.addEventListener('click', e => {
    if (S.cat.full) { S.cat.close(); return app.toNav(); }
    if (S.player.active) { const f = e.target.closest('#player .f'); if (f) { S.focus(f); if (f.run) f.run(); } else S.player.showBar(true); return; }
    const f = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest('.f')).find(x => x && !x.closest('.off')) || e.target.closest('.f'); if (!f || f.closest('.off')) return; if (S.sure.el) { if (S.sure.el.contains(f)) f.run(); return; }
    if (!nav.contains(f) && !app.detail) { app.zone = 'page'; document.body.classList.add('in'); }
    S.focus(f); if (f.run) f.run();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) S.apps.sort(); link.push(); if (!document.hidden) { app.tick(); app.changed(); S.weather.load(); S.apps.load(); } });

  if (tz && tz.tvinputdevice) {
    for (const k of ['MediaPlay', 'MediaPause', 'MediaPlayPause', 'MediaStop', 'MediaRewind', 'MediaFastForward', 'ChannelUp', 'ChannelDown', 'ColorF0Red', 'ColorF2Yellow', 'Caption']) { try { tz.tvinputdevice.registerKey(k); } catch (e) { /* bu kumandada yok */ } }
  }

  document.documentElement.lang = S.lang; document.body.insertBefore(S.sky.el, root);
  [nav, main, over].forEach(x => root.appendChild(x)); S.cat.start();
  app.source = S.makeSource(app.playlist);
  app.fx(); app.tick(); app.tab(0); app.toNav();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { room = {}; app.slide(); });
  if (app.source) { app.source.login().catch(e => S.toast(e.message, 9000)); app.ahead(); }
  setInterval(() => app.tick(), 10000);
  S.weather.on(() => { app.chip(); if (nav.offsetWidth && app.at >= 0) app.slide(); }); app.chip(); // ilk kurulumda hava sonradan gelir: menü yeniden ölçülmezse saat ekrandan taşıyor
  /* TV uygulama listesini saniyeler içinde verir; açılış onu değil, yalnızca bilinen listenin logolarını bekler. */
  S.splash.run(() => Promise.all(Object.values(S.apps.icons))).then(() => S.apps.load()).then(() => S.latest.load()); setInterval(() => { if (!document.hidden && !S.player.item) S.latest.load(); }, 30 * 60e3);
  S.weather.load().then(() => S.logos.load()); setInterval(() => { if (!document.hidden) S.weather.load(); }, 20 * 60e3); setInterval(() => S.sky.paint(), 5 * 60e3);
  setTimeout(() => measure(0), 7000);
  link.start(); link.watch(); S.fresh.start();
})();
