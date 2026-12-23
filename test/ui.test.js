'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ctx = vm.createContext({ console, TextDecoder, Uint8Array, ArrayBuffer, DataView, AbortController, URL, Intl, URLSearchParams, setTimeout, clearTimeout, localStorage: { getItem: () => null, setItem() {} }, document: { head: { appendChild() {} }, createElement: tag => ({ tag, style: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, appendChild() {}, classList: { add() {} } }) } });
ctx.window = ctx;
for (const f of ['util', 'source', 'subs', 'icons', 'apps', 'logos']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../tv/js', f + '.js'), 'utf8'), ctx);
const { S } = ctx;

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
test('TV uygulama listesi: tanır, sıralar, tekrarı ve bilinmeyeni ayırır', () => {
  const l = S.apps.tidy([{ id: 'x.Bilinmeyen', name: 'Benim Uygulamam', icon: '/a.png' }, { id: '3201907018807', name: 'Netflix' }, { id: '9Ur5IzDKqV.TizenYouTube', name: 'YouTube' }, { id: '111299001912', name: 'YouTube' }, { id: 'org.tizen.browser', name: 'Internet' }, { id: '3201606009684', name: 'Spotify - Music and Podcasts' }]);
  assert.deepEqual(l.map(a => a.name), ['YouTube', 'Netflix', 'Spotify', 'İnternet', 'Benim Uygulamam']);
  assert.equal(l[0].id, '9Ur5IzDKqV.TizenYouTube'); assert.equal(l[4].icon, '/a.png'); assert.equal(l[4].key, undefined);
});
test('yeni bölümler: uygulamaya göre ayırır, yapımı bir kez gösterir, haberi ve sporu geriye atar', () => {
  const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), L = S.latest;
  const ep = (id, name, type, weight, number, channel) => ({ season: 1, number, image: null, _embedded: { show: { id, name, type, weight, language: 'English', genres: ['Drama', 'Yok'], image: { original: 'http://p/' + id }, webChannel: { name: channel || 'Netflix' } } } });
  L.days = { [day(0)]: [ep(1, 'Dizi', 'Scripted', 90, 2), ep(2, 'Güreş', 'Sports', 99, 1), ep(4, 'Başka', 'Scripted', 50, 1, 'Bilinmeyen Kanal')].map(e => L.slim(e, day(0))).filter(Boolean), [day(1)]: [ep(1, 'Dizi', 'Scripted', 90, 1), ep(3, 'Belgesel', 'Documentary', 70, 1)].map(e => L.slim(e, day(1))) };
  L.build(); assert.deepEqual(L.top.nf.map(e => e.t), ['Dizi', 'Belgesel', 'Güreş']); assert.equal(L.top.nf[0].n, 2); assert.deepEqual(L.top.nf[0].g, ['Dram']); assert.deepEqual(Object.keys(L.top), ['nf']);
});
test('TV uygulama listesi: gizli sistem parçalarını eler, doğru tarayıcıyı seçer', () => {
  const l = S.apps.tidy([['com.samsung.tv.knox-browser', 'Internet'], ['org.tizen.primevideo-dummy', 'Prime Video'], ['org.tizen.AgingApp', 'AgingApp'], ['capi-bnr-tv', 'bnr-service'], ['2022ePop01.SmartTV', '2022.SmartTV.Pontus'], ['g0l3ad0res.emanual', 'e-Manual'], ['com.samsung.tv.cobalt-ytkids', 'YoutubeKids'], ['org.tizen.browser', 'Internet'], ['org.tizen.primevideo', 'Prime Video'], ['org.tizen.netflix-app', 'Netflix'], ['com.samsung.tv.aria-video', 'Apple TV'], ['Prfhsb8Tp7.tvplusProd', 'TV+'], ['nM4d8Ol9Q7.beINCONNECTTR', 'beIN CONNECT']].map(([id, name]) => ({ id, name })));
  assert.deepEqual(l.map(a => a.id), ['org.tizen.netflix-app', 'org.tizen.primevideo', 'com.samsung.tv.aria-video', 'org.tizen.browser', 'nM4d8Ol9Q7.beINCONNECTTR', 'Prfhsb8Tp7.tvplusProd']);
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
  const raw = [{ id: 'nM4d8Ol9Q7.beINCONNECTTR', name: 'beIN' }, { id: 'org.tizen.netflix-app', name: 'Netflix' }, { id: '9Ur5IzDKqV.TizenYouTube', name: 'YouTube' }, { id: 'org.tizen.browser', name: 'Internet' }], names = () => S.apps.tidy(raw).map(a => a.name);
  assert.deepEqual(names(), ['YouTube', 'Netflix', 'İnternet', 'beIN']);
  S.apps.used({ id: 'nM4d8Ol9Q7.beINCONNECTTR' }, 100); S.apps.used({ id: '3201907018807' }, 200); // servis Netflix'i mağaza kimliğiyle bildirir
  assert.deepEqual(names(), ['Netflix', 'beIN', 'YouTube', 'İnternet']);
  S.apps.used({ id: 'nM4d8Ol9Q7.beINCONNECTTR' }, 150); assert.deepEqual(names()[0], 'Netflix'); S.apps.use = {};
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
test('listede olmayan Xbox bir kez öne gelince eklenir, sistem parçaları eklenmez', () => {
  const load = S.apps.load; let n = 0; S.apps.load = () => { n++; };
  try {
    assert.equal(S.apps.met('com.samsung.tv.csfs'), false); assert.equal(S.apps.met('3201907018807'), false); assert.equal(S.apps.met('com.samsung.tv.gaminghub'), false); assert.equal(S.apps.extra.length, 0);
    for (const id of ['GHI3a0zMSx.XboxGamePass', 'com.samsung.tv.xbox-app']) { S.apps.extra.length = 0; assert.equal(S.apps.met(id), true); assert.equal(S.apps.met(id), false); const l = S.apps.tidy(S.apps.extra.slice()); assert.equal(l.length, 1); assert.equal(l[0].key, 'xb'); assert.equal(l[0].id, id); }
    assert.equal(n, 2);
  } finally { S.apps.extra.length = 0; S.apps.load = load; }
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
test('dil adları: az bilinenler de Türkçe yazılır, bilinmeyen boş kalır', () => {
  assert.equal(S.langName('tur'), 'Türkçe'); assert.equal(S.langName('eng'), 'İngilizce'); assert.equal(S.langName('may'), 'Malayca'); assert.equal(S.langName('tha'), 'Tayca'); assert.equal(S.langName('und'), ''); assert.equal(S.langName(''), '');
});
test('kategori adları Türkçeleşir', () => {
  const n = (r, k) => S.catName(r, k).name; assert.equal(n('TR.SPOR', 'live'), 'Spor'); assert.equal(n('DE.GERMANY', 'live'), 'Almanya'); assert.equal(n('AKSiYON-ACTION', 'vod'), 'Aksiyon'); assert.equal(n('YENI YUKLENENLER', 'vod'), 'Yeni eklenenler');
});
test('M3U adresinden Xtream hesabı çıkarılır; başka adreslerden çıkarılmaz', () => {
  const x = S.xtreamOf('http://sunucu.ornek:8080/playlist/ali/123/m3u_plus'); assert.equal(x.server, 'http://sunucu.ornek:8080'); assert.equal(x.user, 'ali'); assert.equal(x.pass, '123');
  const y = S.xtreamOf('http://s.ornek/get.php?username=a&password=b%261&type=m3u_plus'); assert.equal(y.user, 'a'); assert.equal(y.pass, 'b&1'); assert.ok(!S.xtreamOf('http://s.ornek/liste.m3u'));
});
test('liste motoru: adları temizler, ara başlıkları atar, sıralar, arar, yetişkini yenilere karıştırmaz', () => {
  const f = S.engine(), json = o => Uint8Array.from(Buffer.from(JSON.stringify(o))).buffer;
  f({ op: 'load', kind: 'live', cats: [{ id: '1', name: 'TR.ULUSAL' }], buf: json([{ stream_id: 1, name: '[(TR ULUSAL)VIP PACK]', category_id: '1' }, { stream_id: 2, name: 'TR.TRT 1 4K vɪᴘ', category_id: '1', epg_channel_id: 'x' }]) });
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
test('kanal logosu: gerçek logoyu bulur, yoksa harf rozeti verir', () => {
  const l = (n, land) => S.tvLogo(n, land || 'TR').split('/countries/')[1] || ''; assert.equal(l('TRT 1'), 'turkey/trt-1-tr.png'); assert.equal(l('ATV'), 'turkey/atv-tr.png'); assert.equal(l('SHOW TV'), 'turkey/show-tr.png'); assert.equal(l('TV 8'), 'turkey/tv8-tr.png'); assert.match(l('beIN SPORTS 1 Yedek'), /bein-sports-1-int/); assert.match(l('RTL', 'DE'), /^germany\/rtl-de/); assert.equal(l('Böyle Kanal Yok'), '');
  assert.equal(S.mono('Lider Haber').t, 'LH'); assert.equal(S.mono('Exxen 3').t, 'EX3'); assert.equal(S.mono('90 BELGESEL 01').t, 'BE1'); assert.equal(S.mono('Sözcü TV').t, 'SÖ'); assert.equal(S.mono('').t, 'TV');
});
test('klasörün içindeki türler: kalabalıktan seyreğe, türü olmayan ayrı sırada, hiçbir yapım kaybolmaz', () => {
  const f = S.engine(), G = ['Dram, Suç', 'Dram', 'Drama', 'Komedi', '', 'Bilim Kurgu', 'Bilim-Kurgu', 'Dram, Komedi', 'Komedi', 'Bilim-Kurgu', 'Müzik'], buf = Uint8Array.from(Buffer.from(JSON.stringify(G.map((genre, i) => ({ series_id: i + 1, name: 'Dizi ' + i, category_id: '1', genre, last_modified: String(i) }))))).buffer;
  f({ op: 'load', kind: 'series', cats: [{ id: '1', name: 'NETFLIX' }], buf }); const k = f({ op: 'kinds', kind: 'series', cat: '1' });
  assert.deepEqual(Array.from(k, x => x.genre + x.n), ['Dram4', 'Komedi3', 'Bilim-Kurgu3', '?2']); const seen = new Set();
  for (const { genre, n } of k) { const p = f({ op: 'page', kind: 'series', cat: '1', from: 0, n: 40, genre }); assert.equal(p.total, n); p.items.forEach(i => seen.add(i.id)); } assert.equal(seen.size, G.length);
  assert.equal(f({ op: 'page', kind: 'series', cat: '1', from: 0, n: 2, genre: 'Dram' }).items.length, 2); assert.equal(S.genreName('?', 'series'), 'Diğer diziler'); assert.equal(S.genreName('Dram'), 'Dram');
});
test('arama iki dilde: avengers yazınca Yenilmezler de çıkar', () => {
  const a = q => Array.from(S.alias(q)); assert.deepEqual(a('Avengers'), ['yenilmezler']); assert.deepEqual(a('aveng'), ['yenilmezler']); assert.deepEqual(a('Yenilmezler'), ['avengers']); assert.deepEqual(a('Örümcek Adam'), ['spider-man', 'spiderman']); assert.deepEqual(a('the lord of the rings'), ['yuzuklerin efendisi']); assert.deepEqual(a('babamın'), []); assert.deepEqual(a('av'), []);
  const f = S.engine(), buf = Uint8Array.from(Buffer.from(JSON.stringify(['Avengers: Endgame (2019)', 'Yenilmezler (2012)', 'Örümcek-Adam (2002)', 'Başka (2020)'].map((name, i) => ({ stream_id: i + 1, name, category_id: '1' }))))).buffer; f({ op: 'load', kind: 'vod', cats: [{ id: '1', name: 'A' }], buf });
  const find = q => Array.from(f({ op: 'find', kind: 'vod', q, also: S.alias(q), n: 9 }), i => i.name).sort(); assert.deepEqual(find('avengers'), ['Avengers: Endgame', 'Yenilmezler']); assert.deepEqual(find('örümcek adam'), ['Örümcek-Adam']); assert.deepEqual(find('avengers: endgame'), ['Avengers: Endgame', 'Yenilmezler']);
});
test('uygulamalar: azaldıkça kutu büyür ve ara açılır, en sık hali 9 sütun', () => {
  vm.runInContext('S.views = S.views || {};', ctx); const src = fs.readFileSync(path.join(__dirname, '../tv/js/views.js'), 'utf8'), settle = new Function('return ' + /V\.settle = (n => \{.*?\});\n/.exec(src)[1])(); let last = null;
  for (let n = 1; n <= 27; n++) { const { cols, w, gap } = settle(n); assert.ok(cols * Math.ceil(n / cols) >= n && Math.ceil(n / cols) <= 3); assert.ok(Math.abs(cols * w + (cols - 1) * gap - 174) < .01); assert.ok(w >= 17.19 && gap >= 2.39, n + ' uygulama'); }
  const tight = settle(18); assert.equal(tight.cols, 9); assert.ok(settle(14).w > tight.w && settle(14).gap > tight.gap && settle(10).gap > settle(14).gap);
});
test('klasör logoları: önce TV’deki uygulamanınki, yoksa bizimki; dosyalar yerinde', () => {
  const mine = fs.existsSync(path.join(__dirname, '../tv/logo')); // logolar depoda yok (README: Logolar); klasör varsa eksiksiz olmalı
  const was = S.apps.list; S.apps.list = [{ id: 'a.BEIN', name: 'beIN CONNECT', icon: '/b.png' }, { id: 'n', name: 'Netflix', key: 'nf', icon: '/n.png' }];
  try { assert.equal(S.apps.brand('Netflix').icon, '/n.png'); assert.equal(S.apps.brand('beIN Connect').icon, '/b.png'); assert.equal(S.apps.brand('Yerli'), null); for (const n of ['Exxen', 'tabii', 'GAİN', 'MUBI', 'TV+', 'ReelShorts', 'IMDb ilk 250']) { const b = S.apps.brand(n); assert.ok(b && b.icon, n); if (mine) assert.ok(fs.existsSync(path.join(__dirname, '../tv', b.icon)), n); } } finally { S.apps.list = was; }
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
test('yerli yapım: ses etiketi yanlış olsa da oyunculardan ya da klasörden anlaşılır', () => {
  assert.ok(S.turkish({ cast: 'Haluk Bilginer, Hülya Avşar' })); assert.ok(S.turkish({ name: 'Yetiş Zeynep' }, ['Exxen'])); assert.ok(S.turkish({}, ['GAİN'])); assert.ok(S.turkish({}, ['Dram', 'Yerli']));
  assert.ok(!S.turkish({ name: 'Kızımın Babası', cast: 'Manolo Cardona, Paola Nuñez, Björn Höcke' }, ['Netflix'])); assert.ok(!S.turkish({ cast: 'Jung Hae-in' })); assert.ok(!S.turkish({ cast: 'Toma İkuta, Şira Haas', director: 'Şiniçiro Miki' })); assert.ok(S.turkish({ cast: 'Funda Eryiğit, Öykü Karayel' })); assert.ok(!S.turkish({ cast: 'Selma Blair, John Ash' })); assert.ok(!S.turkish({})); assert.ok(!S.turkish({ cast: 'Brad Pitt, Damson Idris, Javier Bardem' }, ['Yerli', 'Spor'])); assert.ok(S.turkish({ cast: 'Genco Erkal' }, ['Yerli']));
});
test('altyazı: yerli yapımda kendiliğinden açılmaz, yabancıda açılır, kapatma seçimi o dizide kalır', () => {
  const store = {}, get = S.db.get, set = S.db.set; vm.runInContext('setInterval = () => 0; document.addEventListener = () => {}; window.addEventListener = () => {}; document.getElementById = () => null;', ctx); S.db.get = (k, d) => (k in store ? store[k] : d); S.db.set = (k, v) => { store[k] = v; };
  try {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../tv/js/player.js'), 'utf8'), ctx); const P = S.player; Object.assign(P, { report() {}, redrawSheet() {}, select() {}, text() {} });
    const fresh = o => Object.assign(P, { subs: [{ id: 'm0', lang: 'tur' }], audios: [{ id: '1', lang: 'eng' }], audio: '1', sub: '-1', wishSub: null, ext: null, home: false }, o);
    fresh({}); P.autoSub(); assert.equal(P.sub, 'm0'); fresh({ home: true }); P.autoSub(); assert.equal(P.sub, '-1'); fresh({ home: true, sub: 'm0' }); P.autoSub(); assert.equal(P.sub, '-1', 'sonradan anlaşılırsa kapanır');
    fresh({ wishKey: 'd1', sub: 'm0' }); P.setSub('-1'); assert.equal(store.choice.d1.sub, 'off'); P.sub = '-1'; P.autoSub(); assert.equal(P.sub, '-1'); P.setSub('m0'); assert.equal(store.choice.d1.sub, 'tur');
  } finally { S.db.get = get; S.db.set = set; }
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
  const F = { icon: () => 'i', focus: b => { doc.activeElement = b; }, btn: (c, k, run) => mk({ run }), app: { refocus() { doc.activeElement = null; } }, el: (t, a, k) => { const e = mk({}); if (a.class === 'gos') e.btns = k; else (Array.isArray(k) ? k : [k]).forEach(x => { if (x && x.btns) e.btns = x.btns; }); return e; } };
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
