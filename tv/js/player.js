'use strict';
/* Samsung AVPlay üzerinde oynatıcı: altyazı/ses seçimi, telefondan altyazı, kanal gezme, kaldığın yer. */
(function () {
  const av = () => window.webapis && webapis.avplay;
  const quiet = fn => { try { return fn(); } catch (e) { return undefined; } };
  const box = () => document.getElementById('player');
  let tapped = 0; window.addEventListener('keydown', () => { tapped = Date.now(); }, true);

  const P = S.player = {
    item: null, list: null, index: 0, run: 0, live: false, started: false, buffering: false, failed: false,
    subs: [], audios: [], sub: '-1', audio: '', ext: null, own: null, finding: false, delay: 0, full: false, mute: {}, why: '', hold: null,

    open(item, list, index, opts) {
      S.sure.shut(true);
      S.splash.end(); S.cat.close(true);
      if (!av()) return S.toast(S.t('No video player was found on this device.'));
      this.save(); this.halt(); S.steady(item);
      if (!this.auto) { this.touched = Date.now(); this.row = 0; } this.auto = false; this.skipCard = false; this.nudged = 0; // bkz. after.js
      // Elle seçilen altyazı/ses o dizi ya da film için saklanır; kanallarda aynı liste gezilirken korunur.
      this.wishKey = item.kind === 'vod' || item.kind === 'ep' ? (item.show || item).id : '';
      if (this.wishKey) { const c = S.db.get('choice', {})[this.wishKey] || {}; this.wishSub = c.sub || null; this.wishAudio = c.audio || null; } else if (!list || list !== this.wishList) { this.wishSub = null; this.wishAudio = null; }
      this.wishList = list || null;
      Object.assign(this, { item, list: list || null, index: index || 0, urlAt: 0, retries: 0, delay: 0, ext: null, seekTo: null, guide: [], opts: opts || {} });
      this.mini = this.opts.rect || null; // önizleme penceresi (Canlı TV)
      if (this.mini) this.unmount(); else this.mount();
      this.origin(item); this.load();
      if (!this.mini) this.entered();
    },
    /* Yerli yapımda ses etiketi ne derse desin ülkenin dilinde sayılır; sonucu saklanır, bir sonraki açılışta hazırdır. */
    origin(item) {
      const what = item.show || item, src = S.app.source, known = S.db.get('homemade', {})[what.id]; this.home = !!known; if (!this.wishKey || known !== undefined || !src || !src.local) return;
      src.local(what).then(v => { if (v === undefined) return; const all = S.db.get('homemade', {}), ids = Object.keys(all); if (ids.length > 600) delete all[ids[0]]; all[what.id] = v ? 1 : 0; S.db.set('homemade', all); if (this.item !== item) return; this.home = v; if (v && this.started) this.autoSub(); }).catch(() => {});
    },
    keep(part) { if (!this.wishKey) return; const all = S.db.get('choice', {}), old = all[this.wishKey]; delete all[this.wishKey]; const ids = Object.keys(all); if (ids.length > 300) delete all[ids[0]]; all[this.wishKey] = Object.assign({}, old, part); S.db.set('choice', all); },
    get active() { return !!this.item && !this.mini; },
    mount() {
      document.body.classList.add('playing');
      const b = box(); b.hidden = false; b.textContent = ''; b.className = '';
      this.ui = { subs: S.el('div', { id: 'subs' }), wait: S.el('div', { class: 'wait', text: S.t('Opening…') }), bar: null, sheet: null, fail: null };
      b.appendChild(this.ui.wait); b.appendChild(this.ui.subs); this.styleSubs();
      quiet(() => webapis.appcommon.setScreenSaver(webapis.appcommon.AppCommonScreenSaverState.SCREEN_SAVER_OFF));
      if (this.hold) { this.ui.chans = this.hold; this.hold = null; this.holdChans(); } // kanal paneli açık kalır (chans.js)
    },
    unmount() { this.ui = null; const b = box(); b.hidden = true; b.textContent = ''; b.className = ''; document.body.classList.remove('playing'); },
    entered() { if (this.item.kind === 'live') { this.showBar(false); if (this.started) S.lib.addRecent(this.item); this.epg(); } },
    /* Önizlemedeki yayın kesilmeden tam ekrana büyür, geri dönünce küçülür. */
    expand(opts, list, index) {
      if (!this.item) return;
      if (list) { this.list = this.wishList = list; this.index = index || 0; } // aynı kanal başka klasörden seçilmiş olabilir: kanal tuşları o klasörde gezer
      this.mini = null; this.opts = opts || {}; this.mount(); this.rect();
      if (this.started) this.waiting('');
      this.entered(); this.report();
    },
    shrink(rect, opts) {
      if (!this.item || this.failed) return false;
      this.mini = rect; this.opts = opts || {}; this.sub = '-1';
      clearTimeout(this.barTimer); this.unmount(); this.rect(); this.report();
      return true;
    },
    rect() { const r = this.mini || { x: 0, y: 0, w: 1920, h: 1080 }; quiet(() => av().setDisplayRect(r.x, r.y, r.w, r.h)); },
    /* AVPlay'de kırparak büyütme yok: setDisplayRect eksi konumu InvalidValuesError ile geri çevirir, setVideoRoi yalnızca tabela ekranlarında.
       Doldurmak görüntüyü ekrana yaymaktır; siyah bant yayının içindeyse kalır. */
    method() { return this.full ? 'PLAYER_DISPLAY_MODE_FULL_SCREEN' : 'PLAYER_DISPLAY_MODE_LETTER_BOX'; },

    load() {
      const run = ++this.run, item = this.item, url = item.urls[this.urlAt], host = url.split('/')[2];
      Object.assign(this, { want: {}, filling: false, seeking: false, started: false, failed: false, subs: [], audios: [], sub: '-1', audio: '', pos: 0, dur: 0, paused: false });
      this.live = item.kind === 'live'; this.waiting(S.t('Opening…')); this.text('');
      this.off(); this.finding = false;
      if (this.own && this.own.from !== url.split('#')[0]) this.dropOwn();
      if (!this.own) this.keys = null;
      if (this.names && this.names.url !== url) this.names = null;
      if (this.live || !/\.mkv(\?|$)/i.test(url) || S.db.get('noPeek', []).includes(host) || (this.names && this.names.url === url)) return this.start(run, url);
      this.names = { url, subs: [], audios: [] }; this.peeked = host;
      S.mkvPeek(url).then(n => { if (run !== this.run) return; Object.assign(this.names, n); this.start(run, url); });
    },
    start(run, url) {
      const a = av();
      const mine = fn => (...x) => { if (run === this.run) fn(...x); };
      try {
        a.open(url);
        a.setListener({
          onbufferingstart: mine(() => { this.filling = true; this.waiting(S.t('Loading…')); this.guard(run); }),
          onbufferingprogress: mine(() => {}),
          onbufferingcomplete: mine(() => { this.filling = false; clearTimeout(this.alarm); this.waiting(''); this.applyTracks(); }),
          oncurrentplaytime: mine(ms => this.tick(+ms)),
          onstreamcompleted: mine(() => this.ended()), // after.js
          onevent: mine(() => {}),
          onerror: mine(e => this.error(String(e))),
          onsubtitlechange: mine((dur, text) => this.embedded(+dur, text))
        });
        this.rect();
        // Kanal 4 sn'lik görüntü birikince başlar: açılır açılmaz takılmıyor (TV'de ölçüldü; ayarsızken açıldıktan sonra 1-3 sn daha bekliyordu).
        if (this.live) quiet(() => { a.setBufferingParam('PLAYER_BUFFER_FOR_PLAY', 'PLAYER_BUFFER_SIZE_IN_SECOND', 4); a.setBufferingParam('PLAYER_BUFFER_FOR_RESUME', 'PLAYER_BUFFER_SIZE_IN_SECOND', 8); });
        else quiet(() => a.setBufferingParam('PLAYER_BUFFER_FOR_RESUME', 'PLAYER_BUFFER_SIZE_IN_SECOND', 4)); // en azı bu; atladıktan sonraki dolmayı 1,2 sn'den 0,4 sn'ye indiriyor (TV'de ölçüldü)
        a.setDisplayMethod(this.method());
        this.guard(run); a.prepareAsync(mine(() => this.ready()), mine(e => this.error(String((e && e.name) || e))));
      } catch (e) { this.error(String(e.name || e)); }
    },

    /* Kanal ne açılıyor ne hata veriyorsa (sağlayıcı yayını yeniden başlatırken oluyor) ya da dolmayı bitiremiyorsa 12 sn sonra yeniden bağlanılır. */
    guard(run) { clearTimeout(this.alarm); if (this.live) this.alarm = setTimeout(() => { if (run === this.run && this.item && !this.failed && (!this.started || this.filling)) this.error('YANIT_YOK'); }, 12000); },
    ready() {
      const a = av();
      this.dur = +quiet(() => a.getDuration()) || 0;
      if (this.item.kind === 'link' && !this.dur) this.live = true;
      const saved = S.lib.progress[this.item.id];
      const from = this.resumeAt !== undefined ? this.resumeAt : saved && !this.live && !this.opts.fromStart ? saved.pos : 0;
      this.resumeAt = undefined; this.pos = from; // ilk saniyede çıkılırsa kaldığı yer silinmesin
      const go = () => {
        clearTimeout(this.alarm); a.play(); this.started = true; if (this.doubt) S.db.set('noPeek', S.db.get('noPeek', []).concat(this.doubt).slice(-20)); this.doubt = this.peeked = null; this.retries = 0; this.waiting(''); if (this.opts.onState) this.opts.onState('play');
        // İz seçimi AVPlay'de ancak oynatma başladıktan sonra geçerli.
        const run = this.run;
        setTimeout(() => { if (run !== this.run) return; this.readTracks(); this.autoTracks(); this.report(); this.refreshBar(); this.readOwn(run); }, 400);
        if (!this.live) this.showBar(false);
        this.report(); this.fill(); delete this.mute[this.item.id]; if (this.item.kind === 'live' && !this.mini) S.lib.addRecent(this.item); this.tuned(); // açılmayan kanal "son izlenen"e girmez
      };
      if (from > 0 && from < this.dur) {
        const run = this.run, then = () => { if (run === this.run) go(); };
        const jump = () => { if (run !== this.run) return; const k = S.keyBefore(this.own && this.own.keys || this.keys, from); try { a.seekTo(k === null ? from : Math.max(0, k - 150), then, then); } catch (e) { go(); } };
        // Dizin okunmadan gidilirse TV 36 sn donuyor (ölçüldü). Okunması en çok 6 sn beklenir.
        this.readOwn(run); if (this.own && !this.own.keys) Promise.race([this.own.known, new Promise(r => setTimeout(r, 6000))]).then(jump); else jump();
      } else go();
    },

    /* MP4 içindeki altyazıları TV yerine dosyadan okuruz (bkz. subs.js). Bulunamazsa TV'nin kendi listesi kalır. */
    isOwn() { return !this.live && /\.(mp4|m4v|mov)(\?|$)/i.test(this.item.urls[this.urlAt] || ''); },
    async readOwn(run) {
      if (!this.isOwn() || this.own || this.looked === run) return; this.looked = run;
      const m = new S.Mp4Subs(this.item.urls[this.urlAt]); this.own = m; this.finding = true; this.redrawSheet();
      const list = await m.open().catch(e => { console.warn('MP4 altyazı', e.message); return []; });
      if (run !== this.run || this.own !== m) return m.stop();
      this.finding = false; this.keys = m.keys || null; if (!list.length) this.dropOwn();
      if (!this.started) return; // izler oynatma başlayınca okunur (bkz. ready)
      this.readTracks(); this.autoSub(); this.report(); this.redrawSheet(); this.refreshBar();
    },
    dropOwn() { if (this.own) this.own.stop(); this.own = null; },
    readTracks() {
      const list = quiet(() => av().getTotalTrackInfo()) || [];
      const pick = type => { const own = list.filter(t => t.type === type), all = this.names && this.names[type === 'TEXT' ? 'subs' : 'audios'] || [], txt = all.filter(x => /^S_TEXT/.test(x.codec)), named = all.length === own.length ? all : type === 'TEXT' && txt.length === own.length ? txt : []; return own.map((t, n) => {
        let x = t.extra_info || {};
        if (typeof x === 'string') x = quiet(() => JSON.parse(x)) || {};
        const m = named[n] || {}, lang = String(x.track_lang || x.language || m.lang || '').trim();
        const known = S.langName(lang) || m.name;
        return { id: String(t.index), lang, forced: !!m.forced, label: (known || (lang && !/^und/i.test(lang) ? lang : S.t(type === 'TEXT' ? 'Subtitles {n}' : 'Audio {n}', { n: n + 1 }))) + (m.forced ? S.t(' (foreign dialogue only)') : '') };
      }); };
      const dedupe = l => l.map((t, i) => { const same = l.filter(o => o.label === t.label); return same.length > 1 ? Object.assign(t, { shown: t.label + ' ' + (l.slice(0, i + 1).filter(o => o.label === t.label).length) }) : t; }).map(t => ({ id: t.id, lang: t.lang, forced: t.forced, label: t.shown || t.label }));
      const first = t => (S.sameLang(t.lang, S.lang) ? 0 : S.sameLang(t.lang, 'en') ? 2 : 4) + (t.forced ? 1 : 0);
      const sorted = l => l.sort((a, b) => first(a) - first(b) || a.label.localeCompare(b.label, S.lang));
      const own = this.own && this.own.tracks.map((t, n) => ({ id: 'm' + n, lang: t.lang, forced: t.forced, label: (S.langName(t.lang) || t.name || t.lang || S.t('Subtitles {n}', { n: n + 1 })) + (/sdh|cc\b|işitme|hearing/i.test(t.name) ? S.t(' (for the hard of hearing)') : '') + (t.forced ? S.t(' (foreign dialogue only)') : '') }));
      this.subs = own && own.length ? dedupe(sorted(own)) : this.isOwn() && (this.own || !this.started) ? [] : dedupe(this.live ? pick('TEXT') : sorted(pick('TEXT'))); this.audios = dedupe(pick('AUDIO')); this.met();
      if (this.audios.length && !this.audio) {
        const cur = (quiet(() => av().getCurrentStreamInfo()) || []).find(t => t.type === 'AUDIO');
        this.audio = String(cur ? cur.index : this.audios[0].id);
      }
    },
    /* Yayınlarda rastlanan diller Ayarlar'daki altyazı ve ses seçeneklerine eklenir. */
    met() { const had = S.db.get('langs', []), l = this.subs.concat(this.audios).map(t => S.langCode(t.lang)).filter((c, i, a) => c && !had.includes(c) && a.indexOf(c) === i); if (l.length) S.db.set('langs', had.concat(l).slice(-12)); },
    autoTracks() {
      const audio = this.findTrack(this.audios, this.wishAudio || S.prefs.audioLang);
      if (audio && audio !== this.audio) this.setAudio(audio, true);
      this.autoSub();
    },
    findTrack(list, lang) { return (lang ? (list.find(t => !t.forced && S.sameLang(t.lang, lang)) || list.find(t => t.lang === lang) || list.find(t => S.sameLang(t.lang, lang)) || {}).id : undefined); },
    /* Altyazı varsayılanı: duyulan ses kullanıcının dilindeyse altyazı açılmaz (yalnızca varsa forced/yabancı-konuşma izi); ses başka dildeyse kullanıcının dilinde altyazı açılır. Ses izi etiketsiz ve tekse yabancı ses yok sayılır; yerli yapımda ülkenin dili esas alınır. Elle seçim her zaman geçerlidir. */
    autoSub() {
      if (this.ext) { this.sub = 'ext'; return; }
      if (this.wishSub === 'off') return;
      const lang = this.wishSub || S.prefs.subLang, cur = this.audios.find(t => t.id === this.audio) || {};
      /* Tek ses izi: yerli yapımda ülkenin dili; etiketliyse kendi dili; etiketsizse yabancı ses yok sayılıp ekranın dili sayılır. Çok ses izinde çalan izin dili. */
      const heard = this.audios.length < 2 ? (this.home ? S.tongue(S.country) : S.langCode(cur.lang) ? cur.lang : lang) : cur.lang;
      const id = !this.wishSub && S.sameLang(heard, lang) ? (this.subs.find(t => t.forced && S.sameLang(t.lang, lang)) || {}).id : this.findTrack(this.subs, lang);
      if (id !== undefined && id !== this.sub) this.setSub(id, true); else if (id === undefined && this.sub !== '-1') this.setSub('-1', true);
    },
    setSub(id, auto) {
      id = String(id); this.text('');
      if (id !== '-1' && id !== 'ext') {
        if (!this.subs.some(t => t.id === id)) return;
      }
      if (id === 'ext' && !this.ext) return;
      this.sub = id; if (this.own) this.own.pick(id[0] === 'm' ? +id.slice(1) : null); if (/^\d+$/.test(id)) this.select('TEXT', id);
      if (!auto) { this.wishSub = id === '-1' ? 'off' : id === 'ext' ? null : this.subs.find(t => t.id === id).lang; if (id !== 'ext') this.keep({ sub: this.wishSub }); }
      this.report(); this.redrawSheet();
    },
    setAudio(id, auto) {
      id = String(id);
      if (!this.audios.some(t => t.id === id)) return;
      this.audio = id; this.select('AUDIO', id);
      if (!auto) { this.wishAudio = this.audios.find(t => t.id === id).lang; this.keep({ audio: this.wishAudio }); if (!this.wishSub && !this.finding) this.autoSub(); }
      this.report(); this.redrawSheet();
    },
    /* Tampon dolarken ya da atlarken iz seçmek TV'yi 30 sn'ye kadar kilitliyor (ölçüldü): seçim o iş bitince uygulanır. */
    select(type, id) { this.want[type] = id; this.applyTracks(); },
    applyTracks() {
      if (!this.started || this.filling || this.seeking) return;
      const w = this.want; this.want = {};
      Object.keys(w).forEach(t => { try { av().setSelectTrack(t, +w[t]); } catch (e) { if (t === 'TEXT') this.sub = '-1'; S.toast(S.t(t === 'TEXT' ? 'The TV could not open these subtitles.' : 'The TV could not open this audio.')); } });
    },
    external(name, bytes) {
      if (!this.active) return S.toast(S.t('Open a movie or series first.'));
      const cues = S.parseSubs(S.decodeSubs(bytes));
      if (!cues.length) return S.toast(S.t('The subtitle file could not be read.'));
      this.ext = { name, cues }; this.delay = 0; this.setSub('ext');
      S.toast(S.t('Subtitles on: {name}', { name }));
    },
    embedded(dur, text) {
      if (!/^\d+$/.test(this.sub)) return;
      const run = this.run, id = this.sub;
      const show = () => {
        if (run !== this.run || id !== this.sub) return;
        this.text(S.cleanSub(text));
        clearTimeout(this.subTimer);
        if (dur > 0) this.subTimer = setTimeout(() => this.text(''), dur);
      };
      if (this.delay > 0) setTimeout(show, this.delay); else show();
    },
    text(t) { if (this.ui && this.ui.subs.textContent !== t) this.ui.subs.textContent = t; },
    styleSubs() { if (this.ui) this.ui.subs.className = 's' + S.prefs.subSize + ' p' + S.prefs.subPos; },
    subList() { return (this.ext ? [{ id: 'ext', label: this.ext.name }] : []).concat(this.subs); },

    tick(ms) {
      if (this.filling && !this.seeking && ms > this.pos + 200) { this.filling = false; this.applyTracks(); }
      this.pos = ms;
      if (!this.live && Math.abs(ms - (this.savedAt || 0)) > 10000) { this.savedAt = ms; this.save(); this.report(); }
      this.refreshTime();
    },
    save() {
      if (!this.item || !this.started || this.live || !this.dur) return;
      if (this.pos > 0) S.lib.setProgress(this.item, this.pos, this.dur);
      if (this.item.kind === 'ep') S.lib.setShow(this.item, this.list && this.list[this.index + 1], this.pos, this.dur);
    },
    clock() {
      const own = this.own && this.sub[0] === 'm';
      if (!this.item || !this.started || document.hidden || !(own || this.sub === 'ext')) return;
      const ms = quiet(() => av().getCurrentTime()); if (ms === undefined) return;
      if (own) this.own.need(+ms - this.delay);
      this.text(S.cueAt((own ? this.own : this.ext).cues, +ms - this.delay));
    },
    waiting(t) { if (this.ui) { this.ui.wait.textContent = t; this.ui.wait.hidden = !t; } },

    error(code) {
      console.warn('AVPlay', code);
      const wasPlaying = this.started;
      // Sunucu, dil adlarını okuduğumuz bağlantıyı hâlâ açık sayıyor olabilir: bir kez bekleyip yeniden dene.
      if (!wasPlaying && this.peeked) { const run = this.run; this.doubt = this.peeked; this.peeked = null; setTimeout(() => { if (run === this.run && this.item) this.load(); }, 1500); return; }
      this.doubt = null;
      if (wasPlaying && !this.live) { this.save(); this.resumeAt = this.pos; }
      // Canlı yayında önce diğer biçimi (m3u8/ts) dene, sonra birkaç kez yeniden bağlan.
      if (!wasPlaying && this.urlAt + 1 < this.item.urls.length) { this.urlAt++; return this.load(); }
      if (!wasPlaying && code === 'YANIT_YOK') return this.fail(S.t('The channel is not answering. Try again in a moment.'));
      const max = this.live ? 3 : wasPlaying ? 2 : 0, run = this.run, mine = () => run === this.run && this.item;
      const why = /CONNECTION|URI|NO_SUCH/.test(code) ? S.t('The server cannot be reached or the stream is off.') : /NOT_SUPPORTED/.test(code) ? S.t('The TV does not support this video format.') : S.t('The stream cannot be opened right now.');
      const again = () => {
        if (this.retries >= max) return this.fail(why);
        const n = ++this.retries; this.waiting(S.t(wasPlaying ? 'The stream dropped, reconnecting…' : 'Opening…'));
        setTimeout(() => { if (mine()) { this.load(); this.retries = n; } }, 1500 * n);
      };
      if (!this.live || (this.retries && this.retries < max) || (wasPlaying && max)) return again();
      /* Sağlayıcı, çalışmayan kanalda hata yerine boş sayfa gönderiyor; TV buna "biçim desteklenmiyor" diyor (2026-12-22, Sinema TV).
         Önceki kanalın bağlantısı henüz kapanmamış olabilir diye iki kez sorulur. */
      this.off(); const url = this.item.urls.find(u => /\.ts$/i.test(u)) || this.item.urls[0], ask = () => S.mutes(url).then(m => { if (!mine()) throw 0; return m; });
      ask().then(m => (m ? new Promise(ok => setTimeout(ok, 1200)).then(ask) : false)).then(m => (m ? this.fail(S.t('This channel is not broadcasting right now.'), true) : again()), () => {});
    },
    fail(why, silent) {
      this.failed = true; this.why = why; this.silent = !!silent; if (this.live) this.mute[this.item.id] = { at: Date.now(), why: S.t(silent ? 'Not broadcasting right now' : 'Could not be opened') }; this.run++; this.off();
      if (this.mini) { if (this.opts.onState) this.opts.onState('fail', why); return; }
      this.hideBar(); this.closeSheet(); this.waiting(''); if (this.ui.chans) { const l = this.ui.chans.list; this.report(); return l.redraw(l.at); }
      if (this.item.kind === 'live') { // kanalda ayrı sayfa açılmaz: kısa bir not, tuşlar her zamanki gibi
        if (this.ui.note) this.ui.note.remove();
        this.ui.note = S.el('div', { class: 'offair' }, [S.mark(this.item), S.el('div', {}, [S.el('b', { text: this.item.name }), S.el('p', { text: silent ? S.t('This channel is not broadcasting right now.') : why })])]); box().appendChild(this.ui.note); return this.report();
      }
      if (this.ui.fail) this.ui.fail.remove();
      const again = S.btn('go main', [S.icon('refresh'), S.el('span', { text: S.t('Try again') })], () => { this.ui.fail.remove(); this.ui.fail = null; this.urlAt = 0; this.retries = 0; this.load(); });
      this.ui.fail = S.el('div', { class: 'fail' }, [S.el('h1', { text: S.t('Could not be opened') }), S.el('p', { text: (this.item.title || this.item.name) + ': ' + why }), S.el('div', { class: 'gos' }, [again, S.btn('go', [S.icon('list'), S.el('span', { text: S.t('Back to the list') })], () => this.close())])]);
      box().appendChild(this.ui.fail); S.focus(again); this.report();
    },
    zap(step) {
      if (!this.list || this.list.length < 2) return;
      const n = this.list.length; let i = (this.index + step + n) % n;
      for (let x = 1; x < n && this.live && this.dead(this.list[i]); x++) i = (i + step + n) % n; // az önce açılmayan kanalın üstünden atla
      this.open(this.list[i], this.list, i, this.opts);
    },
    dead(it) { const m = this.mute[it.id]; return !!m && Date.now() - m.at < 10 * 60e3; },
    halt(soft) { this.run++; this.started = false; this.dropOwn(); clearTimeout(this.alarm); clearTimeout(this.askTimer); clearTimeout(this.subTimer); clearTimeout(this.seekTimer); clearTimeout(this.barTimer); if (soft) this.fade(); else this.off(); },
    off() { clearTimeout(this.lag); this.lag = 0; if (av()) { quiet(() => av().stop()); quiet(() => av().close()); } },
    /* TV'nin durdurma ve kapatma çağrıları ekranı kilitliyor: her seferinde 100–400 ms, seyrek olarak 5 sn (2026-12-23'te ölçüldü). Çıkarken ses hemen susar (2 ms),
       görüntüyü sayfa örter; asıl kapatma tuşlara 0,7 sn dokunulmayınca yapılır. Yeni yayın, HDMI ya da başka uygulama açılacaksa beklenmez (off, free). */
    fade() {
      if (!av()) return; clearTimeout(this.lag); quiet(() => av().pause()); const t0 = Date.now();
      const wait = () => { this.lag = setTimeout(() => (Date.now() - tapped < 700 && Date.now() - t0 < 6000 ? wait() : this.off()), 200) || 1; }; wait();
    },
    free() { if (this.lag) this.off(); },
    close() {
      this.save();
      const item = this.item, i = this.index, back = this.opts && this.opts.back;
      if (this.opts && this.opts.keep && this.opts.keep(item, i)) return;
      this.halt(true);
      this.item = null; this.mini = null; this.ext = null; this.unmount();
      quiet(() => webapis.appcommon.setScreenSaver(webapis.appcommon.AppCommonScreenSaverState.SCREEN_SAVER_ON));
      this.report();
      if (back) back(item, i); else if (S.app.page) S.app.refocus();
    },
    toggle(force) {
      if (!this.started) return;
      const pause = force === undefined ? !this.paused : force;
      try { pause ? av().pause() : av().play(); this.paused = pause; } catch (e) { return; }
      this.flash(pause ? 'pause' : 'play'); this.save(); this.report(); this.showBar(true);
    },
    /* TV yalnızca anahtar kareden başlıyor ve hedeften SONRAKİNE gidiyor: aralık 10 sn olan filmde +10 tuşu 16 sn ileri, −10 ise 2 sn geri götürüyordu
       (TV'de ölçüldü). Yerleri biliniyorsa doğrudan onlardan birine gidilir; 0,15 sn öncesi istenir ki yuvarlama bir sonrakine kaydırmasın. */
    goal() { return S.keyNear(this.keys, this.pos, this.seekTo); },
    seek(delta) {
      if (this.live || !this.dur || !this.started) return;
      if (this.seekTo === null || this.seekTo === undefined) this.seekTo = this.pos;
      this.seekTo = Math.max(0, Math.min(this.dur - 3000, this.seekTo + delta));
      this.flash(delta < 0 ? 'back10' : 'fwd10'); this.showBar(false); this.refreshTime();
      clearTimeout(this.seekTimer);
      this.seekTimer = setTimeout(() => this.commitSeek(), 550);
    },
    commitSeek() {
      if (this.seekTo === null) return;
      const to = this.seekTo = this.goal(), run = this.run;
      this.seeking = true;
      const done = () => { if (run === this.run) { this.seeking = false; this.applyTracks(); this.pos = to; this.seekTo = null; this.text(''); this.refreshTime(); this.report(); } };
      try { av().seekTo(Math.max(0, Math.round(to) - (this.keys ? 150 : 0)), done, done); } catch (e) { done(); }
    },
    async epg() {
      const item = this.item, src = S.app.source;
      this.guide = [];
      if (!src || !src.now) return;
      const g = await src.now(item).catch(() => []);
      if (this.item === item) { this.guide = g; this.refreshBar(); }
    },

    /* Basılan tuşun simgesi ekranın ortasında kısaca belirir. */
    flash(icon) { if (!this.ui) return; if (this.ui.flash) this.ui.flash.remove(); const f = this.ui.flash = S.el('div', { class: 'flash' }, S.icon(icon)); box().appendChild(f); setTimeout(() => f.remove(), 700); },

    /* ---- Alt bilgi çubuğu ---- */
    showBar(focus) {
      if (!this.ui || this.failed || this.ui.sheet || this.ui.chans) return;
      if (!this.ui.bar) { this.ui.bar = S.el('div', { class: 'bar' }); box().appendChild(this.ui.bar); box().classList.add('bar-on'); this.refreshBar(); }
      this.refreshBar();
      if (focus) S.focus(this.ui.bar.querySelector('.main') || this.ui.bar.querySelector('.f'));
      clearTimeout(this.barTimer);
      this.barTimer = setTimeout(() => this.hideBar(), this.paused ? 60000 : 5000);
    },
    hideBar() { if (this.ui && this.ui.bar) { this.ui.bar.remove(); this.ui.bar = null; box().classList.remove('bar-on'); if (document.activeElement) document.activeElement.blur(); } },
    /* Sade: altta karartı, üstünde ad, ince çizgi ve tuşlar. Yalnızca seçili tuşun adı yazar. */
    refreshBar() {
      const bar = this.ui && this.ui.bar; if (!bar) return;
      const had = bar.contains(document.activeElement) ? Array.from(bar.querySelectorAll('.f')).indexOf(document.activeElement) : -1;
      const it = this.item, now = this.live && this.guide && this.guide[0], hm = t => S.hm(t);
      const sub = now ? now.title : it.kind === 'ep' && !S.plainEp(it) ? it.name : '';
      const kids = [S.el('div', { class: 'hd' }, [S.el('b', { text: it.title || it.name }), sub ? S.el('span', { text: sub }) : null, now && this.guide[1] ? S.el('small', { text: S.t('Next at {time}', { time: hm(this.guide[1].start) }) + '  ' + this.guide[1].title }) : null])];
      if (!this.live || now) {
        const line = this.live ? S.el('div', { class: 'line' }, S.el('i')) : S.btn('line', [S.el('i'), S.el('em')], () => this.toggle(), { 'aria-label': S.t('Timeline') });
        kids.push(S.el('div', { class: 'tl' }, [this.live ? S.el('span', { class: 't', text: hm(now.start) }) : null, line, S.el('span', { class: 't end', text: this.live ? hm(now.end) : '' })]));
      }
      const act = (icon, label, run, cls) => S.btn('act' + (cls ? ' ' + cls : ''), [S.icon(icon), S.el('span', { class: 'lb', text: label })], run, { 'aria-label': label });
      const many = this.list && this.list.length > 1, ep = it.kind === 'ep', play = [], side = [];
      if (this.live) { if (it.kind === 'live') play.push(act('list', S.t('Channels'), () => this.openChans(), 'main')); if (many) play.push(act('prev', S.t('Previous channel'), () => this.zap(-1)), act('next', S.t('Next channel'), () => this.zap(1))); } else {
        play.push(act(this.paused ? 'play' : 'pause', S.t(this.paused ? 'Resume' : 'Pause'), () => this.toggle(), 'main'), act('back10', S.t('Back 10 seconds'), () => this.seek(-10000)), act('fwd10', S.t('Forward 10 seconds'), () => this.seek(10000)));
        play.push(act('restart', S.t('Start from the beginning'), () => { this.seekTo = 0; this.commitSeek(); this.showBar(true); }));
        if (ep && many && this.index + 1 < this.list.length) play.push(act('next', S.t('Next episode'), () => this.zap(1)));
        if (ep && many) play.push(act('list', S.t('Episodes'), () => this.openEps()));
      }
      side.push(act('sub', S.t(this.audios.length > 1 ? 'Subtitles and audio' : 'Subtitles'), () => this.openSheet(), this.live && it.kind !== 'live' ? 'main' : ''));
      if (it.kind === 'live' || it.kind === 'vod') side.push(act(S.lib.isFav(it) ? 'hearted' : 'heart', S.t(S.lib.isFav(it) ? 'Remove from favourites' : 'Add to favourites'), () => { S.lib.toggleFav(it); this.refreshBar(); }));
      side.push(act('fit', S.t(this.full ? 'Original ratio' : 'Fill the screen'), () => { this.full = !this.full; quiet(() => av().setDisplayMethod(this.method())); this.refreshBar(); }));
      kids.push(S.el('div', { class: 'acts' }, [S.el('div', { class: 'gr' }, play), S.el('div', { class: 'gr' }, side)]));
      bar.textContent = ''; kids.forEach(k => bar.appendChild(k));
      const all = bar.querySelectorAll('.f'); if (had >= 0) S.focus(all[Math.min(had, all.length - 1)]);
      this.refreshTime();
    },
    refreshTime() {
      const bar = this.ui && this.ui.bar; if (!bar) return;
      const seek = this.seekTo !== null && this.seekTo !== undefined, at = seek ? this.goal() : this.pos, now = this.live && this.guide && this.guide[0], i = bar.querySelector('.line i'); if (!i) return;
      const part = now ? (Date.now() - now.start) / (now.end - now.start) : this.dur ? at / this.dur : 0;
      i.style.width = Math.max(0, Math.min(1, part)) * 100 + '%';
      if (this.live) return;
      const knob = bar.querySelector('.line em'), t = S.time(at); knob.style.left = i.style.width; knob.classList.toggle('seek', seek); knob.setAttribute('data-t', t);
      bar.querySelector('.t').textContent = this.dur ? '-' + S.time(Math.max(0, this.dur - at)) : t;
    },

    /* ---- Altyazı ve ses: sağda yan yana iki liste; yazının boyutu, yeri ve gecikmesi ayrı sayfada ---- */
    openSheet(part) {
      this.hideBar(); this.closeSheet();
      this.ui.sheet = S.el('div', { class: 'sheet' }); this.ui.sheet.view = part || 'sub'; box().appendChild(this.ui.sheet); box().classList.add('sheet-on');
      this.redrawSheet(true);
    },
    closeSheet() { if (this.ui && this.ui.sheet) { this.ui.sheet.remove(); this.ui.sheet = null; box().classList.remove('sheet-on'); } },
    redrawSheet(first) {
      const sh = this.ui && this.ui.sheet; if (!sh) return;
      const was = Array.from(sh.querySelectorAll('.f')).indexOf(document.activeElement);
      sh.textContent = '';
      const col = (t, cls, kids) => { const c = S.el('div', { class: 'col ' + cls }, [S.el('h2', { text: t }), S.el('div', { class: 'opts' }, kids)]); sh.appendChild(c); return c; };
      const opt = (label, on, run, icon) => S.btn('row' + (on ? ' on' : ''), [S.icon(icon || 'check', on || icon ? '' : 'dimmed'), S.el('span', { class: 'rt', text: label })], run, on ? { 'data-on': '1', 'aria-label': S.t('{name}, selected', { name: label }) } : {});
      const step = (icon, label, val, dec, inc) => { const r = S.btn('row', [S.icon(icon), S.el('span', { class: 'rt', text: label }), S.el('span', { class: 'val' }, [S.icon('left'), S.el('span', { text: val }), S.icon('right')])], inc); r.left = dec; r.right = inc; return r; };
      const go = part => () => { sh.view = part; this.redrawSheet(true); };
      if (sh.view === 'style') {
        const cyc = (k, n, d) => () => { S.setPref(k, Math.max(0, Math.min(n - 1, S.prefs[k] + d))); this.styleSubs(); this.redrawSheet(); };
        const free = this.sub === 'ext' || this.sub[0] === 'm', min = free ? -60000 : 0, shift = d => () => { this.delay = Math.max(min, Math.min(60000, this.delay + d)); this.redrawSheet(); };
        col(S.t('Text settings'), 'c-style', [
          step('size', S.t('Size'), S.t(['Small', 'Medium', 'Large', 'Extra large'][S.prefs.subSize]), cyc('subSize', 4, -1), cyc('subSize', 4, 1)),
          step('place', S.t('Position'), S.t(['At the bottom', 'Low', 'Higher'][S.prefs.subPos]), cyc('subPos', 3, -1), cyc('subPos', 3, 1)),
          step('delay', S.t('Delay'), S.t('{n} s', { n: S.num(this.delay / 1000, 1) }), shift(-500), shift(500)),
          free ? null : S.el('p', { text: S.t('If no text appears, turn subtitles on in the TV’s Settings > General > Accessibility.') })]);
      } else {
        const list = this.subList();
        if (this.audios.length > 1) col(S.t('Audio'), 'c-audio', this.audios.map(t => opt(t.label, t.id === this.audio, () => this.setAudio(t.id))));
        col(S.t('Subtitles'), 'c-sub', [opt(S.t('Off'), this.sub === '-1', () => this.setSub('-1'))].concat(list.map(t => opt(t.label, t.id === this.sub, () => this.setSub(t.id))),
          this.sub !== '-1' ? opt(S.t('Text settings'), false, go('style'), 'size') : null,
          list.length ? null : S.el('p', { text: S.t(this.finding ? 'Reading the subtitles…' : this.live ? 'This channel has no selectable subtitles. Any text you see is part of the picture.' : 'This video has no subtitles. You can send an .srt file from the Remote page on your phone.') })));
      }
      const all = sh.querySelectorAll('.f'); S.focus(first ? this.sheetPick(sh.view === 'audio' ? '.c-audio' : '.col:last-child') : all[Math.max(0, Math.min(was, all.length - 1))]);
      this.sheetScroll();
    },
    sheetPick(q) { const c = this.ui.sheet.querySelector(q); return c && (c.querySelector('[data-on]') || c.querySelector('.f')); },
    /* Uzun listede seçili satır hep görünür kalır. */
    sheetScroll() { const f = document.activeElement, o = f && f.closest && f.closest('.opts'); if (o) o.scrollTop = f.offsetTop - (o.clientHeight - f.offsetHeight) / 2; },
    sheetKey(k, act) {
      const sh = this.ui.sheet;
      if (k === 'back') { if (sh.view !== 'style') return this.closeSheet(); sh.view = 'sub'; return this.redrawSheet(true); }
      if (k === 'ok') { if (act.run) act.run(); return; }
      if ((k === 'left' || k === 'right') && act[k]) return act[k]();
      if (k === 'left') { const a = act.closest('.c-sub') && this.sheetPick('.c-audio'); return a ? S.focus(a) : this.closeSheet(); }
      if (k === 'right') { if (act.closest('.c-audio')) { S.focus(this.sheetPick('.c-sub')); this.sheetScroll(); } return; }
      const l = Array.from(act.closest('.opts').querySelectorAll('.f')), n = l.indexOf(act) + (k === 'up' ? -1 : 1); if (l[n]) S.focus(l[n]); this.sheetScroll();
    },

    report() {
      S.link.state(this.active && this.started ? { title: this.item.title || this.item.name, live: this.live, pic: S.desk.face(this.item), pos: Math.round(this.pos) || 0, dur: this.live ? 0 : Math.round(this.dur) || 0, paused: !!this.paused, sub: this.sub, audio: this.audio, subs: this.subList().map(t => ({ id: t.id, label: t.label })), audios: this.audios.map(t => ({ id: t.id, label: t.label })) } : null);
    },

    key(k) {
      const u = this.ui, act = document.activeElement;
      if (u.chans) return this.chansKey(k, act);
      if (u.fail) { if (k === 'back') this.close(); else if (k === 'ok') act.run && act.run(); else S.move(u.fail, k); return; }
      if (this.endKey(k, act)) return;
      if (u.sheet && ['back', 'ok', 'left', 'right', 'up', 'down'].includes(k)) return this.sheetKey(k, act);
      if (k === 'toggle') return this.toggle();
      if (k === 'play') return this.toggle(false);
      if (k === 'pause') return this.toggle(true);
      if (k === 'stop') return this.close();
      if (k === 'caption') return this.openSheet();
      if (k === 'forward') return this.seek(30000);
      if (k === 'rewind') return this.seek(-30000);
      if (k === 'chup') return this.zap(1);
      if (k === 'chdown') return this.zap(-1);
      const inBar = u.bar && u.bar.contains(act);
      if (inBar) {
        if (k === 'back') return this.hideBar();
        if (k === 'ok') { this.showBar(false); return act.run && act.run(); }
        const acts = Array.from(u.bar.querySelectorAll('.act')), i = acts.indexOf(act);
        if (k === 'left' || k === 'right') { if (i < 0) return this.seek(k === 'left' ? -10000 : 10000); S.focus(acts[i + (k === 'left' ? -1 : 1)]); return this.showBar(false); }
        if (k === 'up') { S.focus(u.bar.querySelector('.line.f')); return this.showBar(false); }
        if (k === 'down') { if (i >= 0) return this.hideBar(); S.focus(u.bar.querySelector('.main')); return this.showBar(false); }
        return this.showBar(false);
      }
      if (k === 'back') return this.close();
      if (k === 'ok') return this.failed ? this.openChans() : this.showBar(true);
      if (k === 'left' && this.item.kind === 'live') return this.openChans();
      if (k === 'left' || k === 'right') return this.live ? this.showBar(true) : this.seek(k === 'left' ? -10000 : 10000);
      if (k === 'up' || k === 'down') return this.live ? this.zap(k === 'up' ? 1 : -1) : this.showBar(true);
    }
  };

  setInterval(() => P.clock(), 150);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) P.free(); if (!P.item || !av()) return;
    if (document.hidden) { P.save(); quiet(() => av().suspend()); } else quiet(() => av().restore());
  });
})();
