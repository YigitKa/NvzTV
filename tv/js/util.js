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

S.fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');

S.db = {
  get(key, fallback) { try { const v = localStorage.getItem('sa.' + key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; } },
  set(key, value) { try { localStorage.setItem('sa.' + key, JSON.stringify(value)); } catch (e) { console.warn('Kayıt dolu', e); } }
};

S.prefs = Object.assign({ fx: 'auto', lang: 'auto', subSize: 1, subPos: 1, home: 'on', night: 'auto' }, S.db.get('prefs', {}));
S.setPref = (k, v) => { S.prefs[k] = v; S.db.set('prefs', Object.assign(S.db.get('prefs', {}), { [k]: v })); }; // yalnızca seçilen saklanır, gerisi varsayılanı izler

/* ---- Dil ----
   Metinler kodda İngilizce durur, lang/*.json onları çevirir (build.js hepsini lang.js'e toplar). Çevirisi olmayan metin İngilizce kalır.
   Dil TV'nin menü dilinden gelir, Ayarlar'dan değiştirilebilir. */
S.LANGS = window.NVZ_LANG || { en: { name: 'English', locale: 'en-GB', words: {}, texts: {} } };
(() => {
  const nav = (window.navigator && navigator.language) || 'en-GB', tv = nav.toLowerCase().split('-')[0], own = S.prefs.lang;
  S.tvLang = S.LANGS[tv] ? tv : 'en'; S.lang = S.LANGS[own] ? own : S.tvLang; const L = S.LANGS[S.lang];
  S.locale = tv === S.lang ? nav : L.locale; S.texts = L.texts || {};
  /* Ülke: hava durumunun yeri, yoksa TV'nin dil ayarındaki ülke. Kanal klasörleri, logolar ve yerli yapımlar buna göre. */
  const region = l => { try { return new Intl.Locale(l).maximize().region || ''; } catch (e) { return (/-([A-Z]{2})\b/.exec(l) || [])[1] || ''; } };
  Object.defineProperty(S, 'country', { get: () => (S.weather && S.weather.spot && S.weather.spot.cc) || region(nav) });
  S.tongue = cc => { try { return new Intl.Locale('und-' + cc).maximize().language; } catch (e) { return ''; } }; // ülkede konuşulan dil: AT → de
  /* Yayınların kullandığı eski üç harfli kodlar (ISO 639-2/B) */
  const OLD = { alb: 'sq', arm: 'hy', baq: 'eu', bur: 'my', chi: 'zh', cze: 'cs', dut: 'nl', fre: 'fr', geo: 'ka', ger: 'de', gre: 'el', ice: 'is', mac: 'mk', may: 'ms', per: 'fa', rum: 'ro', scc: 'sr', scr: 'hr', slo: 'sk', wel: 'cy' };
  const names = (l, type) => { try { return new Intl.DisplayNames([l], { type }); } catch (e) { return null; } }, show = names(S.lang, 'language'), plain = names('en', 'language'), lands = names(S.lang, 'region');
  let words = null; const spelled = w => { if (!words) { words = {}; const abc = 'abcdefghijklmnopqrstuvwxyz'; if (plain) for (const a of abc) for (const b of abc) try { const n = plain.of(a + b); if (n && n !== a + b) words[n.toLowerCase()] = words[n.toLowerCase()] || a + b; } catch (e) { /* böyle dil yok */ } } return words[w] || ''; };
  /* "tur", "tr-TR", "ger", "English" → tr, tr, de, en. Anlaşılmazsa boş. */
  S.langCode = code => { const c = String(code || '').trim().toLowerCase().split(/[-_]/)[0]; if (!c || /^(und|mul|zxx|mis)$/.test(c)) return ''; if (c.length > 3) return spelled(c); if (!/^[a-z]{2,3}$/.test(c)) return ''; try { return new Intl.Locale(OLD[c] || c).language; } catch (e) { return OLD[c] || c; } };
  S.langName = code => { const c = S.langCode(code); if (!c || !show) return c.toUpperCase(); try { const n = show.of(c); return n && n !== c ? S.up(n.charAt(0)) + n.slice(1) : ''; } catch (e) { return ''; } };
  S.sameLang = (a, b) => !!S.langCode(a) && S.langCode(a) === S.langCode(b);
  S.landName = cc => { try { const n = lands && lands.of(cc); return n && n !== cc ? n : ''; } catch (e) { return ''; } };
  S.speech = (() => { try { return plain.of(S.lang); } catch (e) { return 'English'; } })(); // arayüz dilinin İngilizce adı
})();
if (S.prefs.subLang === undefined) S.prefs.subLang = S.lang; // kendiliğinden açılan altyazı: ekranın dilinde
S.up = s => s.toLocaleUpperCase(S.lang); S.low = s => s.toLocaleLowerCase(S.lang);
/* t('{n} left', { n }) ; aynı İngilizce metnin iki anlamı varsa: t('Open|verb') */
S.t = (text, vars) => { const s = S.texts[text] || text.replace(/\|\w+$/, ''); return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : vars[k])) : s; };
S.n = (n, one, many, vars) => S.t(n === 1 ? one : many, Object.assign({ n: S.num(n) }, vars));
S.num = (n, digits) => n.toLocaleString(S.locale, digits ? { minimumFractionDigits: digits } : undefined);
S.hm = (t, zone) => new Date(t).toLocaleTimeString(S.locale, Object.assign({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, zone ? { timeZone: zone } : {}));
S.date = (t, o) => new Date(t).toLocaleDateString(S.locale, o);

/* Kategori ve tür adları: sağlayıcılar aynı şeyi "SPOR", "Sports", "TR | SPOR HD" diye yazar. Tanınan sözcükler de dil dosyalarındadır ("words"). */
(() => {
  const all = {}, tail = []; Object.keys(S.LANGS).forEach(l => { const w = S.LANGS[l].words || {}; Object.keys(w).forEach(k => { if (k === '_') tail.push(w[k]); else (all[k] = all[k] || []).push(w[k]); }); });
  const end = tail.length ? '(?:\\s+(?:' + tail.join('|') + '))?' : '', keys = Object.keys(all);
  S.rules = keys.map(k => [k, '^(?:' + all[k].join('|') + ')' + end + '$']); const whole = S.rules.map(([k, r]) => [k, new RegExp(r, 'u')]), part = keys.map(k => [k, new RegExp('(?:^|[^\\p{L}\\p{N}])(?:' + all[k].join('|') + ')(?![\\p{L}])', 'u')]);
  const tidy = s => S.fold(s).replace(/[–_]/g, '-').trim();
  S.topic = s => { const f = tidy(s), hit = whole.find(x => x[1].test(f)); return hit ? hit[0] : ''; }; // adın tamamı bir konuysa
  S.hint = (s, first) => { const f = tidy(s); let at = 1e9, k = ''; part.forEach(x => { const m = x[1].exec(f); if (m && m.index < at) { at = m.index; k = x[0]; } }); return first && at ? '' : k; }; // içinde geçiyorsa; first: adın başındaysa
  S.genre = g => { const k = S.topic(String(g).split('&')[0]); return k ? S.t(k) : g; };
  S.genres = l => Array.from(new Set(String(l || '').split(/[,/]\s*/).filter(Boolean).map(S.genre))).join(', ');
})();

/* Logosu bulunmayan kanala harf rozeti: "Lider Haber" → LH, "Exxen 3" → EX3 */
S.mono = function (name) {
  let w = String(name || '').replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(Boolean); if (w.length > 1) w = w.filter((x, i) => !i || !/^tv$/i.test(x)); if (w.length > 1 && /^\d+$/.test(w[0])) w = w.slice(1); const num = w.length > 1 && /^\d+$/.test(w[w.length - 1]) ? String(+w.pop()) : '', up = S.up;
  const letters = !w.length ? '' : w.length === 1 ? (w[0].length <= 4 ? w[0] : w[0].slice(0, 2)) : w[0].charAt(0) + w[1].charAt(0); let h = 0; for (const c of w[0] || 'x') h = (h * 31 + c.charCodeAt(0)) % 360; return { t: (up(letters) + (num.length < 4 ? num : '')).slice(0, 5) || 'TV', h };
};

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
