'use strict';
var S = window.S = {};

S.el = function (tag, props, kids) {
  const e = document.createElement(tag);
  for (const k in props || {}) {
    if (k === 'text') e.textContent = props[k];
    else if (k === 'class') e.className = props[k];
    else if (k.slice(0, 2) === 'on') e[k] = props[k];
    else if (props[k] !== null && props[k] !== undefined) e.setAttribute(k, props[k]);
  }
  for (const c of [].concat(kids || [])) if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  return e;
};

/* Odaklanabilir düğme: kumandanın Tamam tuşu ve fare aynı işi yapar. */
S.btn = function (cls, kids, run, props) {
  const b = S.el('div', Object.assign({ class: 'f ' + cls, tabindex: '-1', role: 'button' }, props), kids);
  b.run = run;
  return b;
};

S.time = function (ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = n => (n < 10 ? '0' : '') + n;
  const h = Math.floor(s / 3600);
  return (h ? h + ':' + p(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + p(s % 60);
};

/* TMDB görselini ekranda duracağı boyda iste: TV büyük görseli çözerken takılıyor. w342 afiş, w500 büyük afiş, w780 kart, w1280 tam ekran. */
S.pic = (u, size) => String(u || '').replace(/(image\.tmdb\.org\/t\/p\/)[^/]+\//, '$1' + size + '/');

S.fold = s => String(s || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');

S.db = {
  get(key, fallback) { try { const v = localStorage.getItem('sa.' + key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
  set(key, value) { try { localStorage.setItem('sa.' + key, JSON.stringify(value)); } catch (e) { console.warn('Kayıt dolu', e); } }
};

S.prefs = Object.assign({ fx: 'auto', subLang: 'tur', audioLang: '', subSize: 1, subPos: 1, home: 'on', night: 'auto' }, S.db.get('prefs', {}));
S.setPref = (k, v) => { S.prefs[k] = v; S.db.set('prefs', S.prefs); };

/* Favoriler, son izlenenler ve kalınan yer */
S.lib = {
  rev: 0, // her izleme kaydında artar: kartlardaki ilerleme çizgileri buna göre yenilenir
  favs: S.db.get('favs', []),
  recent: S.db.get('recent', []),
  progress: S.db.get('progress', {}),
  isFav(item) { return this.favs.some(f => f.id === item.id); },
  toggleFav(item) {
    if (this.isFav(item)) this.favs = this.favs.filter(f => f.id !== item.id); else this.favs.push(item);
    S.db.set('favs', this.favs);
    return this.isFav(item);
  },
  addRecent(item) { this.recent = [item].concat(this.recent.filter(r => r.id !== item.id)).slice(0, 24); S.db.set('recent', this.recent); },
  /* Biten filmler ve diziler: öneride yeniden çıkmaz. */
  done: S.db.get('done', []),
  markDone(id) { if (this.done[0] === id) return; this.done = [id].concat(this.done.filter(x => x !== id)).slice(0, 400); S.db.set('done', this.done); },
  setProgress(item, pos, dur) {
    this.rev++;
    if (dur && item.kind === 'vod' && pos > dur * S.ending.END) this.markDone(item.id);
    if (!dur || pos < 30000 || pos > dur * 0.95) delete this.progress[item.id];
    else this.progress[item.id] = { pos, dur, at: Date.now(), item };
    const keys = Object.keys(this.progress);
    if (keys.length > 100) delete this.progress[keys.sort((a, b) => this.progress[a].at - this.progress[b].at)[0]];
    S.db.set('progress', this.progress);
  },
  /* Dizi başına nerede kalındığı: biten bölümden sonra "sıradaki" bölüme geçer. */
  shows: S.db.get('shows', {}),
  setShow(ep, next, pos, dur) {
    const s = ep.show; if (!s) return; this.rev++;
    const over = dur && pos > dur * 0.93; if (S.fresh) S.fresh[over && !next ? 'finished' : 'seen'](ep);
    if (over && !next) delete this.shows[s.id];
    else this.shows[s.id] = { show: s, ep: over ? next : ep, fresh: !!over, at: Date.now() };
    const keys = Object.keys(this.shows);
    if (keys.length > 40) delete this.shows[keys.sort((a, b) => this.shows[a].at - this.shows[b].at)[0]];
    S.db.set('shows', this.shows);
  },
  upNext() { return Object.values(this.shows).sort((a, b) => b.at - a.at); },
  watching(kind) { return Object.values(this.progress).filter(p => p.item.kind === kind).sort((a, b) => b.at - a.at); }
};

/* Bitişin kuralları (ekranları after.js'te). Süreler ms. */
S.ending = {
  COUNT: 10, END: .95, ROW: 7, AWAY: 4 * 3600e3, QUIET: 10 * 60e3,
  due(pos, dur) { return dur > 60000 && pos > 0 && dur - pos <= this.COUNT * 1000 + 500; },
  /* TV bazı dosyalarda "yayın bitti" haberini hiç vermiyor (2026-12-22'de ölçüldü): son karede durduysa bitmiştir. */
  over(pos, dur, still) { return dur > 0 && pos >= dur - 1500 && still > 1500; },
  /* Sona yakınken görüntü ilerlemiyorsa: ilkinde 10 sn, yeniden bağlandıktan sonra 6 sn beklenir. */
  stuck(pos, dur, still, nudged) { return dur > 60000 && pos > dur * .9 && still > (nudged ? 6000 : 10000); },
  /* Kumandaya dokunmadan 7 bölüm ya da 4 saat: hangisi önce gelirse. */
  tired(row, away) { return row >= this.ROW || away >= this.AWAY; },
  /* Listede aynı film boşluğu, noktası ya da yılı farklı yazılmış ikinci bir kopya olarak da durabiliyor. */
  bare(name) { return S.fold(name).replace(/\((19|20)\d\d\)/g, '').replace(/[^\p{L}\p{N}]+/gu, ''); },
  /* "Şeytan Marka Giyer 2" → "seytan marka giyer": devam filmlerinin ortak adı. */
  stem(name) { const s = S.fold(name).split(/\s*:|\s+[-–]\s+/)[0].replace(/\s*\((19|20)\d\d\)$/, '').replace(/\s+(\d{1,2}|i{1,3}|iv|vi{0,3}|ix|x)$/, '').trim(); return s.length >= 4 ? s : ''; },
  sequel(name, stem) { const n = S.fold(name); return !!stem && n.startsWith(stem) && /^(\s*$|\s+(\d{1,2}|i{1,3}|iv|vi{0,3}|ix|x)(?![a-z0-9])|\s*:|\s+[-–]\s)/.test(n.slice(stem.length)); }
};

let toastTimer;
S.toast = function (text, ms) {
  const t = document.getElementById('toast');
  t.textContent = text; t.className = 'on';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ''; }, ms || 4000);
};

const LANGS = { tur: 'Türkçe', tr: 'Türkçe', turkish: 'Türkçe', eng: 'İngilizce', en: 'İngilizce', english: 'İngilizce', ger: 'Almanca', deu: 'Almanca', de: 'Almanca', fre: 'Fransızca', fra: 'Fransızca', fr: 'Fransızca', spa: 'İspanyolca', es: 'İspanyolca', ita: 'İtalyanca', it: 'İtalyanca', rus: 'Rusça', ru: 'Rusça', ara: 'Arapça', ar: 'Arapça', por: 'Portekizce', pt: 'Portekizce', jpn: 'Japonca', ja: 'Japonca', kor: 'Korece', ko: 'Korece', dut: 'Felemenkçe', nld: 'Felemenkçe', nl: 'Felemenkçe', gre: 'Yunanca', ell: 'Yunanca', el: 'Yunanca', kur: 'Kürtçe', ku: 'Kürtçe', aze: 'Azerice', az: 'Azerice', hun: 'Macarca', hu: 'Macarca', pol: 'Lehçe', pl: 'Lehçe', rum: 'Rumence', ron: 'Rumence', ro: 'Rumence', bul: 'Bulgarca', bg: 'Bulgarca', swe: 'İsveççe', sv: 'İsveççe', nor: 'Norveççe', nob: 'Norveççe', no: 'Norveççe', dan: 'Danca', da: 'Danca', fin: 'Fince', fi: 'Fince', cze: 'Çekçe', ces: 'Çekçe', cs: 'Çekçe', ukr: 'Ukraynaca', uk: 'Ukraynaca', chi: 'Çince', zho: 'Çince', zh: 'Çince', hin: 'Hintçe', hi: 'Hintçe', heb: 'İbranice', he: 'İbranice', per: 'Farsça', fas: 'Farsça', fa: 'Farsça', may: 'Malayca', msa: 'Malayca', alb: 'Arnavutça', sqi: 'Arnavutça', slo: 'Slovakça', slk: 'Slovakça', ice: 'İzlandaca', geo: 'Gürcüce', arm: 'Ermenice', baq: 'Baskça', mac: 'Makedonca', scc: 'Sırpça', scr: 'Hırvatça' };
let NAMES; try { NAMES = new Intl.DisplayNames(['tr'], { type: 'language' }); } catch (e) { /* eski motor */ }
S.langName = code => { const c = String(code || '').toLowerCase().split('-')[0]; if (LANGS[c] || !NAMES || !/^[a-z]{2,3}$/.test(c) || /^(und|mul|zxx|mis)$/.test(c)) return LANGS[c] || ''; try { const n = NAMES.of(c); return n && n !== c ? n.charAt(0).toLocaleUpperCase('tr') + n.slice(1) : ''; } catch (e) { return ''; } };
S.sameLang = (a, b) => !!S.langName(a) && S.langName(a) === S.langName(b);
