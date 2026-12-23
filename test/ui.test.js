'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
require('../build.js').make();
/* Ekranın kodunu verilen dildeki bir TV'de çalıştırır */
const FILES = ['lang', 'util', 'source', 'subs', 'icons', 'weather', 'apps', 'logos'];
function tv(language, more) {
  const kept = {}, c = vm.createContext(Object.assign({ console, TextDecoder, Uint8Array, ArrayBuffer, DataView, AbortController, URL, Intl, URLSearchParams, setTimeout, clearTimeout, navigator: { language }, localStorage: { getItem: k => (k in kept ? kept[k] : null), setItem(k, v) { kept[k] = v; } }, document: { head: { appendChild() {} }, createElement: tag => ({ tag, style: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, appendChild() {}, classList: { add() {} } }) } }, more));
  c.window = c; for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(__dirname, '../tv/js', f + '.js'), 'utf8'), c); c.S.kept = kept; c.S.ctx = c; return c.S;
}
const S = tv('tr-TR'), ctx = S.ctx, plain = x => JSON.parse(JSON.stringify(x));

test('M3U: parçalı okuma, tür ayırma, bölümleri diziye toplama', () => {
  const text = '#EXTM3U\r\n#EXTINF:-1 tvg-id="a" tvg-logo="http://l/1.png" group-title="Ulusal, HD",Kanal 1, HD\r\nhttp://s/1.ts\n#EXTINF:-1 group-title="Film",Bir Film (2020)\nhttp://s/movie/u/p/2.mkv\n#EXTINF:-1 group-title="Dizi",Bir Dizi S01 E02\nhttp://s/series/u/p/4.mp4\n#EXTINF:-1 group-title="Dizi",Bir Dizi S01E01 - Başlangıç\nhttp://s/series/u/p/3.mp4\n#EXTINF:-1,Grupsuz\n#EXTGRP:Yerel\nhttp://s/9';
  const p = new S.M3UParser(); for (const c of text.match(/[\s\S]{1,7}/g)) p.push(c); p.end();
  assert.equal(p.live.length, 2); assert.equal(p.live[0].name, 'Kanal 1, HD'); assert.equal(p.live[0].cat, 'Ulusal, HD'); assert.equal(p.live[1].cat, 'Yerel');
  assert.equal(p.vod.length, 1); assert.equal(p.series.length, 1); assert.equal(p.series[0].eps.length, 2); assert.equal(p.series[0].eps[1].name, 'Başlangıç');
});
test('altyazı: SRT, VTT, Windows-1254 Türkçe', () => {
  const srt = '1\r\n00:00:01,500 --> 00:00:03,000\r\n<i>Merhaba</i>\r\ndünya\r\n\r\n2\r\n00:01:00,000 --> 00:01:02,000\r\n{\\an8}Üstte\r\n';
  const c = S.parseSubs(srt);
  assert.equal(c.length, 2); assert.equal(S.cueAt(c, 1400), ''); assert.equal(S.cueAt(c, 1500), 'Merhaba\ndünya'); assert.equal(S.cueAt(c, 3000), ''); assert.equal(S.cueAt(c, 61000), 'Üstte');
  assert.equal(S.parseSubs('WEBVTT\n\n00:01.000 --> 00:02.000 line:80%\nSelam')[0].text, 'Selam');
  assert.equal(S.decodeSubs(Uint8Array.from([0xFE, 0x69, 0xFE, 0x20, 0xFD, 0xF0])), 'şiş ığ');
  assert.equal(S.decodeSubs(new Uint8Array(Buffer.from('şiş ığ'))), 'şiş ığ');
});
test('Türkçe arama ve bölüm adları', () => {
  assert.equal(S.fold('IŞIK Çiçek İnönü'), 'isik cicek inonu');
  assert.equal(S.cleanEpisode('Dizi - S01E03 - Dönüş', 'Dizi'), 'Dönüş'); assert.equal(S.cleanEpisode('S01E02', 'Dizi'), '');
});
test('kategori adından simge seçer', () => {
  assert.equal(S.catIcon('TR | SPOR HD'), 'ball'); assert.equal(S.catIcon('Çocuk Kanalları'), 'kid'); assert.equal(S.catIcon('Belgesel'), 'leaf'); assert.equal(S.catIcon('Karışık'), 'live'); assert.equal(S.catIcon('Karışık', 'vod'), 'vod');
});
test('ekranların kullandığı her simge var', () => {
  const src = ['views', 'iptv', 'player', 'app', 'cat', 'after', 'chans', 'fresh'].map(f => fs.readFileSync(path.join(__dirname, '../tv/js', f + '.js'), 'utf8')).join('\n'), used = new Set();
  for (const re of [/S\.icon\('(\w+)'/g, /\bact\('(\w+)', '/g, /\bicon: '(\w+)'/g, /V\.(?:head|row)\('(\w+)'/g, /\bgo\('[^']*', '(\w+)'/g, /flash\('(\w+)'/g]) for (const m of src.matchAll(re)) used.add(m[1]);
  assert.ok(used.size > 25); for (const n of used) assert.ok(S.ICONS[n], 'simge yok: ' + n);
});
/* Bir TV'nin verdiği biçimde liste: gerçek uygulamalar, sistem parçaları, başkasının simgesini gösterenler. Adlar uydurma. */
const opt = (id, name, icon) => ({ id, name, icon: icon === undefined ? '/opt/usr/apps/' + id.split('.')[0] + '/shared/res/' + id.split('.').pop() + '.png' : icon });
const RAW = [opt('Ab12Cd34Ef.FilmEvi', 'Film Evi - Movies and More'), opt('Zz98Yy76Xx.Muzik', 'Müzik Kutusu'), opt('org.tizen.browser', 'Internet', '/usr/apps/org.tizen.browser/shared/res/web.png'), opt('org.tizen.dizi-app', 'Dizi+', '/opt/usr/apps/org.tizen.dizi-app/shared/res/dizi.png'),
  opt('org.tizen.dizi-app.eklenti', 'Dizi', '/opt/usr/apps/org.tizen.dizi-app/shared/res/dizi2.png'), opt('com.samsung.tv.voice', 'voice application'), opt('com.samsung.tv.Ambient', 'AmbientFTE'), opt('org.tizen.nudge', 'NudgeService'), opt('com.samsung.tv.CSParca', 'CSParca'), opt('com.samsung.tv.bos', 'Boş', ''),
  opt('org.tizen.gomulu', 'Gömülü Parça', '/usr/apps/org.tizen.gomulu/shared/res/g.png'), opt('com.samsung.tv.a', 'Parça A', '/opt/usr/apps/com.samsung.tv.a/res/images.png'), opt('com.samsung.tv.b', 'Parça B', '/opt/usr/apps/com.samsung.tv.b/res/images.png'), opt('com.samsung.tv.c', 'Parça C', '/opt/usr/apps/com.samsung.tv.c/res/images.png'),
  opt('Kk11Ll22Mm.Odunc', 'Ödünç Simge', '/opt/usr/apps/com.samsung.tv.a/res/x.png'), opt('Qq11Ww22Ee.emanual', 'e-Manual'), opt('1001ePop.x', 'Mağaza Tanıtımı')];
test('uygulamalar: liste TV’den gelir, sistem parçaları elenir, ad kısalır, ikiz bir kez görünür', () => {
  const l = plain(S.apps.tidy(RAW)); assert.deepEqual(l.map(a => a.name), ['Dizi', 'Film Evi', 'Internet', 'Müzik Kutusu']);
  assert.equal(l.find(a => a.id === 'org.tizen.browser').kind, 'web'); assert.equal(l.filter(a => /^Dizi/.test(a.name)).length, 1);
  assert.ok(!S.apps.live.some(a => a.id === 'org.tizen.browser'), 'tarayıcı servise uygulama diye bildirilmez'); assert.ok(S.apps.all.some(a => a.name === 'Parça A') && !S.apps.all.some(a => a.name === 'Boş'), 'Ayarlar’da simgesi olan her şey durur');
});
test('uygulamalar: kullanıcının gösterdiği ve gizlediği, kuraldan önce gelir', () => {
  try { S.apps.pick = { 'com.samsung.tv.voice': true, 'Ab12Cd34Ef.FilmEvi': false }; assert.deepEqual(plain(S.apps.tidy(RAW).map(a => a.name)), ['Dizi', 'Internet', 'Müzik Kutusu', 'voice application']); assert.ok(S.apps.live.some(a => a.name === 'Film Evi'), 'gizlenen uygulama yine tanınır'); } finally { S.apps.pick = {}; }
});
test('uygulamalar: kodda uygulama adı ya da kimliği yok, yalnızca TV’nin kendi iki parçası var', () => {
  const src = ['tv/js', 'tv/service'].flatMap(d => fs.readdirSync(path.join(__dirname, '..', d)).filter(f => f.endsWith('.js') && !['nevzat.js', 'phone-page.js'].includes(f)).map(f => [f, fs.readFileSync(path.join(__dirname, '..', d, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '')]));
  for (const [f, s] of src) { assert.doesNotMatch(s, /\b(netflix|disney|exxen|tabii|mubi|xbox|spotify|bein|primevideo)/i, f); assert.doesNotMatch(s, /['"](32\d{11}|11\d{9,10})['"]/, f); assert.doesNotMatch(s, /\b(Ankara|Türkiye'de|Istanbul)\b/, f); }
});
test('yeni bölümler: yüklü uygulamaya göre ayırır, yapımı bir kez gösterir, haberi ve sporu geriye atar', () => {
  const L = S.latest, was = L.days, ep = (id, ch, type, d, more) => Object.assign({ season: 1, number: id, image: null, _embedded: { show: { id, name: 'Yapım ' + id, type, language: 'English', weight: 50, genres: ['Drama', 'Uydurma'], image: { original: 'p' + id }, webChannel: { name: ch } } } }, more);
  L.want = new Set(['filmevi', 'dizi']); const d = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  try {
    L.days = { [d(1)]: [ep(1, 'Film Evi', 'News'), ep(2, 'Film Evi', 'Scripted'), ep(3, 'Dizi+', 'Scripted'), ep(4, 'Yüklü Değil', 'Scripted')].map(e => L.slim(e, d(1))).filter(Boolean), [d(2)]: [L.slim(ep(2, 'Film Evi', 'Scripted'), d(2))] }; L.build();
    assert.deepEqual(plain(L.of({ name: 'Film Evi' }).map(e => e.id)), [2, 1]); assert.deepEqual(plain(L.of({ name: 'Dizi+' }).map(e => e.id)), [3]); assert.equal(L.of({ name: 'Yüklü Değil' }).length, 0); assert.deepEqual(plain(L.of({ name: 'Dizi' })[0].g), ['Drama']);
  } finally { L.days = was; L.build(); }
});
test('HDMI: adı TV’den ya da kullanıcıdan gelir, kaldırılan geri getirilebilir', async () => {
  const P = S.plugs; ctx.NVZ_HDMI = { on: [{ type: 'HDMI', number: 2, editName: 'Konsol' }, { type: 'HDMI', number: 4, editName: 'HDMI4' }], all: [] };
  try {
    await P.look(); assert.deepEqual(plain(P.tiles().map(t => [t.id, t.name, !!t.own])), [['hdmi2', 'Konsol', true], ['hdmi4', 'HDMI 4', false]]);
    P.set(4, { name: 'Oyun Kutusu' }); assert.equal(P.name(4), 'Oyun Kutusu'); assert.ok(S.apps.list.some(a => a.id === 'hdmi4' && a.kind === 'hdmi')); P.set(2, { off: true }); assert.ok(!P.tiles().some(t => t.id === 'hdmi2')); await P.look(); assert.ok(!P.tiles().some(t => t.id === 'hdmi2'), 'takılı görünmesi geri getirmez');
    P.set(2, { off: false }); assert.equal(P.tiles().length, 2);
  } finally { P.all = {}; delete ctx.NVZ_HDMI; S.apps.list = []; }
});
test('altyazı: TV’nin gönderdiği boş baytlar ekrana çıkmaz', () => {
  assert.equal(S.cleanSub('The colossus of Rhodes\r<br>and it is here\r\u0000'), 'The colossus of Rhodes\nand it is here');
});
test('MKV: altyazı ve ses dillerini dosyanın başından okur', () => {
  const el = (id, ...body) => { const d = Buffer.concat(body.map(x => (Buffer.isBuffer(x) ? x : typeof x === 'number' ? Buffer.from([x]) : Buffer.from(x)))), n = Buffer.alloc(8); n.writeUInt32BE(d.length, 4); n[0] = 1; return Buffer.concat([Buffer.from(id, 'hex'), n, d]); };
  const track = (type, codec, ...more) => el('AE', el('D7', 1), el('83', type), el('86', codec), ...more);
  const tracks = el('1654AE6B', track(1, 'V_MPEG4'), track(2, 'A_AAC', el('22B59C', 'tur')), track(17, 'S_TEXT/UTF8'), track(17, 'S_TEXT/UTF8', el('22B59C', 'tur'), el('536E', 'Forced')), track(17, 'S_TEXT/UTF8', el('22B59C', 'ger'), el('22B59D', 'de-AT')));
  const file = new Uint8Array(Buffer.concat([el('1A45DFA3', 'x'), Buffer.from('18538067FF', 'hex'), el('EC', Buffer.alloc(300)), tracks, el('1F43B675', 'veri')]));
  assert.equal(S.mkvTracks(file.subarray(0, 340)), null);
  const t = S.mkvTracks(file); assert.deepEqual(t.subs.map(x => [x.lang, x.forced]), [['eng', false], ['tur', true], ['de-AT', false]]); assert.deepEqual(t.audios.map(x => x.lang), ['tur']);
  assert.equal(S.mkvTracks(new Uint8Array(Buffer.from('mp4 dosyası'))).subs.length, 0);
});
test('uygulama sırası: son kullanılan başta, kullanılmayanlar yerinde kalır', () => {
  const l = [{ id: 'a' }, { id: 'b' }, { id: 'c' }], ids = () => plain(S.apps.order(l).map(a => a.id)); assert.deepEqual(ids(), ['a', 'b', 'c']);
  S.apps.used({ id: 'c' }, 100); S.apps.used({ id: 'b' }, 200); assert.deepEqual(ids(), ['b', 'c', 'a']); S.apps.used({ id: 'b' }, 150); assert.equal(S.apps.use.b, 200, 'eski haber yenisini ezmez'); S.apps.use = {};
});
test('açılış: Nevzat yana bakarak başlar, önden bakar, sonunda ekran boş kalır', () => {
  for (const f of ['cat', 'splash']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../tv/js/' + f + '.js'), 'utf8'), ctx); const p = S.splash.pose, end = p(S.splash.END);
  assert.equal(S.splash.on, false); assert.ok(p(0).away * 120 > 30 && p(0).away * 120 <= 45, 'yüzü görünür başlar'); assert.equal(p(0).slit, 1); assert.equal(p(1650).away, 0); assert.equal(p(1650).slit, 0); assert.ok(p(1945).lid > .9); assert.equal(end.gone, 1); assert.ok(end.y > 600 && end.body > 500);
  for (let t = 0; t < S.splash.END; t += 10) { const a = p(t), b = p(t + 10); for (const k in a) assert.ok(Number.isFinite(a[k]), k); assert.ok(Math.abs(a.away - b.away) < .08, 'sıçrama ' + t); }
  return S.splash.run();
});
test('açılış modeli: köşe ve renk sayıları tutuyor', () => {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../tv/js/nevzat.js'), 'utf8'), ctx); const d = S.nevzat, n = d.parts.reduce((a, b) => a + b, 0);
  assert.equal(d.parts.length, 11); assert.equal(Buffer.from(d.pos, 'base64').length, n * 12); assert.equal(Buffer.from(d.col, 'base64').length, n * 3 * d.poses);
});
test('TV’nin listede vermediği uygulama öne gelince TV’ye sorulur ve eklenir, sistem parçası eklenmez', () => {
  const A = S.apps, load = A.load; let n = 0; A.load = () => { n++; }; A.tidy(RAW); ctx.tizen = { application: { getAppInfo: id => { if (id === 'Nn00Nn00Nn.Bilinmeyen') throw new Error('yok'); return { name: 'Gizli Oyun', iconPath: '' }; } } };
  try {
    for (const id of ['com.samsung.tv.csfs', 'org.tizen.tv-viewer', 'Ab12Cd34Ef.FilmEvi', 'Nn00Nn00Nn.Bilinmeyen']) assert.equal(A.met(id), false, id); assert.equal(A.extra.length, 0);
    assert.equal(A.met('Oo55Oo55Oo.Oyun'), true); assert.equal(A.met('Oo55Oo55Oo.Oyun'), false); assert.equal(n, 1); assert.ok(A.tidy(RAW.concat(A.extra)).some(a => a.name === 'Gizli Oyun'));
  } finally { A.extra = []; A.load = load; delete ctx.tizen; }
});
test('ekran koruyucudaki hareketler modelin ışığı hesaplanmış açılarında kalır', () => {
  const D = S.nevzat; assert.equal(D.poses, D.front + 1 + 4); for (const steps of Object.values(S.cat.ACTS)) for (const [ms, a] of steps) {
    assert.ok(ms >= 500 && ms < 6000); const yaw = a.yaw || 0; assert.ok(yaw <= D.turn[0] && yaw >= -4 * D.left, 'açı ' + yaw); assert.ok(!(a.shut && Math.abs(yaw) >= 40), 'kapak yandan çizilmez'); assert.ok(Math.abs(yaw) <= 45, 'arkasını dönmez, yüzü görünür');
  }
});
test('saatin yanındaki Nevzat seçili kutunun yönüne bakar', () => {
  const a = S.cat.aim; assert.ok(a(-1300, 600).yaw < -24 && a(-1300, 600).pitch < -10 && a(-1300, 600).ex < 0); assert.ok(a(260, 500).yaw > 8); assert.ok(Math.abs(a(0, 900).yaw) < .01);
  assert.ok(a(-1200, 0).yaw < a(-500, 0).yaw); for (const [x, y] of [[-9e3, 9e3], [9e3, -9e3]]) { const v = a(x, y); assert.ok(v.yaw >= -27 && v.yaw <= 27 && v.pitch >= -20 && v.pitch <= 10); }
});
test('MP4: gömülü altyazıları dil adıyla bulur, satırları zamanında getirir', async () => {
  const file = fs.readFileSync(path.join(__dirname, 'ornek/altyazi.mp4')); let asked = 0;
  ctx.fetch = async (u, o) => { const [, a, b] = /bytes=(\d+)-(\d+)/.exec(o.headers.Range), part = file.subarray(+a, Math.min(file.length, +b + 1)); asked++; return { ok: true, status: 206, url: u, headers: { get: k => (/range/i.test(k) ? 'bytes ' + a + '-' + b + '/' + file.length : null) }, arrayBuffer: async () => Uint8Array.from(part).buffer }; };
  const m = new S.Mp4Subs('http://x/film.mp4'); await m.open();
  assert.deepEqual(Array.from(m.tracks, t => t.lang), ['tur', 'eng']); m.pick(0); await m.need(0);
  assert.equal(S.cueAt(m.cues, 1500), 'Merhaba dünya'); assert.match(S.cueAt(m.cues, 6000), /İkinci satır,\neğik/); assert.equal(S.cueAt(m.cues, 4000), '');
  await m.need(99000); assert.equal(S.cueAt(m.cues, 101000), 'Son söz'); m.pick(1); await m.need(0); assert.equal(S.cueAt(m.cues, 1500), 'Hello world'); assert.ok(asked < 20);
});
test('atlama: anahtar kareler dizinden okunur, kare boyları (megabaytlar) indirilmez', async () => {
  const file = fs.readFileSync(path.join(__dirname, '../dev/media/test.mp4')), was = ctx.fetch; let asked = 0, got = 0;
  ctx.fetch = async (u, o) => { const [, a, b] = /bytes=(\d+)-(\d+)/.exec(o.headers.Range), part = file.subarray(+a, Math.min(file.length, +b + 1)); asked++; got += part.length; return { ok: true, status: 206, url: u, headers: { get: k => (/range/i.test(k) ? 'bytes ' + a + '-' + b + '/' + file.length : null) }, arrayBuffer: async () => Uint8Array.from(part).buffer }; };
  try { const m = new S.Mp4Subs('http://x/film.mp4'); await m.open(); assert.deepEqual(Array.from(m.keys.slice(0, 4)), [0, 3000, 6000, 9000]); assert.equal(m.keys.length, 60); assert.ok(asked < 5 && got < 2e5, asked + ' istek, ' + got + ' bayt'); } finally { ctx.fetch = was; }
});
test('atlama: +10 hep ileri, −10 hep geri götürür (TV hedeften sonraki anahtar kareye konduğu halde)', () => {
  const gop = 10427, keys = Array.from({ length: 60 }, (_, i) => i * gop), tv = ms => keys.find(k => k >= ms); // TV'nin ölçülen davranışı
  assert.equal(tv(27400 - 10000), 20854, 'eskiden: 27,4. saniyede −10, yalnızca 6,5 sn geri'); assert.equal(tv(23300 - 10000), 20854, 'eskiden: 23,3. saniyede −10, yalnızca 2,4 sn geri');
  for (let from = 12000; from < 500000; from += 700) for (const d of [10000, -10000, 30000, -30000]) {
    if (from + d < 0) continue; const to = S.keyNear(keys, from, from + d), land = tv(to - 150); assert.equal(land, to, 'istenen yere konar');
    assert.ok((land - from) * Math.sign(d) >= 3000, from + ' ' + d + ' → ' + land); assert.ok(Math.abs(land - from - d) <= gop * .8, from + ' ' + d + ' → ' + land);
  }
  assert.equal(S.keyNear(null, 50000, 60000), 60000, 'dizin okunamadıysa eskisi gibi'); assert.equal(S.keyNear(keys, 2000, 0), 0, 'baştan başlat');
});
test('dil adları: ekrandaki dille yazılır, bilinmeyen boş kalır', () => {
  assert.equal(S.langName('tur'), 'Türkçe'); assert.equal(S.langName('eng'), 'İngilizce'); assert.equal(S.langName('may'), 'Malayca'); assert.equal(S.langName('tha'), 'Tayca'); assert.equal(S.langName('und'), ''); assert.equal(S.langName(''), ''); assert.equal(tv('en-GB').langName('ger'), 'German'); assert.equal(S.langName('English'), 'İngilizce'); assert.ok(S.sameLang('tur', 'tr-TR') && !S.sameLang('', ''));
});
test('kategori adları: tanınan konu ve ülke ekrandaki dille yazılır, gerisi olduğu gibi kalır', () => {
  const en = tv('en-GB'), n = (r, k, s) => (s || S).catName(r, k).name;
  for (const [raw, kind, t, e] of [['TR.SPOR', 'live', 'Spor', 'Türkiye, sports'], ['DE.GERMANY', 'live', 'Almanya', 'Germany'], ['DE | SPORTS', 'live', 'Almanya, spor', 'Germany, sports'], ['EN.ENGLAND', 'live', 'Birleşik Krallık', 'United Kingdom'], ['AKSiYON-ACTION', 'vod', 'Aksiyon', 'Action'], ['YENI YUKLENENLER', 'vod', 'Yeni eklenenler', 'Recently added'], ['HORROR MOVIES', 'vod', 'Korku', 'Horror'], ['BiLiM KURGU-SCIFI', 'vod', 'Bilim kurgu', 'Science fiction'], ['Some Platform', 'vod', 'Some Platform', 'Some Platform']])
    { assert.equal(n(raw, kind), t, raw); assert.equal(n(raw, kind, en), e, raw); }
  assert.equal(en.country, 'GB'); assert.equal(S.country, 'TR'); assert.equal(n('UK.NEWS', 'live', en), 'News', 'kendi ülkesinin adı yazılmaz');
  assert.equal(S.topic('Yerli Diziler'), 'Domestic'); assert.equal(S.hint('4K belgesel kuşağı'), 'Documentary'); assert.equal(S.hint('Warner'), ''); assert.equal(S.topic('Karate'), ''); assert.equal(S.genres('Dram, Science Fiction, Drama'), 'Dram, Bilim kurgu');
});
test('M3U adresinden Xtream hesabı çıkarılır; başka adreslerden çıkarılmaz', () => {
  const x = S.xtreamOf('http://sunucu.ornek:8080/playlist/ali/123/m3u_plus'); assert.equal(x.server, 'http://sunucu.ornek:8080'); assert.equal(x.user, 'ali'); assert.equal(x.pass, '123');
  const y = S.xtreamOf('http://s.ornek/get.php?username=a&password=b%261&type=m3u_plus'); assert.equal(y.user, 'a'); assert.equal(y.pass, 'b&1'); assert.ok(!S.xtreamOf('http://s.ornek/liste.m3u'));
});
test('liste motoru: adları temizler, ara başlıkları atar, sıralar, arar, yetişkini yenilere karıştırmaz', () => {
  const f = S.engine(), json = o => Uint8Array.from(Buffer.from(JSON.stringify(o))).buffer;
  f(S.WORDS); f({ op: 'load', kind: 'live', cats: [{ id: '1', name: 'TR.ULUSAL' }], buf: json([{ stream_id: 1, name: '[(TR ULUSAL)VIP PACK]', category_id: '1' }, { stream_id: 2, name: 'TR.TRT 1 4K vɪᴘ', category_id: '1', epg_channel_id: 'x' }]) });
  const l = f({ op: 'page', kind: 'live', cat: '1', from: 0, n: 0 }); assert.equal(l.items.length, 1); assert.equal(l.items[0].name, 'TRT 1'); assert.equal(l.items[0].q, '4K');
  f({ op: 'load', kind: 'vod', cats: [{ id: '1', name: 'DRAM' }, { id: '2', name: 'XXX ADULT' }], buf: json([{ stream_id: 1, name: 'Işık (2020)', category_id: '1', rating: 6, added: '10' }, { stream_id: 2, name: 'Zor Yol (2024)', category_id: '1', rating: 8, added: '5' }, { stream_id: 3, name: 'Işık gizli', category_id: '2', added: '99' }]) });
  assert.deepEqual(Array.from(f({ op: 'newest', kind: 'vod', n: 9 }), i => i.name), ['Işık', 'Zor Yol']); assert.deepEqual(Array.from(f({ op: 'find', kind: 'vod', q: 'isik', n: 9 }), i => i.name), ['Işık']);
  assert.equal(f({ op: 'page', kind: 'vod', cat: '1', from: 0, n: 1, sort: 'best' }).items[0].name, 'Zor Yol'); assert.equal(f({ op: 'page', kind: 'vod', cat: '1', from: 0, n: 1, sort: 'best' }).total, 2);
});
test('liste motoru: her kategori için yinelenen film bir kez sayılır, iki kategoride de durur', () => {
  const f = S.engine(), row = c => ({ stream_id: 7, name: 'Tek Film (2025)', category_id: c, category_ids: [1, 2], added: '9' }), buf = Uint8Array.from(Buffer.from(JSON.stringify([row('1'), row('2'), { stream_id: 8, name: 'Tek Film (2025)', category_id: '1', added: '3' }]))).buffer;
  const r = f({ op: 'load', kind: 'vod', cats: [{ id: '1', name: 'A' }, { id: '2', name: 'B' }], buf }); assert.equal(r.say['1'], 1); assert.equal(r.say['2'], 1);
  assert.equal(f({ op: 'page', kind: 'vod', cat: '1', from: 0, n: 9 }).total, 1); assert.equal(f({ op: 'newest', kind: 'vod', n: 9 }).length, 1); assert.equal(f({ op: 'find', kind: 'vod', q: 'tek', n: 9 }).length, 1);
  assert.deepEqual(Array.from(f({ op: 'get', kind: 'vod', want: [{ sid: '8' }, { name: 'TEK FİLM (2025)' }, { name: 'Tek Film (1999)' }] }), i => i && i.sid), [8, 7, null]);
});
test('kanal logosu: dizin internetten gelir, önce kanalın ülkesi aranır, yoksa harf rozeti kalır', () => {
  const f = (dir, ...names) => names.map(n => ({ path: 'countries/' + dir + '/' + n + '.png' })), L = S.logos, was = L.index; assert.equal(S.tvLogo('TRT 1', 'TR'), '', 'dizin gelmeden logo istenmez');
  try {
    L.use(L.pack([...f('turkey', 'trt-1-tr', 'atv-tr', 'show-tr', 'tv8-tr', 'news-one-tr'), ...f('turkey/hd', 'trt-1-hd-tr'), ...f('germany', 'rtl-de', 'zdf-de', 'eurosport-1-de'), ...f('united-kingdom', 'itv-1-uk', 'eurosport-1-uk'), ...f('austria', 'orf-1-at', 'eurosport-1-at'), ...f('world-sports', 'bein-sports-1-int', 'bein-sports-2-int')]));
    const l = (n, land) => S.tvLogo(n, land || 'TR').split('/countries/')[1] || ''; assert.equal(l('TRT 1'), 'turkey/trt-1-tr.png'); assert.equal(l('SHOW TV'), 'turkey/show-tr.png'); assert.equal(l('TV 8'), 'turkey/tv8-tr.png'); assert.equal(l('beIN SPORTS 1 Yedek'), 'world-sports/bein-sports-1-int.png');
    assert.equal(l('ITV 1', 'GB'), 'united-kingdom/itv-1-uk.png'); assert.equal(l('ZDF', 'AT'), 'germany/zdf-de.png', 'aynı dili konuşan komşu'); assert.equal(l('RTL', 'TR'), '', 'başka ülkenin kanalı verilmez'); assert.match(l('Eurosport 1', 'TR'), /united-kingdom/, 'üç ülkede olan kanal uluslararasıdır'); assert.equal(l('Böyle Kanal Yok'), '');
  } finally { L.index = was; }
  assert.equal(S.mono('Lider Haber').t, 'LH'); assert.equal(S.mono('Exxen 3').t, 'EX3'); assert.equal(S.mono('90 BELGESEL 01').t, 'BE1'); assert.equal(S.mono('Sözcü TV').t, 'SÖ'); assert.equal(S.mono('').t, 'TV');
});
test('klasörün içindeki türler: kalabalıktan seyreğe, türü olmayan ayrı sırada, hiçbir yapım kaybolmaz', () => {
  const f = S.engine(); f(S.WORDS); const G = ['Dram, Suç', 'Dram', 'Drama', 'Komedi', '', 'Bilim Kurgu', 'Bilim-Kurgu', 'Dram, Komedi', 'Komedi', 'Bilim-Kurgu', 'Müzik'], buf = Uint8Array.from(Buffer.from(JSON.stringify(G.map((genre, i) => ({ series_id: i + 1, name: 'Dizi ' + i, category_id: '1', genre, last_modified: String(i) }))))).buffer;
  f({ op: 'load', kind: 'series', cats: [{ id: '1', name: 'NETFLIX' }], buf }); const k = f({ op: 'kinds', kind: 'series', cat: '1' });
  assert.deepEqual(Array.from(k, x => x.genre + x.n), ['Drama4', 'Comedy3', 'Science fiction3', '?2']); const seen = new Set();
  for (const { genre, n } of k) { const p = f({ op: 'page', kind: 'series', cat: '1', from: 0, n: 40, genre }); assert.equal(p.total, n); p.items.forEach(i => seen.add(i.id)); } assert.equal(seen.size, G.length);
  assert.equal(f({ op: 'page', kind: 'series', cat: '1', from: 0, n: 2, genre: 'Drama' }).items.length, 2); assert.equal(S.genreName('?', 'series'), 'Diğer diziler'); assert.equal(S.genreName('Drama'), 'Dram'); assert.equal(S.genreName('Karate'), 'Karate');
});
test('arama iki dilde: yapımın öbür dildeki adı Vikipedi’den gelir, internet yoksa arama yine çalışır', async () => {
  const was = ctx.fetch, urls = []; ctx.fetch = async u => { urls.push(u); return { ok: true, json: async () => ({ query: { pages: u.includes('//en.') ? [{ title: 'The Avengers (2012 film)', index: 1, langlinks: [{ lang: 'tr', title: 'Yenilmezler (film, 2012)' }] }] : [] } }) }; };
  try {
    const also = await S.alias('Avengers'); assert.ok(also.some(x => S.fold(x) === 'yenilmezler'), JSON.stringify(also)); assert.ok(urls.length && urls.every(u => /^https:\/\/(en|tr)\.wikipedia\.org\//.test(u)));
    const f = S.engine(), buf = Uint8Array.from(Buffer.from(JSON.stringify(['Avengers: Endgame (2019)', 'Yenilmezler (2012)', 'Başka (2020)'].map((name, i) => ({ stream_id: i + 1, name, category_id: '1' }))))).buffer; f({ op: 'load', kind: 'vod', cats: [{ id: '1', name: 'A' }], buf });
    assert.deepEqual(Array.from(f({ op: 'find', kind: 'vod', q: 'avengers', also, n: 9 }), i => i.name).sort(), ['Avengers: Endgame', 'Yenilmezler']);
    ctx.fetch = async () => { throw new Error('internet yok'); }; assert.deepEqual(plain(await S.alias('Baba')), []);
  } finally { ctx.fetch = was; }
});
/* Arama testlerinde ortak küçük liste: [ad, puan, kaç klasörde] */
const shelfOf = (rows, kind) => { const f = S.engine(); f(S.WORDS); f({ op: 'load', kind: kind || 'vod', cats: ['1', '2', '3', '4', '5'].map(id => ({ id, name: 'K' + id })), buf: Uint8Array.from(Buffer.from(JSON.stringify(rows.map(([name, rating, n], i) => ({ stream_id: i + 1, name, rating, category_id: '1', category_ids: ['1', '2', '3', '4', '5'].slice(0, n || 1), added: 1000 - i }))))).buffer }); return f; };
const SHOWN = [['Heaven (2002)', 6.8], ['Avengement (2019)', 6.4], ['Avengers: Endgame (2019)', 8.2, 5], ['Yenilmezler (2012)', 8, 5], ['The Spiderwick Chronicles (2008)', 6.5, 2], ['Örümcek Adam 2 (2004)', 7.3, 4], ['Örümcek-Adam: Eve Dönüş Yok (2021)', 7.9, 5], ['Aşk (2012)', 7.8, 2], ['Aşk Sana Benzer (2015)', 5.4], ['X-Men: Apocalypse (2016)', 6.5, 3]];
test('arama: yarım kelime yeter; öbür dildeki adı tutan film, adı tutanla aynı sırada durur', () => {
  const f = shelfOf(SHOWN), ask = (text, also, more) => Array.from(f(Object.assign({ op: 'sift', kind: 'vod', text, also, n: 20 }, more)).items, i => i.name);
  assert.deepEqual(ask('aven', ['Yenilmezler', 'The Avengers']), ['Yenilmezler', 'Avengers: Endgame', 'Avengement'], 'Heaven gelmez, Yenilmezler sona atılmaz');
  assert.deepEqual(ask('spid', ['Örümcek-Adam: Eve Dönüş Yok', 'Spider-Man: No Way Home', 'Örümcek Adam 2', 'Spider-Man 2']), ['Örümcek-Adam: Eve Dönüş Yok', 'Örümcek Adam 2', 'The Spiderwick Chronicles']);
  assert.deepEqual(ask('love', ['Aşk', 'Love']), ['Aşk'], 'tek kelimelik ad, o kelimeyle başlayan her filmi getirmez');
  assert.deepEqual(ask('xmen'), ['X-Men: Apocalypse'], 'tire ve boşluk fark etmez'); assert.deepEqual(ask('adam eve'), ['Örümcek-Adam: Eve Dönüş Yok']);
  assert.deepEqual(ask('avengrs'), [], 'harf hatası kendiliğinden hoş görülmez'); assert.deepEqual(ask('avengrs', [], { loose: true }), ['Avengers: Endgame']); assert.deepEqual(ask('eaven', [], { loose: true }), ['Heaven'], 'en son kelimenin ortasına bakılır');
});
test('arama: süzülen sonuç seçilen düzende sıralanır', () => {
  const f = shelfOf(SHOWN), ask = (sort, text) => Array.from(f({ op: 'sift', kind: 'vod', text, sort, min: 7, n: 20 }).items, i => i.name);
  assert.deepEqual(ask('best').slice(0, 2), ['Avengers: Endgame', 'Yenilmezler']); assert.deepEqual(ask('year').slice(0, 2), ['Örümcek-Adam: Eve Dönüş Yok', 'Avengers: Endgame']);
  assert.equal(ask('name')[0], 'Aşk'); assert.deepEqual(ask('year', 'örümcek'), ['Örümcek-Adam: Eve Dönüş Yok', 'Örümcek Adam 2'], 'yazı varken de seçilen düzen geçerli');
});
test('öbür dildeki ad: Vikipedi’ye yazının başı sorulur, öğrenilen ad bir daha sorulmaz, çok sorulunca susulur', async () => {
  const was = ctx.fetch, urls = []; let code = 200; const page = (title, tr, index) => ({ title, index, langlinks: [{ lang: 'tr', title: tr }] });
  ctx.fetch = async u => { urls.push(u); return { ok: code === 200, status: code, json: async () => ({ query: { pages: [page('Zorro (film)', 'Maskeli Zorro', 1), page('Zorro Returns', 'Zorro Dönüyor', 2), page('Zorro Rides', 'Zorro At Üstünde', 3)] } }) }; };
  try {
    assert.ok((await S.alias('zor')).includes('Maskeli Zorro')); assert.ok(urls.length === 1 && urls[0].includes('generator=prefixsearch') && urls[0].includes('gpssearch=zor')); assert.ok(S.aliasNow('zorr').includes('Maskeli Zorro'), 'internet beklenmeden');
    await S.alias('zor'); await S.alias('zorr'); assert.equal(urls.length, 1, 'aynı adlar yeniden sorulmaz'); assert.deepEqual(plain(await S.alias('zo')), [], 'iki harf çok kısa');
    code = 429; await S.alias('kuzgun'); const n = urls.length; await S.alias('kuzguncuk'); assert.equal(urls.length, n, 'reddedilince bir süre sorulmaz');
  } finally { ctx.fetch = was; }
});
test('arama: aynı ad+kategori canlı kanal tek görünür, farklı kategorideki kalır', () => {
  const f = S.engine(); f(S.WORDS);
  const live = [{ stream_id: 1, name: 'Haber TV', category_id: '1' }, { stream_id: 2, name: 'Haber TV', category_id: '1' }, { stream_id: 3, name: 'Haber TV', category_id: '2' }, { stream_id: 4, name: 'Spor TV', category_id: '2' }];
  f({ op: 'load', kind: 'live', cats: [{ id: '1', name: 'Ulusal' }, { id: '2', name: 'Spor' }], buf: Uint8Array.from(Buffer.from(JSON.stringify(live))).buffer });
  const got = f({ op: 'find', kind: 'live', q: 'haber', n: 9 });
  assert.equal(got.length, 2, 'aynı kategori kopyası birleşir, farklı kategori kalır');
  assert.deepEqual(got.map(i => i.cats[0]).sort(), ['1', '2']);
  const vod = ['Dünya (2019)', 'Dünya (1998)', 'Dünya (1998)'].map((name, i) => ({ stream_id: i + 1, name, category_id: '1' }));
  f({ op: 'load', kind: 'vod', cats: [{ id: '1', name: 'A' }], buf: Uint8Array.from(Buffer.from(JSON.stringify(vod))).buffer });
  assert.deepEqual(f({ op: 'find', kind: 'vod', q: 'dünya', n: 9 }).map(i => i.year).sort(), ['1998', '2019'], 'film: aynı yıl birleşir, farklı yıl kalır');
});
test('arama: film adından kalite ayrılır, farklı kaliteler ayrı kalır, aynısı birleşir', () => {
  const f = S.engine(); f(S.WORDS);
  const vod = ['Dune 4K (2021)', 'Dune FHD (2021)', 'Dune (2021)', 'Dune 4K (2021)'].map((name, i) => ({ stream_id: i + 1, name, category_id: String(i < 3 ? 1 : 2) }));
  f({ op: 'load', kind: 'vod', cats: [{ id: '1', name: 'A' }, { id: '2', name: 'B' }], buf: Uint8Array.from(Buffer.from(JSON.stringify(vod))).buffer });
  const got = f({ op: 'find', kind: 'vod', q: 'dune', n: 9 });
  assert.deepEqual(got.map(i => i.q || '').sort(), ['', '4K', 'Full HD'], 'üç kalite kalır; 4K kopyası birleşir');
  assert.ok(got.every(i => i.name === 'Dune'), 'ad kaliteden arınır: ' + got.map(i => i.name));
});
test('süzgeç: kategori + en az puan + kalite + metin birlikte daraltır; kaliteler listeden gelir', () => {
  const f = S.engine(); f(S.WORDS);
  const vod = [{ stream_id: 1, name: 'Aksiyon Bir 4K (2021)', category_id: '1', rating: 9 },
    { stream_id: 2, name: 'Aksiyon İki HD (2020)', category_id: '1', rating: 6 },
    { stream_id: 3, name: 'Komik Film 4K (2019)', category_id: '2', rating: 8 },
    { stream_id: 4, name: 'Aksiyon Üç 4K (2018)', category_id: '1', rating: 7 }];
  f({ op: 'load', kind: 'vod', cats: [{ id: '1', name: 'Aksiyon' }, { id: '2', name: 'Komedi' }], buf: Uint8Array.from(Buffer.from(JSON.stringify(vod))).buffer });
  assert.deepEqual(f({ op: 'quals', kind: 'vod' }).sort(), ['4K', 'HD'], 'kaliteler yalnızca listede bulunanlar');
  const r = f({ op: 'sift', kind: 'vod', cats: ['1'], min: 7, q: '4K', n: 50 });
  assert.deepEqual(r.items.map(i => i.name).sort(), ['Aksiyon Bir', 'Aksiyon Üç'], 'Aksiyon + 7+ + 4K');
  assert.equal(r.total, 2);
  assert.deepEqual(f({ op: 'sift', kind: 'vod', cats: ['1'], min: 7, q: '4K', text: 'bir', n: 50 }).items.map(i => i.name), ['Aksiyon Bir'], 'metin daha da daraltır');
  assert.equal(f({ op: 'sift', kind: 'vod', n: 50 }).total, 4, 'süzgeçsiz hepsi');
});
test('süzgeç: seçilen kategori o türde yoksa hiçbir şey gelmez', () => {
  const f = S.engine(); f(S.WORDS);
  f({ op: 'load', kind: 'series', cats: [{ id: '7', name: 'Belgesel' }], buf: Uint8Array.from(Buffer.from(JSON.stringify([{ series_id: 1, name: 'Dizi', category_id: '7' }]))).buffer });
  assert.equal(f({ op: 'sift', kind: 'series', cats: [], n: 9 }).total, 0, 'boş kategori listesi "hepsi" demek değildir'); assert.equal(f({ op: 'sift', kind: 'series', cats: null, n: 9 }).total, 1);
});
test('süzgeç: yapımın öbür dildeki adı da aranır, kanallarda aranmaz', async () => {
  const x = S.makeSource({ type: 'xtream', server: 'http://s', user: 'a', pass: 'b' }), f = S.engine(); f(S.WORDS); x.ready = async () => {}; x.ask = async m => f(m); x.fit = i => i;
  for (const kind of ['vod', 'live']) f({ op: 'load', kind, cats: [{ id: '1', name: 'A' }], buf: Uint8Array.from(Buffer.from(JSON.stringify([{ stream_id: 1, name: 'Gizli Ada', category_id: '1' }]))).buffer });
  assert.equal((await x.sift('vod', { text: 'hidden island', also: ['Gizli Ada'], n: 9 })).total, 1); assert.equal((await x.sift('live', { text: 'hidden island', also: ['Gizli Ada'], n: 9 })).total, 0);
});
test('film adı: kalite parantezli ve tireli de tanınır, adın parçası olan sözcüğe dokunulmaz', () => {
  const f = S.engine(); f(S.WORDS); const want = { 'Uzun Yol (4K) (2021)': ['Uzun Yol', '2021', '4K'], 'Uzun Yol [4K]': ['Uzun Yol', undefined, '4K'], '4K | Uzun Yol (2021)': ['Uzun Yol', '2021', '4K'], 'Uzun Yol - 1080p (2021)': ['Uzun Yol', '2021', 'Full HD'], 'Uzun Yol HEVC 4K': ['Uzun Yol', undefined, '4K'], 'Raw (2016)': ['Raw', '2016', undefined], 'Gece Raw': ['Gece Raw', undefined, undefined], 'HD (2015)': ['HD', '2015', undefined], '1917 (2019)': ['1917', '2019', undefined], '1917 4K (2019)': ['1917', '2019', '4K'] };
  const names = Object.keys(want); f({ op: 'load', kind: 'vod', cats: [{ id: '1', name: 'A' }], buf: Uint8Array.from(Buffer.from(JSON.stringify(names.map((name, i) => ({ stream_id: i + 1, name, category_id: '1' }))))).buffer });
  names.forEach((n, i) => { const o = f({ op: 'one', kind: 'vod', id: 'x:vod:' + (i + 1) }); assert.deepEqual([o.name, o.year, o.q], want[n], n); });
});
test('kalite klasör adından: adında kalite yazmayan film 4K klasöründeyse her yerde 4K sayılır', () => {
  const f = S.engine(); f(S.WORDS); const cats = [{ id: '1', name: '4K Movies' }, { id: '2', name: 'Aksiyon' }, { id: '3', name: '4K & HD karışık' }, { id: '4', name: 'UHD Filmler' }], row = (id, name, category_id) => ({ stream_id: id, name, category_id });
  f({ op: 'load', kind: 'vod', cats, buf: Uint8Array.from(Buffer.from(JSON.stringify([row(1, 'Uzun Yol (2021)', '2'), row(1, 'Uzun Yol (2021)', '1'), row(2, 'Uzun Yol (2021)', '2'), row(3, 'Gece', '3'), row(4, 'Sabah HD', '1'), row(5, 'Kuş', '4')]))).buffer });
  const q = id => f({ op: 'one', kind: 'vod', id: 'x:vod:' + id }).q; assert.deepEqual([1, 2, 3, 4, 5].map(q), ['4K', undefined, undefined, 'HD', '4K'], 'filmin kendi adında yazan kalite önce gelir');
  assert.deepEqual(f({ op: 'quals', kind: 'vod' }), ['4K', 'HD']); assert.deepEqual(f({ op: 'sift', kind: 'vod', cats: ['2'], q: '4K', n: 9 }).items.map(i => i.id), ['x:vod:1'], 'klasörü başka da olsa 4K kopya bulunur');
  f({ op: 'load', kind: 'live', cats: [{ id: '1', name: '4K Kanallar' }], buf: Uint8Array.from(Buffer.from(JSON.stringify([row(1, 'Kanal', '1')]))).buffer }); assert.equal(f({ op: 'one', kind: 'live', id: 'x:live:1' }).q, undefined, 'kanalda kalite yalnızca adından');
  const g = S.engine(); g(S.WORDS); g({ op: 'put', kind: 'vod', items: [{ id: 'm:1', name: 'Ada', cat: '4K' }], cats: [{ id: '4K', name: '4K' }] }); assert.equal(g({ op: 'one', kind: 'vod', id: 'm:1' }).q, '4K', 'düz M3U listesinde de');
});
test('film rafı: aynı filmin 4K ve HD kopyası ayrı durur, aynı kalitedeki ikizi bir kez görünür', () => {
  const f = S.engine(); f(S.WORDS); const l = ['Uzun Yol 4K (2021)', 'Uzun Yol HD (2021)', 'Uzun Yol HD (2021)'].map((name, i) => ({ stream_id: i + 1, name, category_id: '1' }));
  const r = f({ op: 'load', kind: 'vod', cats: [{ id: '1', name: 'A' }], buf: Uint8Array.from(Buffer.from(JSON.stringify(l))).buffer });
  assert.deepEqual(f({ op: 'page', kind: 'vod', cat: '1', from: 0, n: 9 }).items.map(i => i.q), ['4K', 'HD']); assert.equal(r.say['1'], 2, 'klasörün sayısı da aynı');
});
test('M3U adresi: ekranların kaynağa sorduğu her soru iletilir', () => {
  const dir = path.join(__dirname, '../tv/js'), used = new Set(); for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js') && f !== 'source.js')) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/\b(?:src|source)\.([a-z]\w*)\(/g)) used.add(m[1]); used.delete('known'); // known: ekran, varsa diye bakarak sorar
  assert.ok(used.has('sift') && used.has('quals') && used.size > 8); const auto = S.makeSource({ type: 'm3u', url: 'http://s/get.php?username=a&password=b' }), flat = S.makeSource({ type: 'm3u', url: 'http://s/liste.m3u' }), x = S.makeSource({ type: 'xtream', server: 'http://s', user: 'a', pass: 'b' });
  for (const n of used) if (typeof x[n] === 'function') assert.equal(typeof auto[n], 'function', 'M3U adresi bunu iletmiyor: ' + n); for (const n of ['sift', 'quals', 'cats']) assert.equal(typeof flat[n], 'function');
});
test('fragman: geçerli youtube kimliği öğeye işlenir, geçersiz/boş atılır', () => {
  const f = S.engine(); f(S.WORDS);
  const vod = [{ stream_id: 1, name: 'Fragmanlı (2021)', category_id: '1', youtube_trailer: 'dQw4w9WgXcQ' },
    { stream_id: 2, name: 'Bozuk (2020)', category_id: '1', youtube_trailer: 'kisa' },
    { stream_id: 3, name: 'Yok (2019)', category_id: '1' }];
  f({ op: 'load', kind: 'vod', cats: [{ id: '1', name: 'A' }], buf: Uint8Array.from(Buffer.from(JSON.stringify(vod))).buffer });
  const m = {}; f({ op: 'sift', kind: 'vod', n: 9 }).items.forEach(i => { m[i.name] = i.trailer || ''; });
  assert.equal(m['Fragmanlı'], 'dQw4w9WgXcQ', 'geçerli kimlik işlenir');
  assert.equal(m['Bozuk'], '', 'geçersiz kimlik atılır');
  assert.equal(m['Yok'], '', 'fragman yoksa alan yok');
});
test('uygulamalar: azaldıkça kutu büyür ve ara açılır, en sık hali 9 sütun', () => {
  vm.runInContext('S.views = S.views || {};', ctx); const src = fs.readFileSync(path.join(__dirname, '../tv/js/views.js'), 'utf8'), settle = new Function('return ' + /V\.settle = (n => \{.*?\});\n/.exec(src)[1])(); let last = null;
  for (let n = 1; n <= 27; n++) { const { cols, w, gap } = settle(n); assert.ok(cols * Math.ceil(n / cols) >= n && Math.ceil(n / cols) <= 3); assert.ok(Math.abs(cols * w + (cols - 1) * gap - 174) < .01); assert.ok(w >= 17.19 && gap >= 2.39, n + ' uygulama'); }
  const tight = settle(18); assert.equal(tight.cols, 9); assert.ok(settle(14).w > tight.w && settle(14).gap > tight.gap && settle(10).gap > settle(14).gap);
});
test('klasör logoları: önce TV’deki uygulama, sonra mağaza araması; benzer adlar karışmaz, sonuç saklanır', async () => {
  const B = S.brands, was = S.apps.list, old = ctx.fetch; let asked = 0; S.apps.list = [{ id: 'a.F', name: 'Film Evi', icon: '/f.png' }];
  const app = (trackName, n, more) => Object.assign({ trackName, sellerName: 'Şirket', userRatingCount: n, primaryGenreName: 'Entertainment', artworkUrl512: 'https://x/' + n + '.jpg' }, more);
  ctx.fetch = async () => { asked++; return { ok: true, json: async () => ({ results: [app('Akış Oyunu', 9e5, { primaryGenreName: 'Games' }), app('Akışkan', 8e5), app('Akış: Dizi ve Film', 5000), app('Akış', 3)] }) }; };
  try {
    assert.equal(B.of('FILM EVI').icon, '/f.png'); assert.equal(B.of('Akış'), null); for (const n of ['Dram', 'Yerli', 'Almanya', '2024 Filmleri', 'Film Evi']) assert.equal(B.ask(n), false, n);
    assert.equal(await B.learn(['Akış', 'Dram']), true); assert.equal(asked, 1); assert.equal(B.of('AKIŞ').icon, 'https://x/5000.jpg'); await B.find('Akış'); assert.equal(asked, 1);
    const fits = (n, t, s) => B.fits(n, { trackName: t, sellerName: s, userRatingCount: 5000 }); assert.ok(fits('Prime Video', 'Amazon Prime Video', 'AMZN Mobile LLC')); assert.ok(fits('TV+', 'TV+ Movies, Series', 'X')); assert.ok(!fits('Max', 'Maximum Fitness', 'X'));
  } finally { S.apps.list = was; ctx.fetch = old; B.kept = {}; }
});
test('bölüm sonu: kart son 10 saniyede çıkar, sonda takılan yayın bitmiş sayılır, uzun sessizlikte sorulur', () => {
  const R = S.ending, dur = 963000; assert.equal(R.COUNT, 10); assert.equal(R.due(dur - 11000, dur), false); assert.equal(R.due(dur - 10400, dur), true); assert.equal(R.due(0, 0), false); assert.equal(R.due(25000, 30000), false);
  assert.equal(R.stuck(dur * .936, dur, 11000, 0), true); assert.equal(R.stuck(dur * .936, dur, 7000, 0), false); assert.equal(R.stuck(dur * .936, dur, 7000, 1), true); assert.equal(R.stuck(dur * .5, dur, 60000, 0), false, 'ortada takılma bitiş değildir');
  assert.equal(R.over(dur, dur, 2000), true); assert.equal(R.over(dur - 300, dur, 500), false); assert.equal(R.over(dur - 5000, dur, 9000), false); assert.equal(R.over(0, 0, 9000), false);
  assert.equal(R.tired(6, 100 * 60e3), false); assert.equal(R.tired(7, 0), true); assert.equal(R.tired(2, 4 * 3600e3), true);
});
test('film sonu: devam filmlerini adından tanır, benzer adları karıştırmaz', () => {
  const R = S.ending; assert.equal(R.stem('Şeytan Marka Giyer 2'), 'seytan marka giyer'); assert.equal(R.stem('Yenilmezler 3: Sonsuzluk Savaşı'), 'yenilmezler'); assert.equal(R.stem('Rocky II'), 'rocky'); assert.equal(R.stem('O'), ''); assert.equal(R.stem('Baba'), 'baba');
  assert.equal(R.bare('Şeytan Marka Giyer  2 (2026)'), R.bare('Şeytan Marka Giyer 2')); assert.notEqual(R.bare('Şeytan Marka Giyer'), R.bare('Şeytan Marka Giyer 2'));
  const y = n => R.sequel(n, 'baba'); assert.ok(y('Baba') && y('Baba 2') && y('Baba III') && y('Baba: Son')); assert.ok(!y('Baba Yaga') && !y('Babam ve Oğlum') && !y('Üvey Baba')); assert.ok(!R.sequel('Her Şey', ''));
});
test('bitenler: film sonuna gelince işaretlenir, bölüm ve yarım film işaretlenmez', () => {
  const was = S.lib.done; S.lib.done = []; S.lib.setProgress({ id: 'f1', kind: 'vod' }, 96, 100); S.lib.setProgress({ id: 'f1', kind: 'vod' }, 97, 100); S.lib.setProgress({ id: 'f2', kind: 'vod' }, 50000, 100000); S.lib.setProgress({ id: 'e1', kind: 'ep' }, 99, 100);
  assert.deepEqual(Array.from(S.lib.done), ['f1']); S.lib.done = was; S.lib.progress = {};
});
test('yerli yapım: sağlayıcının ülkesinden, yoksa TVmaze’den anlaşılır; bilinmiyorsa bir şey söylenmez', async () => {
  assert.equal(S.isHome('Turkey'), true); assert.equal(S.isHome('Germany, Türkiye'), true); assert.equal(S.isHome('USA'), false); assert.equal(tv('en-US').isHome('United States of America'), true); assert.equal(tv('de-AT').country, 'AT');
  const was = ctx.fetch, show = (name, code, language, premiered) => ({ show: { name, language, premiered, network: null, webChannel: code ? { country: { code } } : { country: null } } }); let l = []; ctx.fetch = async () => ({ ok: true, json: async () => l });
  try {
    l = [show('Karma', 'TR', null, '2025-01-01')]; assert.equal(await S.origin('Karma'), true); l = [show('Karma', 'IN', 'Hindi', '2020-01-01')]; assert.equal(await S.origin('Karma'), false); l = [show('Karma', null, 'Turkish')]; assert.equal(await S.origin('Karma'), true);
    l = [show('Karma', 'TR', null, '2025-01-01'), show('Karma', 'IN', 'Hindi', '2020-01-01')]; assert.equal(await S.origin('Karma'), undefined, 'adaş iki dizi ayrışmıyorsa susulur'); assert.equal(await S.origin('Karma', '2025'), true); l = []; assert.equal(await S.origin('Karma'), undefined);
  } finally { ctx.fetch = was; }
});
test('altyazı: yerli yapımda kendiliğinden açılmaz, yabancıda açılır, kapatma seçimi o dizide kalır', () => {
  const store = {}, get = S.db.get, set = S.db.set; vm.runInContext('setInterval = () => 0; document.addEventListener = () => {}; window.addEventListener = () => {}; document.getElementById = () => null;', ctx); S.db.get = (k, d) => (k in store ? store[k] : d); S.db.set = (k, v) => { store[k] = v; };
  try {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../tv/js/player.js'), 'utf8'), ctx); const P = S.player; Object.assign(P, { report() {}, redrawSheet() {}, select() {}, text() {} });
    const fresh = o => Object.assign(P, { subs: [{ id: 'm0', lang: 'tur' }], audios: [{ id: '1', lang: 'eng' }], audio: '1', sub: '-1', wishSub: null, ext: null, home: false }, o);
    fresh({}); P.autoSub(); assert.equal(P.sub, 'm0'); fresh({ home: true }); P.autoSub(); assert.equal(P.sub, '-1'); fresh({ home: true, sub: 'm0' }); P.autoSub(); assert.equal(P.sub, '-1', 'sonradan anlaşılırsa kapanır');
    fresh({ audios: [{ id: '1', lang: '' }], audio: '1' }); P.autoSub(); assert.equal(P.sub, '-1', 'etiketsiz tek ses: altyazı açılmaz');
    fresh({ audios: [{ id: '1', lang: 'tur' }], audio: '1' }); P.autoSub(); assert.equal(P.sub, '-1', 'tek yerel dil sesi: altyazı açılmaz');
    fresh({ wishKey: 'd1', sub: 'm0' }); P.setSub('-1'); assert.equal(store.choice.d1.sub, 'off'); P.sub = '-1'; P.autoSub(); assert.equal(P.sub, '-1'); P.setSub('m0'); assert.equal(store.choice.d1.sub, 'tur');
  } finally { S.db.get = get; S.db.set = set; }
});
test('oynatıcı: "ekranı doldur" AVPlay’in kabul ettiği değerleri kullanır (eksi konum InvalidValuesError verir)', () => {
  const was = S.player, had = ctx.webapis, rects = [], modes = [];
  try {
    ctx.webapis = { avplay: { setDisplayRect: (...r) => rects.push(r), setDisplayMethod: m => modes.push(m) } };
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../tv/js/player.js'), 'utf8'), ctx); const P = S.player;
    for (const full of [false, true]) { P.full = full; P.mini = null; P.rect(); modes.push(P.method()); }
    assert.deepEqual(rects, [[0, 0, 1920, 1080], [0, 0, 1920, 1080]]); assert.deepEqual(modes, ['PLAYER_DISPLAY_MODE_LETTER_BOX', 'PLAYER_DISPLAY_MODE_FULL_SCREEN']);
  } finally { ctx.webapis = had; S.player = was; }
});
test('oynatıcı: atlama anahtar kareden hemen önceye istenir; art arda basış toplanır', () => {
  const was = S.player, had = ctx.webapis, sent = [];
  try {
    ctx.webapis = { avplay: { seekTo: (ms, ok) => { sent.push(ms); ok(); } } }; vm.runInContext(fs.readFileSync(path.join(__dirname, '../tv/js/player.js'), 'utf8'), ctx);
    const P = Object.assign(S.player, { flash() {}, showBar() {}, refreshTime() {}, applyTracks() {}, text() {}, report() {}, started: true, live: false, dur: 6e6, seekTo: null, pos: 23300, keys: [0, 10427, 20854, 31281, 41708] }), go = (...d) => { d.forEach(x => P.seek(x)); P.commitSeek(); return P.pos; };
    assert.equal(go(-10000), 10427); assert.equal(go(10000, 10000), 31281); P.keys = null; P.pos = 23300; assert.equal(go(10000), 33300); assert.deepEqual(sent, [10277, 31131, 33300]); assert.equal(P.seekTo, null);
  } finally { ctx.webapis = had; S.player = was; }
});
test('oynatıcı: kaldığı yerden devam ederken önce dosyanın dizini okunur, önceki anahtar kareden başlanır; dizin okunamazsa eski yere gidilir', async () => {
  assert.equal(S.keyBefore([0, 10427, 20854], 20000), 10427); assert.equal(S.keyBefore([0, 10427], 10427), 10427); assert.equal(S.keyBefore(null, 5), null);
  const was = S.player, had = ctx.webapis, lib = S.lib, Own = S.Mp4Subs, order = [];
  try {
    ctx.webapis = { avplay: { getDuration: () => 6e6, seekTo: (ms, ok) => { order.push('git ' + ms); ok(); }, play: () => order.push('oyna') } }; vm.runInContext(fs.readFileSync(path.join(__dirname, '../tv/js/player.js'), 'utf8'), ctx);
    for (const [keys, to] of [[[0, 10427, 20854, 31281], 'git 20704'], [null, 'git 25000']]) {
      order.length = 0; S.lib = Object.assign({}, lib, { progress: { f: { pos: 25000 } } }); S.Mp4Subs = class { constructor() { this.known = new Promise(r => { this.tell = r; }); } async open() { await null; order.push('dizin'); this.keys = keys; this.tell(); return []; } stop() {} };
      const P = Object.assign(S.player, { item: { id: 'f', kind: 'vod', urls: ['http://x/f.mp4'] }, urlAt: 0, live: false, opts: {}, own: null, keys: null, run: (S.player.run || 0) + 1, started: false, mute: {}, redrawSheet() {}, waiting() {}, showBar() {}, report() {}, fill() {}, tuned() {}, readTracks() {}, autoTracks() {}, refreshBar() {} });
      P.ready(); assert.deepEqual(order, []); await new Promise(r => setTimeout(r, 5)); assert.deepEqual(order, ['dizin', to, 'oyna']);
    }
  } finally { ctx.webapis = had; S.player = was; S.lib = lib; S.Mp4Subs = Own; }
});
test('yeni bölümler: ilk bakışta susar, sonra yalnızca son bilinenden sonrasını sayar, izleneni düşer', () => {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../tv/js/fresh.js'), 'utf8'), ctx); const F = S.fresh, show = { id: 'x:series:1', sid: 1, name: 'Dizi' }, ep = (season, num) => ({ id: 'e' + season + '-' + num, season, num, show });
  F.save = () => {}; F.all = {}; const r = F.rec(show); assert.equal(F.compare(r, [ep(1, 1), ep(1, 2)]), 0); assert.equal(F.compare(r, [ep(1, 1), ep(1, 2)]), 0);
  assert.equal(F.compare(r, [ep(1, 1), ep(1, 2), ep(1, 3), ep(2, 1)]), 2); assert.deepEqual(F.of(show.id).map(e => e.id), ['e1-3', 'e2-1']);
  F.seen(ep(1, 3)); assert.deepEqual(F.of(show.id).map(e => e.id), ['e2-1']); assert.equal(F.row().length, 0, 'takip edilmeyen dizi çıkmaz'); r.done = 1; assert.equal(F.row().length, 1);
  F.seen(ep(3, 1)); assert.equal(F.compare(r, [ep(3, 1)]), 0, 'izlenmiş bölüm yeni sayılmaz'); r.eps = [ep(4, 1)]; r.since = Date.now() - 31 * 864e5; assert.equal(F.of(show.id).length, 0, 'bir ay sonra düşer');
});
test('liste: kayıt numarasıyla bulunur; başka kanalın program bilgisi gösterilmez', () => {
  const ask = S.engine(), live = [['TR.beIN MOVIES PREMIERE 2', '24.tr'], ['TR.24 TV', '24.tr'], ['TR.SINEMA TV', 'sinematvhd.tr'], ['TR.A2', 'a2tv.tr'], ['TR.FX', 'fxnetwork.tr'], ['TR.NICK TOONS', 'skybundesliga10.de'], ['QA.AL JAZEERA', '8363'], ['TR.EPIC DRAMA', null]].map((x, i) => ({ stream_id: i, name: x[0], epg_channel_id: x[1], category_id: '1' }));
  ask({ op: 'load', kind: 'live', text: JSON.stringify(live), cats: [{ id: '1', name: 'TR' }] });
  assert.deepEqual(ask({ op: 'page', kind: 'live', cat: '1' }).items.map(i => !!i.epg), [false, true, true, true, true, false, true, false]);
  assert.equal(ask({ op: 'one', kind: 'live', id: 'x:live:2' }).name, 'SINEMA TV'); assert.equal(ask({ op: 'one', kind: 'live', id: 'x:live:99' }), null);
});
test('telefon listesi: yayın adresi, kullanıcı adı ve şifre telefona gitmez', async () => {
  const film = { id: 'm:http://s/movie/ali/gizli/2.mkv', kind: 'vod', name: 'Film', logo: 'http://s/resim/ali/1.jpg', back: 'http://p/2.jpg', urls: ['http://s/movie/ali/gizli/2.mkv'] }, sent = [], had = { app: S.app, link: S.link, player: S.player };
  Object.assign(S, { views: S.views || {}, player: {}, link: { post: (p, d) => { sent.push(JSON.parse(JSON.stringify(d))); return Promise.resolve(); } }, app: { source: { p: { user: 'ali', pass: 'gizli' }, page: async () => ({ items: [film], total: 1 }), details: async i => i } } });
  try {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../tv/js/desk.js'), 'utf8'), ctx);
    await S.desk.answer({ id: '1', op: 'page', kind: 'vod', cat: '1' }); const c = sent[0].out.items[0]; assert.equal(sent[0].id, '1'); assert.equal(c.name, 'Film'); assert.equal(c.pic, '');
    await S.desk.answer({ id: '2', op: 'about', kind: 'vod', it: c.it }); assert.equal(sent[1].out.back, 'http://p/2.jpg'); assert.ok(!/ali|gizli|movie/.test(JSON.stringify(sent)));
    await S.desk.answer({ id: '3', op: 'constructor' }); assert.equal(sent[2].out.ok, false);
  } finally { Object.assign(S, had); }
});
test('bilgisayar sayfası: canlı TV ve uygulama yanıtlarında yayın adresi ve şifre yok; bilinmeyen HDMI açılmaz', async () => {
  const kanal = { id: 'l:http://s/live/ali/gizli/7.ts', kind: 'live', name: 'Kanal', q: '4K', epg: 'k.tr', logo: 'http://p/k.png', logo2: 'http://s/logo/gizli.png', urls: ['http://s/live/ali/gizli/7.ts'] }, sent = [], had = { app: S.app, link: S.link, player: S.player, lib: S.lib, apps: S.apps };
  const src = { p: { user: 'ali', pass: 'gizli' }, cats: async () => [{ id: '1', name: 'Ulusal', n: 1, url: 'http://s/ali/gizli' }], page: async () => ({ items: [kanal], total: 1 }), now: async () => [{ title: 'Haber', start: 1, end: 2, url: 'http://s/ali/gizli' }], details: async i => i };
  Object.assign(S, { views: S.views || {}, player: {}, lib: { favs: [kanal, { id: 'm:1', kind: 'vod', name: 'Film' }], recent: [kanal], progress: {}, shows: {} }, link: { post: (p, d) => { sent.push(JSON.parse(JSON.stringify(d.out))); return Promise.resolve(); } }, app: { source: src }, apps: { list: [{ id: 'a.1', name: 'Uygulama', kind: 'web' }, { id: 'ev', name: 'TV', kind: 'home' }], real: async () => null } });
  try {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../tv/js/desk.js'), 'utf8'), ctx); const sor = async q => { await S.desk.answer(Object.assign({ id: '1' }, q)); return sent[sent.length - 1]; };
    const l = await sor({ op: 'live' }); assert.equal(l.fav.length, 1); assert.deepEqual(l.cats, [{ id: '1', name: 'Ulusal', n: 1 }]); assert.deepEqual(l.rec[0].pics, ['http://p/k.png']); assert.equal(l.rec[0].q, '4K');
    const s = await sor({ op: 'page', kind: 'live', cat: '1', from: 0, n: 5 }); assert.equal(s.items[0].name, 'Kanal'); assert.deepEqual((await sor({ op: 'now', it: s.items[0].it })).list, [{ title: 'Haber', start: 1, end: 2 }]);
    assert.deepEqual((await sor({ op: 'apps' })).items, [{ id: 'a.1', name: 'Uygulama', kind: 'web', pic: '' }]); assert.equal((await sor({ op: 'open', it: 'a.1' })).ok, false);
    assert.ok(!/ali|gizli/.test(JSON.stringify(sent)), JSON.stringify(sent)); assert.equal(S.desk.face(kanal), 'http://p/k.png'); assert.equal(S.desk.face({ logo: 'http://s/ali/1.jpg' }), '');
  } finally { Object.assign(S, had); }
});
test('bilgisayar sayfası: dosyalarını yalnızca geniş ekran ister, adresleri içeriğe göre değişir', () => {
  const p = require('../tv/service/phone-page.js').tr; assert.match(p, /href="\/web\/genis\.css\?v=[0-9a-f]{10}" media="\(min-width:900px\)"/); assert.match(p, /'\.js\?v=[0-9a-f]{10}'/); assert.doesNotMatch(p, /<script[^>]+src=/);
  assert.doesNotMatch(read('tv/index.html'), /web\/genis/); // TV bu düzeni yüklemez
});
test('kanal önce m3u8 ile açılır, .ts yedektir; eski sırayla saklanmış kanal da düzelir', () => {
  const src = S.makeSource({ type: 'xtream', server: 'http://s', user: 'a', pass: 'b' }), i = src.dress({ kind: 'live', sid: 7 });
  assert.deepEqual(Array.from(i.urls), ['http://s/live/a/b/7.m3u8', 'http://s/live/a/b/7.ts']);
  assert.equal(S.steady({ kind: 'live', urls: ['http://s/7.ts', 'http://s/7.m3u8'] }).urls[0], 'http://s/7.m3u8');
  assert.deepEqual(S.steady({ kind: 'live', urls: ['http://s/7.ts'] }).urls, ['http://s/7.ts']); assert.equal(S.steady({ kind: 'link', urls: ['a.ts', 'a.m3u8'] }).urls[0], 'a.ts');
});
test('oynatıcıda bir işlevin adı değer olarak kullanılmaz (bölüm sonu takibi böyle bozulmuştu)', () => {
  const all = ['player', 'after'].map(n => fs.readFileSync(path.join(__dirname, '../tv/js/' + n + '.js'), 'utf8')), names = new Set();
  all.forEach(s => (s.match(/^    (?:async )?([a-zA-Z]+)\([^)]*\) \{/gm) || []).forEach(m => names.add(m.trim().replace(/^async /, '').split('(')[0]))); assert.ok(names.has('watch') && names.has('load') && names.size > 60);
  const bad = []; all.forEach(s => (s.match(/\bthis\.[a-zA-Z]+ = /g) || []).forEach(m => { const n = m.slice(5, -3); if (names.has(n)) bad.push(n); })); assert.deepEqual(bad, []);
});
test('ana ekranda Geri: kapatmadan önce sorar, Hayır seçili gelir, yalnızca Evet kapatır', () => {
  const src = fs.readFileSync(path.join(__dirname, '../tv/js/app.js'), 'utf8'), body = src.slice(src.indexOf('  S.sure = {'), src.indexOf('\n  };', src.indexOf('  S.sure = {')) + 5); let now = 1000, closed = 0;
  const mk = o => Object.assign({ kids: [], appendChild(c) { this.kids.push(c); }, remove() { this.gone = true; }, querySelectorAll() { return this.btns; } }, o), doc = { activeElement: null, body: mk({}) };
  const F = { t: x => x, icon: () => 'i', focus: b => { doc.activeElement = b; }, btn: (c, k, run) => mk({ run }), app: { refocus() { doc.activeElement = null; } }, el: (t, a, k) => { const e = mk({}); if (a.class === 'gos') e.btns = k; else (Array.isArray(k) ? k : [k]).forEach(x => { if (x && x.btns) e.btns = x.btns; }); return e; } };
  vm.runInNewContext(body, { S: F, document: doc, Date: { now: () => now } }); const ask = () => F.sure.open({ title: 'NvzTV kapansın mı?', yes: 'Evet, kapat', icon: 'power', run: () => closed++ });
  ask(); const [no, yes] = F.sure.el.btns; assert.equal(doc.activeElement, no);
  F.sure.key('back'); assert.ok(F.sure.el, 'basılı kalan Geri kutuyu kapatmamalı'); now += 500; F.sure.key('back'); assert.equal(F.sure.el, null); assert.equal(closed, 0);
  ask(); F.sure.key('ok'); assert.equal(F.sure.el, null); assert.equal(closed, 0);
  ask(); F.sure.key('right'); F.sure.key('ok'); assert.equal(closed, 1); assert.ok(yes && /leave\(\)/.test(src));
});
test('titreme: renk geçişi olan bildirimde var() yok (TV o kutuyu her stil dokunuşunda baştan boyuyor)', () => {
  const css = fs.readFileSync(path.join(__dirname, '../tv/css/app.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), kinds = fs.readFileSync(path.join(__dirname, '../tv/js/apps.js'), 'utf8');
  assert.deepEqual((css.match(/[\w-]+:[^;{}]*gradient\([^;{}]*/g) || []).filter(d => /var\(/.test(d)), []); assert.ok(!/gradient\([^;}]*var\(/.test(kinds));
});
test('gökyüzü: görünmeyen tam ekran katman gizlenir, karartmalar doku olarak verilir (TV her katmanda birkaç kare kaybediyor)', () => {
  const css = fs.readFileSync(path.join(__dirname, '../tv/css/app.css'), 'utf8'), sky = fs.readFileSync(path.join(__dirname, '../tv/js/sky.js'), 'utf8'), rule = n => (css.match(new RegExp('^\\' + n + ' \\{[^}]*\\}', 'm')) || [''])[0];
  for (const n of ['.veil', '.art-bg']) assert.match(rule(n), /visibility: hidden/, n); assert.match(css, /#sky\.arted \.heaven \{ visibility: hidden/); assert.doesNotMatch(css, /\.(veil|dusky)[^{}]*\{[^}]*gradient/);
  assert.match(sky, /fall\.style\.display = 'none'/); assert.match(sky, /transferFromImageBitmap\(o\.transferToImageBitmap/);
});
test('önizlemedeki kanal başka klasörden seçilince kanal tuşları o klasörde gezer', () => {
  const P = S.player, old = {}; for (const k of ['mount', 'rect', 'entered', 'waiting', 'report', 'item', 'list', 'index', 'mini', 'opts']) old[k] = P[k];
  const a = { id: 'a', kind: 'live' }, b = { id: 'b', kind: 'live' }; Object.assign(P, { mount() {}, rect() {}, entered() {}, waiting() {}, report() {}, item: b, list: [b], index: 0, mini: {} });
  P.expand({}, [a, b], 1); assert.equal(P.list.length, 2); assert.equal(P.index, 1); assert.equal(P.mini, null); Object.assign(P, old);
});
test('ilk kurulum: hava durumu sonradan gelince üst menü yeniden ölçülür ve küçük özet saklanır (saat ekrandan taşıyordu)', () => {
  const read = f => fs.readFileSync(path.join(__dirname, '../tv/js', f), 'utf8');
  assert.match(read('app.js'), /S\.weather\.on\(\(\) => \{ app\.chip\(\);[^\n]*app\.slide\(\)/); assert.match(read('views.js'), /S\.weather\.on\(\(\) => \{ this\.weather\(\);[^\n]*this\.mark\(/);
});
test('hava durumu yeri: seçilmediyse saat diliminden, seçilen saklanır, saat yerin kendi dilimiyle okunur, geç gelen eski yanıt atılır', async () => {
  const s = tv('tr-TR'), W = s.weather, urls = [], waits = [];
  const reply = (t, off) => ({ ok: true, json: async () => ({ utc_offset_seconds: off, current: { temperature_2m: t, weather_code: 0, is_day: 1 }, hourly: { time: ['2026-12-23T12:00'], temperature_2m: [t], weather_code: [0], precipitation_probability: [0], is_day: [1] }, daily: { time: ['2026-12-23'], temperature_2m_max: [t], temperature_2m_min: [t], weather_code: [0], precipitation_probability_max: [0], sunrise: ['2026-12-23T08:00'], sunset: ['2026-12-23T17:00'] } }) });
  assert.equal(W.spot, null); assert.equal(W.place, '', 'kodda hazır şehir yok'); assert.equal(s.country, 'TR');
  s.ctx.Intl = Object.assign(Object.create(Intl), { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: 'Europe/Paris' }) }) }); s.ctx.fetch = async u => { urls.push(u); return { ok: true, json: async () => ({ results: [{ name: 'Paris', feature_code: 'PPL', timezone: 'America/Chicago', population: 9e9 }, { name: 'Paris', feature_code: 'PPLC', latitude: 48.85, longitude: 2.35, country_code: 'FR', timezone: 'Europe/Paris', population: 2e6 }] }) }; };
  await W.guess(); assert.equal(W.place, 'Paris'); assert.equal(s.country, 'FR'); assert.equal(JSON.parse(s.kept['sa.placeAuto']).cc, 'FR'); assert.equal(s.kept['sa.place'], undefined, 'tahmin, seçim sayılmaz');
  urls.length = 0; s.ctx.fetch = u => { urls.push(u); return new Promise(ok => waits.push(ok)); };
  const first = W.load(), moved = W.move({ name: 'Berlin', lat: 52.52, lon: 13.41, cc: 'DE', more: 'x' }); assert.equal(W.place, 'Berlin'); assert.equal(W.data, null); assert.match(urls[1], /latitude=52\.52&longitude=13\.41/); assert.match(urls[1], /timezone=auto/);
  waits[1](reply(5, 3600)); await moved; waits[0](reply(30, 10800)); await first; assert.equal(W.data.now.t, 5, 'Paris yanıtı geç geldi, Berlin kalmalı');
  assert.equal(W.clock(W.data.hours[0].at), '12:00'); assert.equal(W.weekday(W.data.days[0].at), 'Çarşamba'); assert.equal(W.label(0), 'Açık'); assert.equal(W.data.hours[0].at, Date.UTC(2026, 11, 23, 11)); assert.equal(W.data.days[0].rise, Date.UTC(2026, 11, 23, 7));
  assert.deepEqual(JSON.parse(s.kept['sa.place']), { name: 'Berlin', lat: 52.52, lon: 13.41, cc: 'DE' });
});
/* ---- Dil ---- */
const LANGS = require('../build.js').langs(), read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
test('dil: TV’nin dilinden gelir, seçilirse o geçerli olur, çevirisi olmayan dilde İngilizce kalır', () => {
  assert.equal(S.lang, 'tr'); assert.equal(S.t('Open|verb'), 'Aç'); const en = tv('en-US'); assert.equal(en.lang, 'en'); assert.equal(en.t('Open|verb'), 'Open'); assert.equal(en.prefs.subLang, 'en'); assert.equal(S.prefs.subLang, 'tr');
  const fr = tv('fr-FR'); assert.equal(fr.lang, 'en'); assert.equal(fr.country, 'FR'); assert.equal(tv('en-GB', { localStorage: { getItem: k => (k === 'sa.prefs' ? '{"lang":"tr"}' : null), setItem() {} } }).lang, 'tr');
  assert.equal(S.n(1, '{n} series|one', '{n} series', {}), S.t('{n} series|one', { n: 1 })); assert.equal(S.up('istanbul'), 'İSTANBUL'); assert.equal(en.up('istanbul'), 'ISTANBUL'); assert.equal(S.hm(Date.UTC(2026, 0, 1, 15, 5), 'UTC'), '15:05'); assert.equal(en.hm(Date.UTC(2026, 0, 1, 0, 5), 'UTC'), '00:05');
});
test('ayrıntılı süzgeç: tür, istenmeyen tür, yıl, puan, süre, kalite, kişi, konu ve izlenme birlikte süzer; sayılar öbür seçimlere göredir', () => {
  const f = S.engine(); f(S.WORDS); const row = (id, name, more) => Object.assign({ stream_id: id, name, category_id: '1', rating: 7, added: String(1000 - id), genre: 'Dram', episode_run_time: '100', year: '2000' }, more), day = Math.floor(Date.now() / 1000);
  const list = [row(1, 'Uzun Yol', { genre: 'Dram, Komedi', year: '1990', rating: 8.5, cast: 'Şener Şen, Müjde Ar', plot: 'Bir öğretmen köyüne döner.' }), row(2, 'Gece 4K', { year: '2010', rating: 6, episode_run_time: '150', director: 'Yılmaz Erdoğan', category_id: '2', added: String(day) }), row(3, 'Köy', { genre: 'Komedi', year: '2020', cast: "Conan O'Brien, Şener Şen", rating: 0, episode_run_time: '' }), row(4, 'Gizli', { category_id: '9' }), row(5, 'Uzun Yol', { year: '1990', added: '1' })];
  f({ op: 'load', kind: 'vod', cats: [{ id: '1', name: 'A' }, { id: '2', name: 'B' }, { id: '9', name: 'XXX ADULT' }], buf: Uint8Array.from(Buffer.from(JSON.stringify(list))).buffer });
  const ask = (q, more) => f(Object.assign({ op: 'query', kind: 'vod', cat: '', f: q, sort: 'fresh', n: 9 }, more)), ids = (q, more) => Array.from(ask(q, more).items, i => i.sid);
  assert.deepEqual(ids({}), [2, 1, 3], 'yetişkin klasörü ve aynı filmin eski kopyası çıkmaz'); assert.deepEqual(ids({}, { cat: '9' }), [4]); assert.deepEqual(ids({ yes: ['Drama'] }), [2, 1]); assert.deepEqual(ids({ yes: ['Drama', 'Comedy'] }), [1], 'iki tür birden'); assert.deepEqual(ids({ no: ['Drama'] }), [3]);
  assert.deepEqual(ids({ year: [2000, null] }), [2, 3]); assert.deepEqual(ids({ year: [1990, 2010] }), [2, 1]); assert.deepEqual(ids({ rating: [null, 8] }), [2], 'puanı olmayan, puan istenince çıkmaz'); assert.deepEqual(ids({ length: [120, null] }), [2]); assert.deepEqual(ids({ qs: ['4K'] }), [2]); assert.deepEqual(ids({ qs: [''] }), [1, 3]); assert.deepEqual(ids({ days: 7 }), [2]);
  assert.deepEqual(ids({ who: ['sener'] }), [1, 3], 'yarım ve aksansız ad yeter'); assert.deepEqual(ids({ who: ['ŞENER ŞEN', 'mujde'] }), [1]); assert.deepEqual(ids({ who: ['obrien'] }), [3]); assert.deepEqual(ids({ who: ['müjde şen'] }), [], 'iki ayrı kişinin adı karışmaz'); assert.deepEqual(ids({ who: ['ener'] }), []); assert.deepEqual(ids({ who: ['yilmaz'] }), [2], 'yönetmen de');
  assert.deepEqual(ids({ text: 'köy' }, { sort: 'rank' }), [3, 1], 'adı tutan önce, konusunda geçen sonra'); assert.deepEqual(ids({ seen: 'done' }, { done: ['x:vod:1'], half: ['x:vod:2'] }), [1]); assert.deepEqual(ids({ seen: 'half' }, { done: ['x:vod:1'], half: ['x:vod:2'] }), [2]); assert.deepEqual(ids({ seen: 'new' }, { done: ['x:vod:1'], half: ['x:vod:2'] }), [3]);
  assert.deepEqual(ids({}, { sort: 'old' }), [1, 2, 3]); assert.deepEqual(ids({}, { sort: 'long' }), [2, 1, 3]); assert.deepEqual(ids({}, { sort: 'short' }), [1, 2, 3]); assert.deepEqual(ids({}, { from: 1, n: 1 }), [1]); assert.equal(ask({}, { from: 1, n: 1 }).total, 3);
  const r = ask({ year: [2005, null], qs: ['4K'] }), sum = l => Array.from(l).reduce((a, b) => a + b, 0); assert.equal(r.total, 1); assert.equal(sum(r.counts.year), 1, 'yıl çubukları kaliteye uyanları sayar'); assert.deepEqual(JSON.parse(JSON.stringify(r.counts.quals)), { '4K': 1, '': 1 }); assert.deepEqual(JSON.parse(JSON.stringify(r.menu.year)), [1990, 2020, 1]); assert.equal(sum(ask({}).counts.rating), 2);
  assert.deepEqual(Array.from(f({ op: 'people', kind: 'vod', q: 'sen' }), p => [p.name, p.n]), [['Şener Şen', 2]]); assert.deepEqual(Array.from(f({ op: 'people', kind: 'vod', names: ['Şener Şen', 'Müjde Ar', 'Yok'] })), ['Şener Şen']);
});
test('bilgisayar sayfası: gelen parça ekranı doldurmazsa devamı yine istenir; kumanda geniş pencerede hep açıktır', () => {
  const g = read('tv/web/genis.js'); assert.match(g, /return \(\) => \{ if \(son\.offsetParent && son\.getBoundingClientRect\(\)\.top < /); assert.equal((g.match(/this\.dolu\(\);/g) || []).length, 3); assert.match(g, /ac = ac \|\| this\.sabit\.matches/);
});
/* Koddaki bütün metinler: S.t('…'), S.n(…), this.t(…), T(…) ve telefon sayfasındaki [[…]] */
function texts() {
  const used = new Map(), add = (k, f) => used.set(k, f), files = fs.readdirSync(path.join(__dirname, '../tv/js')).filter(f => f !== 'lang.js').map(f => 'tv/js/' + f).concat('tv/web/genis.js', 'tv/service/index.js', 'phone/index.html');
  for (const f of files) {
    const s = read(f); if (f.endsWith('.html')) for (const m of s.matchAll(/\[\[([^[\]]+)\]\]/g)) add(m[1], f);
    for (const m of s.matchAll(/(?:S\.t|S\.n|self\.t|this\.t|[^\w.]T)\(/g)) {
      let j = m.index + m[0].length, d = 1, q = ''; const i = j; for (; j < s.length && d; j++) { const c = s[j]; if (q) { if (c === '\\') j++; else if (c === q) q = ''; } else if ("'\"`".includes(c)) q = c; else if (c === '(') d++; else if (c === ')') d--; }
      const arg = s.slice(i, j - 1).replace(/,\s*\{[\s\S]*$/, '').replace(/[=!]==?\s*'[^']*'/g, ''); for (const x of arg.matchAll(/'([^'\\]*)'/g)) if (/^(\{\w+\}.*[a-z]|[“A-Z].*[A-Za-z]{1})/.test(x[1])) add(x[1], f);
    }
  }
  return used;
}
test('dil: koddaki her metnin her dilde çevirisi var, {yer tutucuları} aynı; kullanılmayan çeviri yok', () => {
  const used = texts(); assert.ok(used.size > 350, String(used.size)); const holes = s => (s.match(/\{\w+\}/g) || []).sort().join(), all = ['tv/js', 'tv/web', 'tv/service'].flatMap(d => fs.readdirSync(path.join(__dirname, '..', d)).filter(f => /\.js$/.test(f) && !/^(lang|phone-page)\.js$/.test(f)).map(f => read(d + '/' + f))).join('\n') + read('phone/index.html') + Object.keys(LANGS.en.words).map(k => "'" + k + "'").join();
  for (const l of Object.keys(LANGS)) if (l !== 'en') {
    assert.deepEqual([...used].filter(([k]) => LANGS[l].texts[k] === undefined).map(x => x.join(' | ')), [], l + ' dilinde eksik'); assert.deepEqual(Object.keys(LANGS.en.words).filter(k => k !== '_' && LANGS[l].texts[k] === undefined), [], l + ' dilinde eksik konu');
    for (const [k, v] of Object.entries(LANGS[l].texts)) { assert.equal(holes(v), holes(k), l + ': ' + k); assert.ok(all.includes("'" + k + "'") || all.includes('[[' + k + ']]'), l + ': kullanılmıyor: ' + k); }
  }
  for (const l of Object.keys(LANGS)) for (const [k, w] of Object.entries(LANGS[l].words)) { assert.ok(k in LANGS.en.words, l + ' bilinmeyen konu: ' + k); assert.doesNotThrow(() => new RegExp(w, 'u'), l + ': ' + k); assert.equal(w, w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), l + ': sözcükler küçük ve işaretsiz yazılır: ' + k); }
});
test('dil: üretilen dosyalar güncel, ekrandaki metinler kodda Türkçe durmuyor', () => {
  for (const f of ['tv/js/lang.js', 'tv/service/lang.js', 'tv/service/phone-page.js']) { const was = read(f); require('../build.js').make(); assert.equal(read(f), was, f); }
  const pages = require('../tv/service/phone-page.js'); for (const l of Object.keys(LANGS)) { assert.match(pages[l], new RegExp('<html lang="' + l + '">')); assert.doesNotMatch(pages[l], /\{\{|\[\[(?!T\()/); } assert.match(pages.tr, /Film ya da dizi ara/); assert.match(pages.en, /Search movies and series/);
  for (const f of fs.readdirSync(path.join(__dirname, '../tv/js')).filter(f => !/^(lang|nevzat)\.js$/.test(f)).map(f => 'tv/js/' + f).concat('tv/web/genis.js', 'tv/service/index.js')) {
    const s = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '').replace(/console\.\w+\([^)]*\)/g, '').replace(/new Error\([^)]*\)/g, ''); const bad = (s.match(/'[^'\n]*'/g) || []).filter(x => /[çğıöşüÇĞİÖŞÜ]/.test(x) && / /.test(x)); assert.deepEqual(bad.filter(x => !/note\(/.test(x) && !/önde |ekranda | isteyerek| uyku| kendi| sakin/.test(x)), [], f);
  }
});
