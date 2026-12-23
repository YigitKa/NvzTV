'use strict';
const test = require('node:test'), assert = require('node:assert'), os = require('os'), path = require('path'), fs = require('fs'), http = require('http');
const { startDev } = require('../dev/server.js');
const { classify, makePlaylist, frame, readFrames, HomeKey, Remote } = require('../tv/service/index.js');

/* TV ekranının servise bildirdiği uygulama listesi (/ui/apps) */
const APPS = [{ id: 'org.tizen.netflix-app', name: 'Netflix' }, { id: 'Ab12Cd34Ef.DisneyPlus', name: 'Disney+' }, { id: '9Ur5IzDKqV.TizenYouTube', name: 'YouTube' }, { id: 'com.samsung.tv.video', name: 'Apple TV' }];
async function dev(t, opts) {
  const file = path.join(os.tmpdir(), 'superapp-test-' + process.pid + '-' + Math.random().toString(36).slice(2) + '.json');
  const d = await startDev(Object.assign({ port: 0, file }, opts));
  d.base = 'http://127.0.0.1:' + d.service.port; d.k = d.service.pairs.add('Deneme');
  d.get = p => fetch(d.base + p).then(r => r.json());
  d.post = (p, body) => fetch(d.base + p + (p.includes('?') ? '&' : '?') + 'k=' + d.k, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
  t.after(() => { d.stop(); fs.rmSync(file, { force: true }); });
  return d;
}
/* Adresi hiç değiştirmeden gönderir (Kestirmeler linki kodlamadan ekliyor). */
const raw = (d, p) => new Promise((ok, no) => http.get({ host: '127.0.0.1', port: d.service.port, path: p }, r => { let s = ''; r.on('data', c => { s += c; }); r.on('end', () => ok(JSON.parse(s))); }).on('error', no));
async function ui(d) {
  const events = [], ctl = new AbortController();
  const r = await fetch(d.base + '/ui/events', { signal: ctl.signal });
  (async () => { let s = ''; for await (const c of r.body) { s += Buffer.from(c); let i; while ((i = s.indexOf('\n\n')) >= 0) { const m = s.slice(0, i).match(/^event: (.*)\ndata: (.*)$/); if (m) events.push([m[1], JSON.parse(m[2])]); s = s.slice(i + 2); } } })().catch(() => {});
  await new Promise(f => setTimeout(f, 60));
  return { events, close: () => ctl.abort(), last: n => events.filter(e => e[0] === n).map(e => e[1]).pop() };
}
const soon = () => new Promise(f => setTimeout(f, 60));

test('linkleri tanır', () => {
  const kind = (s, k, more) => { const c = classify(s, APPS); assert.equal(c.kind, k, s); for (const x in more) assert.equal(c[x], more[x], s); };
  kind('https://youtu.be/dQw4w9WgXcQ?t=1m5s', 'youtube', { id: 'dQw4w9WgXcQ', t: 65 });
  kind('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s', 'youtube', { id: 'dQw4w9WgXcQ', t: 42 });
  kind('https://m.youtube.com/shorts/abcdefghijk?feature=share', 'youtube', { id: 'abcdefghijk' });
  kind('https://www.youtube.com/live/abcdefghijk', 'youtube', { id: 'abcdefghijk' });
  kind('Şuna bak! https://youtu.be/abcdefghijk', 'youtube', { id: 'abcdefghijk' });
  kind('https://www.youtube.com/@kanal', 'web');
  kind('https://sahteyoutube.com/watch?v=abcdefghijk', 'web');
  kind('https://site.com/film.mp4?token=1', 'video');
  kind('http://site.com/canli/index.m3u8', 'video');
  kind('http://site.com/liste.m3u', 'playlist');
  kind('http://s.com:8080/get.php?username=a&password=b&type=m3u_plus', 'playlist');
  for (const [u, name] of [['https://www.netflix.com/title/80100172', 'Netflix'], ['https://www.disneyplus.com/tr-tr/video/1', 'Disney+'], ['https://tv.apple.com/show/1', 'Apple TV']]) { const c = classify(u, APPS); assert.equal(c.kind, 'app', u); assert.equal(c.app.name, name); assert.equal(classify(u, []).kind, 'web', 'yüklü değilse tarayıcı'); }
  kind('https://www.apple.com/tr/', 'web'); kind('https://netflix.sahte-site.com/x', 'app'); kind('https://sahtenetflix.com/x', 'web');
  kind('hurriyet.com.tr', 'web', { url: 'https://hurriyet.com.tr' });
  kind('yarın hava nasıl', 'search');
  assert.equal(classify('   '), null);
  assert.equal(classify('javascript:alert(1)').kind, 'search');
});

test('get.php adresini hesaba çevirir', () => {
  assert.deepEqual(makePlaylist({ url: 'http://s.com:8080/get.php?username=ali&password=x%26y&type=m3u_plus' }), { type: 'xtream', server: 'http://s.com:8080', user: 'ali', pass: 'x&y', m3u: 'http://s.com:8080/get.php?username=ali&password=x%26y&type=m3u_plus', name: 's.com' });
  assert.equal(makePlaylist({ server: 's.com:80/', user: 'a', pass: 'b' }).server, 'http://s.com:80');
  assert.equal(makePlaylist({ server: 'http://s.com:80/player_api.php', user: 'a', pass: 'b' }).server, 'http://s.com:80');
  assert.equal(makePlaylist({ server: 'http://s.com/tv/', user: 'a', pass: 'b' }).server, 'http://s.com/tv');
  assert.equal(makePlaylist({ server: 's.com' }), null);
});

test('anahtarsız istek hiçbir şey açamaz', async t => {
  const d = await dev(t);
  assert.equal((await d.get('/send?u=https://youtu.be/abcdefghijk')).code, 'key');
  assert.equal((await d.get('/send?k=yanlis&u=https://youtu.be/abcdefghijk')).code, 'key');
  assert.equal((await d.get('/api/state')).code, 'key');
  assert.equal(d.tv.calls.length, 0);
  const page = await (await fetch(d.base + '/')).text();
  assert.ok(!page.includes(d.k), 'sayfa anahtarı sızdırmamalı');
});

/* ---- Eşleştirme ---- */
const ask = (d, p, body, headers) => fetch(d.base + p, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, headers), body: JSON.stringify(body || {}) }).then(async r => Object.assign({ status: r.status }, await r.json()));
const state = (d, k) => fetch(d.base + '/api/state?k=' + k).then(r => r.status);
/* Ekranı açık TV; saat elle ilerletilir */
async function pairing(t) {
  const c = { t: 1e12 }, d = await dev(t, { pairs: { now: () => c.t } }), s = await ui(d); t.after(() => s.close()); await d.post('/ui/state', { visible: true });
  d.clock = c; d.s = s; d.code = async () => { await soon(); const x = s.last('code'); return x && x.value; }; d.wrong = v => String((+v + 1) % 1e6).padStart(6, '0'); return d;
}
test('eşleştirme: TV’de çıkan kod bir kez kullanılır, her cihaz kendi anahtarını alır', async t => {
  const d = await pairing(t); assert.equal((await ask(d, '/pair/code')).ok, true); const v = await d.code(); assert.match(v, /^\d{6}$/);
  const r = await ask(d, '/pair', { code: v.slice(0, 3) + ' ' + v.slice(3), name: '  Salon\n\u202ePC  ' }); assert.equal(r.status, 200); assert.match(r.key, /^[0-9a-f]{32}$/); assert.equal(await state(d, r.key), 200); assert.equal(await d.code(), null, 'TV’deki kart kapanır');
  assert.deepEqual([(await ask(d, '/pair', { code: v })).status, (await ask(d, '/pair', { code: v })).code], [403, 'expired'], 'aynı kod ikinci kez kullanılamaz');
  await ask(d, '/pair/code'); const r2 = await ask(d, '/pair', { code: await d.code(), name: 'Salon PC' }); assert.notEqual(r2.key, r.key);
  await soon(); const e = d.s.last('devices'); assert.equal(e.fresh, 'Salon PC 2'); assert.deepEqual(e.list.map(x => x.name), ['Deneme', 'Salon PC', 'Salon PC 2']);
  const file = fs.readFileSync(d.service.store.file, 'utf8'); for (const k of [d.k, r.key, r2.key]) assert.ok(!file.includes(k), 'dosyada yalnızca özet durur'); assert.ok(!/hash|[0-9a-f]{32}/.test(JSON.stringify(d.s.events)), 'ekrana anahtar da özet de gitmez');
});
test('eşleştirme: TV ekranı kapalıyken kod istenemez', async t => {
  const d = await dev(t), r = await ask(d, '/pair/code'); assert.equal(r.ok, false); assert.equal(r.code, 'closed'); assert.equal(d.service.pairs.live(), null); assert.equal((await ask(d, '/pair', { code: '000000' })).code, 'expired'); assert.equal(d.tv.calls.length, 0);
});
test('eşleştirme: yanlış kod reddedilir, beşincide kilitlenir; kilitliyken doğru kod da geçmez', async t => {
  const d = await pairing(t); await ask(d, '/pair/code'); const v = await d.code(), bad = d.wrong(v);
  for (let i = 1; i < 5; i++) { const r = await ask(d, '/pair', { code: bad }); assert.deepEqual([r.status, r.code, r.key], [403, 'wrong', undefined]); assert.match(r.message, new RegExp(': ' + (5 - i) + '$')); }
  assert.deepEqual([(await ask(d, '/pair', { code: bad })).status, (await ask(d, '/pair', { code: v })).code, (await ask(d, '/pair/code')).code], [429, 'locked', 'locked']); assert.equal(await d.code(), null); assert.equal(d.service.pairs.list().length, 1);
  assert.equal(await state(d, d.k), 200, 'eşleşmiş cihaz kilitten etkilenmez');
  d.clock.t += 9 * 60e3; assert.equal((await ask(d, '/pair/code')).status, 429); d.clock.t += 61e3; assert.equal((await ask(d, '/pair/code')).ok, true);
});
test('eşleştirme: yeni kod istemek yanlış sayısını sıfırlamaz; TV’nin başındaki kişi kilidi açar', async t => {
  const d = await pairing(t), miss = async () => { await ask(d, '/pair/code'); return (await ask(d, '/pair', { code: d.wrong(await d.code()) })).code; };
  for (let i = 0; i < 4; i++) { assert.equal(await miss(), 'wrong'); d.service.pairs.code = null; } assert.equal(await miss(), 'locked');
  await d.post('/ui/code', { show: true }); const r = await ask(d, '/pair', { code: await d.code() }); assert.equal(r.ok, true); assert.equal(await state(d, r.key), 200);
});
test('eşleştirme: süresi geçen kod reddedilir', async t => {
  const d = await pairing(t); await ask(d, '/pair/code'); const v = await d.code(); d.clock.t += 2 * 60e3; await ask(d, '/pair/code'); assert.equal(await d.code(), v, 'yeniden istemek süreyi uzatmaz');
  d.clock.t += 61e3; const r = await ask(d, '/pair', { code: v }); assert.deepEqual([r.status, r.code, r.key], [403, 'expired', undefined]); await ask(d, '/pair/code'); assert.equal((await ask(d, '/pair', { code: await d.code() })).ok, true);
});
test('eşleştirme: TV’de kapatılan kod geçersizdir, ağdan hemen yenisi istenemez', async t => {
  const d = await pairing(t); await ask(d, '/pair/code'); const v = await d.code(); await d.post('/ui/code', { show: false }); assert.equal(await d.code(), null);
  assert.equal((await ask(d, '/pair', { code: v })).status, 429); assert.equal((await ask(d, '/pair/code')).status, 429); d.clock.t += 5 * 60e3 + 1; assert.equal((await ask(d, '/pair/code')).ok, true);
});
test('eşleştirme: başka bir site kod açtıramaz, kod deneyemez', async t => {
  const d = await pairing(t);
  for (const h of [{ origin: 'https://kotu.site' }, { origin: 'null' }, { 'content-type': 'text/plain' }]) { assert.equal((await ask(d, '/pair/code', {}, h)).status, 403); assert.equal(await d.code(), undefined); assert.equal((await ask(d, '/pair', { code: '1' }, h)).status, 403); }
  assert.equal((await fetch(d.base + '/pair')).status, 405); assert.equal(d.service.pairs.wrong, 0); assert.equal((await ask(d, '/pair/code', {}, { origin: d.base })).ok, true, 'sayfanın kendisi sorabilir');
});
test('silinen cihazın anahtarı hemen geçersiz olur, ötekiler çalışır', async t => {
  const d = await dev(t), other = d.service.pairs.add('Telefon'), [a] = d.service.pairs.list(); assert.equal(await state(d, d.k), 200);
  await d.post('/ui/unpair', { id: a.id }); assert.equal(await state(d, d.k), 403); assert.equal((await d.post('/send', { u: 'https://youtu.be/abcdefghijk' })).code, 'key'); assert.equal((await d.post('/api/key', { key: 'ok' })).code, 'key'); assert.equal(d.tv.calls.length, 0);
  assert.equal(await state(d, other), 200); assert.deepEqual(JSON.parse(fs.readFileSync(d.service.store.file, 'utf8')).devices.map(x => x.name), ['Telefon']);
  const again = await startDev({ port: 0, file: d.service.store.file }); t.after(() => again.stop()); const b = { base: 'http://127.0.0.1:' + again.service.port }; assert.equal(await state(b, other), 200, 'yeniden başlayınca eşleşme durur'); assert.equal(await state(b, d.k), 403);
});
/* 1.6'dan güncellenen TV: kayıtta herkesin ortak anahtarı durur */
async function upgraded(t) {
  const file = path.join(os.tmpdir(), 'superapp-test-' + process.pid + '-eski.json'), old = 'abcdefghjk'; fs.writeFileSync(file, JSON.stringify({ token: old, remoteToken: null, playlist: null, links: [] })); t.after(() => fs.rmSync(file, { force: true }));
  const d = await dev(t, { file }); d.old = old; d.swap = (key, name, headers) => ask(d, '/pair/old', { key, name }, headers); d.video = k => d.get('/send?k=' + k + '&u=https://youtu.be/abcdefghijk'); return d;
}
test('güncelleme: eski anahtar yalnızca link gönderir, telefon onunla kendi anahtarını alır', async t => {
  const d = await upgraded(t), s = await ui(d); t.after(() => s.close());
  assert.ok(!fs.readFileSync(d.service.store.file, 'utf8').includes(d.old), 'eski anahtar da düz yazılı kalmaz'); assert.equal(await state(d, d.old), 403); assert.equal((await ask(d, '/api/key?k=' + d.old, { key: 'ok' })).code, 'key'); assert.equal(d.tv.calls.length, 0);
  assert.equal((await d.video(d.old)).ok, true, 'iPhone kestirmesi çalışır');
  const a = await d.swap(d.old, 'iPhone'), b = await d.swap(d.old, 'iPhone'); for (const r of [a, b]) { assert.match(r.key, /^[0-9a-f]{32}$/); assert.equal(await state(d, r.key), 200); } assert.notEqual(a.key, b.key);
  await soon(); assert.deepEqual(s.last('devices').list.map(x => [x.name, x.old]), [['', true], ['Deneme', false], ['iPhone', false], ['iPhone 2', false]]); assert.equal(s.last('devices').fresh, 'iPhone 2', 'TV yeni cihazı haber verir');
});
test('güncelleme: yanlış anahtar, yeni bir cihazın anahtarı ve başka site kendine anahtar alamaz', async t => {
  const d = await upgraded(t); for (const key of ['abcdefghjj', '', undefined, null, d.k]) { const r = await d.swap(key, 'x'); assert.deepEqual([r.status, r.code, r.key], [403, 'old', undefined]); }
  assert.equal((await d.swap(d.old, 'x', { origin: 'https://kotu.site' })).status, 403); assert.equal(d.service.pairs.list().length, 2);
  const fresh = await dev(t); assert.equal((await ask(fresh, '/pair/old', { key: '' })).code, 'old'); assert.ok(!fresh.service.pairs.list().some(x => x.old), 'yeni kurulumda eski link yoktur');
});
test('güncelleme: bir cihaz silinince eski link de kapanır, silinen telefon onunla dönemez', async t => {
  const d = await upgraded(t), a = await d.swap(d.old, 'iPhone'), b = await d.swap(d.old, 'Android'), id = n => d.service.pairs.list().find(x => x.name === n).id;
  await d.post('/ui/unpair', { id: 'yok' }); assert.equal((await d.video(d.old)).ok, true, 'olmayan cihazı silmek bir şeyi kapatmaz');
  await d.post('/ui/unpair', { id: id('iPhone') }); assert.equal(await state(d, a.key), 403); assert.equal((await d.swap(d.old, 'iPhone')).code, 'old'); assert.equal((await d.video(d.old)).code, 'key'); assert.equal(await state(d, b.key), 200, 'geçmiş olan öteki telefon çalışır');
  const again = await startDev({ port: 0, file: d.service.store.file }); t.after(() => again.stop()); const x = { base: 'http://127.0.0.1:' + again.service.port }; assert.equal((await ask(x, '/pair/old', { key: d.old })).code, 'old'); assert.equal(await state(x, b.key), 200);
});
test('güncelleme: eski link listeden tek başına da kapatılır', async t => {
  const d = await upgraded(t), a = await d.swap(d.old, 'iPhone'); await d.post('/ui/unpair', { id: d.service.pairs.list().find(x => x.old).id }); assert.equal((await d.swap(d.old, 'x')).code, 'old'); assert.equal((await d.video(d.old)).code, 'key'); assert.equal(await state(d, a.key), 200);
});
test('son kullanım: seyrek yazılır, her tuşta dosyaya yazılmaz', async t => {
  const d = await pairing(t), at = () => d.service.pairs.list()[0].seen, t0 = at(); d.clock.t += 60e3; await state(d, d.k); assert.equal(at(), t0); d.clock.t += 10 * 60e3; await state(d, d.k); assert.equal(at(), d.clock.t);
});

test('başka siteler ekran kanalını okuyamaz', async t => {
  const d = await dev(t);
  assert.equal((await fetch(d.base + '/ui/events', { headers: { origin: 'https://kotu.site' } })).status, 403);
  assert.equal((await fetch(d.base + '/ui/state', { method: 'POST', headers: { origin: 'https://kotu.site' }, body: '{}' })).status, 403);
});

test('adını TV’nin adresine çeviren site ekran kanalını okuyamaz, kod açtıramaz; ev içi adresler çalışır', async t => {
  const d = await dev(t), ask = (method, path, host) => new Promise((ok, no) => { const q = http.request({ agent: false, host: '127.0.0.1', port: d.service.port, method, path, headers: { host, origin: 'http://' + host, 'content-type': 'application/json' } }, r => { ok(r.statusCode); r.destroy(); }); q.on('error', no); q.end(method === 'POST' ? '{}' : undefined); });
  for (const h of ['kotu.site:8787', 'kotu.site', '192.168.1.5.kotu.site:8787', 'local.kotu.site']) { assert.equal(await ask('GET', '/ui/events', h), 403, h); assert.equal(await ask('POST', '/ui/state', h), 403, h); assert.equal(await ask('POST', '/pair/code', h), 403, h); }
  for (const h of ['127.0.0.1:8787', '192.168.1.5:8787', 'localhost:8787', 'tv.local:8787', '[::1]:8787']) { assert.equal(await ask('GET', '/ui/events', h), 200, h); assert.equal(await ask('POST', '/pair/code', h), 200, h); }
});
test('YouTube linki TV’nin YouTube uygulamasına gider', async t => {
  const d = await dev(t);
  const r = await d.post('/send', { u: 'https://youtu.be/dQw4w9WgXcQ?t=30' });
  assert.equal(r.ok, true);
  assert.deepEqual(d.tv.calls, [{ method: 'POST', path: '/ws/apps/YouTube', body: 'v=dQw4w9WgXcQ&t=30' }]);
});

test('TV’de YouTube uygulaması doğrudan videoyla açılır, olmazsa DIAL denenir', async t => {
  const d = await dev(t, {}), calls = [], red = http.createServer((q, r) => { calls.push('dial ' + q.headers.origin); r.statusCode = 401; r.end(); }); await new Promise(f => red.listen(0, '127.0.0.1', f)); t.after(() => red.close());
  d.service.dialPort = red.address().port; await d.post('/ui/apps', { apps: APPS.concat({ id: '111299001912', name: 'YouTube' }) }); d.service.store.data.lang = 'tr';
  d.service.tizen = {
    ApplicationControlData: function (key, value) { this.key = key; this.value = value; }, ApplicationControl: function (op, uri, mime, cat, data) { this.uri = uri; this.data = data; },
    application: { launchAppControl(c, id, ok, no) { calls.push(id); if (id.startsWith('9Ur')) return no(new Error('yok')); calls.push(c.uri, c.data[0].value[0]); ok(); } }
  };
  const r = await d.post('/send', { u: 'https://youtu.be/dQw4w9WgXcQ?t=30' });
  assert.equal(r.ok, true); assert.equal(r.message, 'YouTube’da açılıyor.');
  assert.deepEqual(calls, ['9Ur5IzDKqV.TizenYouTube', '111299001912', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30', '{"values":"v=dQw4w9WgXcQ&t=30"}']);
  calls.length = 0; d.service.tizen.application.launchAppControl = (c, id, ok, no) => no(new Error('yok'));
  await d.post('/send', { u: 'https://youtu.be/dQw4w9WgXcQ' }); assert.equal(calls[0], 'dial https://www.youtube.com');
});

test('Kestirmeler’den kodlanmadan gelen link bozulmaz', async t => {
  const d = await dev(t);
  await raw(d, '/send?k=' + d.k + '&u=https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PLabcdefghijk&t=9');
  assert.equal(d.tv.calls[0].body, 'v=dQw4w9WgXcQ&list=PLabcdefghijk&t=9');
  await raw(d, '/send?k=' + d.k + '&u=' + encodeURIComponent('https://youtu.be/abcdefghijk?t=5'));
  assert.equal(d.tv.calls[1].body, 'v=abcdefghijk&t=5');
});

test('video: ekran açıksa hemen, kapalıysa uygulamayı açıp sonra oynatır', async t => {
  const d = await dev(t);
  assert.equal((await d.post('/send', { u: 'https://a.com/x.mp4' })).ok, true);
  assert.equal(d.tv.calls[0].path, '/api/v2/applications/SprAppTV01.NvzTV');
  const s = await ui(d);
  assert.equal(s.last('play'), undefined);
  await d.post('/ui/state', { visible: true }); await soon();
  assert.deepEqual(s.last('play'), { url: 'https://a.com/x.mp4' });
  await d.post('/send', { u: 'https://a.com/y.mp4' }); await soon();
  assert.deepEqual(s.last('play'), { url: 'https://a.com/y.mp4' });
  assert.equal(d.tv.calls.length, 1);
  assert.equal((await d.get('/api/state?k=' + d.k)).links.length, 2);
  s.close();
});

test('liste kaydedilir ve servis yeniden başlayınca durur', async t => {
  const d = await dev(t), s = await ui(d);
  assert.equal((await d.post('/api/playlist', { server: 'http://s.com', user: 'a', pass: 'b' })).ok, true); await soon();
  assert.equal(s.last('playlist').user, 'a');
  const again = JSON.parse(fs.readFileSync(d.service.store.file, 'utf8'));
  assert.equal(again.playlist.pass, 'b'); assert.equal(again.devices[0].name, 'Deneme');
  s.close();
});

test('altyazı dosyası yalnızca bir şey oynarken gider', async t => {
  const d = await dev(t), s = await ui(d), send = () => fetch(d.base + '/api/subtitle?name=film.srt&k=' + d.k, { method: 'POST', body: 'merhaba' }).then(r => r.json());
  assert.equal((await send()).ok, false);
  await d.post('/ui/state', { visible: true, playing: { title: 'Film' } });
  assert.equal((await send()).ok, true); await soon();
  assert.equal(Buffer.from(s.last('subtitle').data, 'base64').toString(), 'merhaba');
  assert.equal((await fetch(d.base + '/api/subtitle?k=' + d.k, { method: 'POST', body: Buffer.alloc(6 * 1024 * 1024) }).then(r => r.status)), 413);
  s.close();
});

test('TV kumanda mesajları çerçevelenir ve çözülür', () => {
  for (const n of [5, 125, 126, 70000]) {
    const msg = Buffer.from('ş'.repeat(n)), f = frame(1, msg), out = [];
    let rest = readFrames(f.slice(0, 7), (op, p) => out.push(p)); assert.equal(out.length, 0);
    rest = readFrames(Buffer.concat([rest, f.slice(7), frame(9, Buffer.from('p'))]), (op, p) => out.push([op, p.toString()]));
    assert.deepEqual(out, [[1, msg.toString()], [9, 'p']]); assert.equal(rest.length, 0);
  }
});

test('kumanda izni: TV hiç sormadan reddederse bu söylenir, kişi hayır derse yeniden denemesi istenir', () => {
  const data = { remoteToken: 'eski' }, r = new Remote('127.0.0.1', { data, save() {} }); r.sock = { end() {}, destroy() {} };
  const says = (event, ago, more) => { r.opened = Date.now() - ago; r.onMessage(JSON.stringify(Object.assign({ event }, more))); };
  says('ms.channel.unauthorized', 50); assert.equal(r.denied, true); assert.equal(r.mute, false); assert.equal(data.remoteToken, null); // eskimiş anahtar: bir sonraki deneme sordurur
  says('ms.channel.timeOut', 50); assert.equal(r.mute, true); says('ms.channel.unauthorized', 5000); assert.equal(r.mute, false);
  says('ms.channel.connect', 5000, { data: { token: 7 } }); assert.equal(r.ready, true); assert.equal(data.remoteToken, '7');
});
test('kumanda: NvzTV ekrandayken tuşlar ve dokunmatik alan izinsiz ekrana gider; başka uygulama açıkken Ana sayfa NvzTV’yi getirir', async t => {
  const d = await dev(t), u = await ui(d), sent = [], keys = () => u.events.filter(e => e[0] === 'key').map(e => e[1].code), see = v => d.post('/ui/state', { visible: v });
  d.service.remote = { ready: false, mute: true, send(m, f) { sent.push(m.map(x => x.params.DataOfCmd || x.params.Cmd).join()); f('denied'); }, close() {} }; await see(true);
  for (const key of ['up', 'ok', 'back']) assert.equal((await d.post('/api/key', { key })).ok, true); await soon(); assert.deepEqual(keys(), [38, 13, 10009]);
  await d.post('/api/mouse', { x: 70, y: 4 }); await d.post('/api/mouse', { x: 70, y: -4 }); await d.post('/api/mouse', { x: 0, y: 260 }); await d.post('/api/mouse', { click: true }); await soon(); assert.deepEqual(keys().slice(3), [39, 40, 40, 13]);
  await d.post('/api/key', { key: 'home' }); await d.post('/api/key', { key: 'volup' }); await soon(); assert.ok(u.last('home')); assert.deepEqual(u.last('volume'), { key: 'volup' }); assert.deepEqual(sent, []);
  await see(false); d.tv.calls.length = 0; assert.equal((await d.post('/api/key', { key: 'home' })).ok, true); assert.ok(d.tv.calls.some(c => c.path.includes('SprAppTV01.NvzTV')));
  const r = await d.post('/api/key', { key: 'left' }); assert.equal(r.ok, false); assert.match(r.message, /^Another app is open/); assert.deepEqual(sent, ['KEY_LEFT']); assert.equal((await d.post('/api/key', { key: 'mute' })).ok, true);
  assert.equal((await d.post('/api/key', { key: 'power' })).ok, false); assert.equal((await fetch(d.base + '/api/key', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"key":"up"}' }).then(x => x.json())).code, 'key'); u.close();
});
test('uygulama listesini yalnızca TV ekranı bildirir; bozuk kayıtlar atılır, link yüklü uygulamada açılır', async t => {
  const d = await dev(t); assert.equal(d.service.store.data.apps, undefined, 'kodda hazır liste yok');
  assert.equal((await fetch(d.base + '/ui/apps', { method: 'POST', headers: { origin: 'https://kotu.site' }, body: JSON.stringify({ apps: APPS }) })).status, 403); assert.equal(d.service.store.data.apps, undefined);
  await d.post('/ui/apps', { apps: APPS.concat([null, { id: 'x' }, { name: 'y' }]) }); assert.deepEqual(d.service.store.data.apps, APPS);
  const r = await d.post('/send', { u: 'https://www.netflix.com/title/80100172' }); assert.equal(r.ok, true); assert.match(r.message, /^Netflix is open/); assert.equal(d.tv.calls.pop().path, '/api/v2/applications/org.tizen.netflix-app');
});
test('dil: TV ekranının dili servise geçer, yanıtlar ve telefon sayfası o dilde olur; bilinmeyen dilde İngilizce', async t => {
  const d = await dev(t), page = () => fetch(d.base + '/').then(r => r.text()), bad = () => d.post('/api/place', {}).then(r => r.message); assert.match(await page(), /<html lang="en">/); assert.equal(await bad(), 'That place was not understood. Tap one from the list.');
  await d.post('/ui/state', { visible: true, lang: 'tr' }); assert.match(await page(), /<html lang="tr">/); assert.equal(await bad(), 'Şehir anlaşılamadı. Listeden birine dokun.'); assert.equal(JSON.parse(fs.readFileSync(d.service.store.file, 'utf8')).lang, 'tr');
  await d.post('/ui/state', { visible: true, lang: '../x' }); assert.equal(d.service.store.data.lang, 'tr'); await d.post('/ui/state', { visible: true, lang: 'fr' }); assert.match(await page(), /<html lang="en">/); assert.match(await bad(), /^That place/);
});

/* Home tuşu: saat ve TV'nin yanıtları elle verilir. */
function homeKey() {
  const h = { t: 1e6, score: 200, on: 'none', opened: 0, s: { ui: { visible: true, main: false }, store: { data: {} } } };
  h.k = new HomeKey(h.s, { now: () => h.t, score: () => h.score, seen: f => f(h.on), open: () => { h.opened++; }, wait: f => f() });
  h.go = (n = 4) => { for (let i = 0; i < n; i++) { h.t += 250; h.k.tick(); } };
  h.front = () => { h.s.ui = { visible: true, main: false }; h.score = 200; h.go(); };
  h.away = (score, on, main) => { h.s.ui = { visible: false, main: !!main }; h.score = score; h.on = on; h.go(); };
  h.go(); return h;
}
test('Home tuşu: başka uygulamadayken ve film izlerken NvzTV öne gelir', () => {
  const h = homeKey(); h.k.expect(); h.away(300, 'app'); h.go(20); assert.equal(h.opened, 0);
  h.away(360, 'none'); assert.equal(h.opened, 1);
  h.front(); h.go(60); h.away(300, 'none'); assert.equal(h.opened, 2);
});
test('Home tuşu: NvzTV ana sayfasındayken ve art arda basınca da NvzTV gelir', () => {
  const h = homeKey(); h.away(300, 'none', true); assert.equal(h.opened, 1);
  h.front(); h.go(12); h.away(300, 'none', true); assert.equal(h.opened, 2);
});
test('Home tuşu: TV öndeki uygulamayı söylüyorsa Samsung ekranı görünür görünmez NvzTV açılır', () => {
  const h = homeKey(), SA = 'SprAppTV01.NvzTV', HOME = 'com.samsung.tv.csfs', at = (id, n) => { h.id = id; h.go(n); }; h.k.front = () => h.id;
  at(SA); at('9Ur5IzDKqV.TizenYouTube', 40); at('org.tizen.tv-viewer', 40); assert.equal(h.opened, 0);
  at(HOME, 1); assert.equal(h.opened, 1); at(HOME, 8); assert.equal(h.opened, 1); at(HOME, 12); assert.equal(h.opened, 2); // açılmadıysa yeniden dener
  at(SA); at(HOME, 1); assert.equal(h.opened, 3);
  at(SA); h.k.expect(true); at(HOME, 80); assert.equal(h.opened, 3); // kendi kutusundan geçti
  at('org.tizen.netflix-app'); at(HOME, 1); assert.equal(h.opened, 4);
  at(SA); h.k.expect(); at('org.tizen.netflix-app', 2); at(HOME, 1); assert.equal(h.opened, 5); // uygulamayı açar açmaz Home
  h.s.store.data.home = false; at(SA); at(HOME, 40); assert.equal(h.opened, 5);
});
test('Home tuşu: arkadaki ekran Samsung ana ekranını bildirince NvzTV açılır', async t => {
  const d = await dev(t), s = d.service, opened = []; s.watchHome = true; s.launch = id => opened.push(id); s.ui = { visible: false, playing: null };
  await d.post('/ui/front', { id: 'org.tizen.netflix-app' }); assert.equal(opened.length, 0);
  await d.post('/ui/front', { id: 'com.samsung.tv.csfs' }); assert.deepEqual(opened, ['SprAppTV01.NvzTV']); assert.equal(s.pending[0].event, 'home');
  await d.post('/ui/state', { visible: true }); s.home.tick(); s.ui.visible = false; await d.post('/ui/front', { id: 'com.samsung.tv.csfs' }); assert.equal(opened.length, 2); // hemen ardından bir daha Home
  await d.post('/ui/expect', { stay: true }); await d.post('/ui/front', { id: 'SprAppTV01.NvzTV' }); await d.post('/ui/front', { id: 'com.samsung.tv.csfs' }); assert.equal(opened.length, 2);
});
test('güç: kapatma ve yeniden başlatma kumanda tuşuyla, uyku süresi dolunca TV kapanır', async t => {
  const d = await dev(t), s = d.service, sent = []; s.remote = { ready: true, send(m, f) { m.forEach(x => sent.push(x.params.Cmd + ' ' + x.params.DataOfCmd)); f('ok'); }, close() {} }; s.onScreen = f => f('app');
  assert.equal((await d.post('/ui/power', { what: 'off' })).ok, true); assert.deepEqual(sent, ['Click KEY_POWER']);
  assert.equal((await d.post('/ui/power', { what: 'başka' })).ok, false);
  const r = await d.post('/ui/sleep', { min: 30 }); assert.ok(Math.abs(r.at - Date.now() - 30 * 60000) < 5000); s.sleepTick(); assert.equal(sent.length, 1);
  s.store.data.sleep = Date.now() - 10; s.sleepTick(); assert.equal(sent.length, 2); assert.equal(s.store.data.sleep, 0);
  s.store.data.sleep = Date.now() - 600000; s.sleepTick(); assert.equal(sent.length, 2); // TV zaten kapanmıştı
  await d.post('/ui/sleep', { min: 15 }); assert.equal((await d.post('/ui/sleep', { min: 0 })).at, 0);
  s.remote.send = (m, f) => f('denied'); assert.equal((await d.post('/ui/sleep', { min: 15 })).ok, false); assert.equal(s.store.data.sleep, 0);
});
test('Home tuşu: kendi açtığı uygulama, kısayol tuşu, HDMI, kapanış ve uyku araya girmez', () => {
  let h = homeKey(); h.k.expect(); h.away(300, 'none'); h.away(330, 'none'); assert.equal(h.opened, 0);
  h = homeKey(); h.away(300, 'app'); assert.equal(h.opened, 0);
  h = homeKey(); h.k.source = h.t; h.away(300, 'none'); assert.equal(h.opened, 0);
  h = homeKey(); h.away(300, 'off'); assert.equal(h.opened, 0);
  h = homeKey(); h.k.expect(); h.away(300, 'app'); h.go(20); h.t += 60000; h.away(360, 'none'); assert.equal(h.opened, 0);
  h = homeKey(); h.s.store.data.home = false; h.away(300, 'none'); assert.equal(h.opened, 0);
});
test('ekranda ne olduğunu TV’ye sorar', async t => {
  const st = { visible: '', power: 'on' }, tv = http.createServer((q, r) => { const id = q.url.split('/').pop(); if (q.url === '/api/v2/') return r.end(JSON.stringify({ device: { PowerState: st.power } })); const on = id === st.visible || id === st.known; r.statusCode = on ? 200 : 404; r.end(JSON.stringify(on ? { id, visible: id === st.visible } : { code: 404 })); });
  await new Promise(f => tv.listen(0, '127.0.0.1', f)); t.after(() => tv.close());
  const d = await dev(t); d.service.apiPort = tv.address().port; d.service.store.data.apps = APPS; const ask = () => new Promise(f => d.service.onScreen(f));
  assert.equal(await ask(), 'none'); st.visible = 'org.tizen.netflix-app'; assert.equal(await ask(), 'app'); st.visible = '';
  // Gerçek TV org.tizen… kimliklerine 404 diyor: en son önde o (ya da listede olmayan bir uygulama) vardıysa açık sayılır; Samsung ekranı ya da TV'nin kapandığını söylediği bir uygulama vardıysa sayılmaz.
  d.service.front = { id: 'org.tizen.netflix-app', at: 0 }; assert.equal(await ask(), 'app'); d.service.front = { id: 'com.example.listedeyok', at: 0 }; assert.equal(await ask(), 'app'); d.service.front = { id: 'com.samsung.tv.csfs', at: 0 }; assert.equal(await ask(), 'none');
  st.known = 'org.tizen.netflix-app'; d.service.front = { id: 'org.tizen.netflix-app', at: 0 }; assert.equal(await ask(), 'none');
  st.power = 'standby'; assert.equal(await ask(), 'off');
});
test('Home tuşu: Ayarlar’dan Samsung ekranına geçince orada kalır, sonra yine çalışır', () => {
  const h = homeKey(); h.k.expect(true); h.away(300, 'none'); h.go(20); h.away(330, 'none'); assert.equal(h.opened, 0);
  h.away(360, 'app'); h.away(390, 'none'); assert.equal(h.opened, 1);
});
test('telefondan açılan uygulama kullanım sırasına girer, telefon simgesi sunulur', async t => {
  const d = await dev(t); await new Promise(f => d.service.launch('3201907018807', f));
  const r = await d.post('/ui/state', { visible: true }), j = r.json ? await r.json() : r; assert.ok(j.used['3201907018807'] > 0);
  const i = await fetch(d.base + '/icon.png'); assert.equal(i.status, 200); assert.equal(i.headers.get('content-type'), 'image/png');
});
test('bilgisayar sayfasının dosyaları: yalnızca listedekiler verilir, içinde anahtar ve hesap yok', async t => {
  const d = await dev(t); d.service.setPlaylist(makePlaylist({ server: 'http://s.com', user: 'ali', pass: 'parola-7x' }));
  for (const [f, type] of [['genis.js', /javascript/], ['genis.css', /css/], ['latin.woff2', /woff2/], ['sky.js', /javascript/], ['cat.js', /javascript/]]) {
    const r = await fetch(d.base + '/web/' + f + '?v=1'), s = await r.text(); assert.equal(r.status, 200, f); assert.match(r.headers.get('content-type'), type); assert.match(r.headers.get('cache-control'), /max-age/); assert.ok(!s.includes(d.k) && !s.includes('parola-7x'), f);
  }
  assert.equal((await fetch(d.base + '/web/genis.js')).headers.get('cache-control'), 'no-cache');
  for (const f of ['', 'index.js', 'app.js', 'constructor', '__proto__', '..%2fservice%2findex.js', '%2e%2e/config.xml']) { const r = await fetch(d.base + '/web/' + f); assert.notEqual(r.status, 200, f); }
});
test('bilgisayardan uygulama açma: listede olan açılır, olmayan ve anahtarsız istek açılmaz', async t => {
  const d = await dev(t); await d.post('/ui/apps', { apps: APPS }); d.tv.calls.length = 0;
  assert.equal((await d.post('/api/app', { id: 'org.kotu.uygulama' })).ok, false); assert.equal((await fetch(d.base + '/api/app', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: APPS[0].id }) }).then(r => r.json())).code, 'key'); assert.equal(d.tv.calls.length, 0);
  const r = await d.post('/api/app', { id: APPS[0].id }); assert.equal(r.message, 'Opening Netflix.'); assert.equal(d.tv.calls.pop().path, '/api/v2/applications/' + APPS[0].id);
});
test('durum: çalanın yaşı, NvzTV’nin açık olduğu ve uygulama adları gelir; cihaz adları ve hesap gelmez', async t => {
  const d = await dev(t), al = () => d.get('/api/state?k=' + d.k); await d.post('/ui/apps', { apps: APPS }); d.service.setPlaylist(makePlaylist({ server: 'http://s.com', user: 'ali', pass: 'gizli' })); let r = await al(); assert.equal(r.open, false); assert.equal(r.playing, null); assert.deepEqual(r.apps, APPS);
  const u = await ui(d); await d.post('/ui/state', { visible: true, playing: { title: 'Film', pos: 1000, dur: 9000, paused: false } }); await soon(); r = await al(); assert.equal(r.open, true); assert.equal(r.playing.pos, 1000); assert.ok(r.playing.age >= 50 && r.playing.age < 5000, String(r.playing.age));
  assert.ok(!/Deneme|gizli|"ali"/.test(JSON.stringify(r))); u.close();
});
/* Ağ yerine geçer: gönderilen her paket öteki soketlere ulaşır. */
const { Mdns, parse, ask: askName, answer } = require('../tv/service/mdns.js');
function lan() {
  const all = [], sent = [];
  return { all, sent, add(ip, opts) {
    const s = Object.assign(new (require('events'))(), { ip, joined: [], bind(p, f) { if (opts && opts.fail) return setImmediate(() => s.emit('error', new Error('dolu'))); all.push(s); setImmediate(f); }, addMembership(g, i) { s.joined.push(i); }, setMulticastTTL() {}, close() { all.splice(all.indexOf(s), 1); }, send(b, o, n, port, host) { sent.push({ ip, port, host, m: parse(b) }); all.filter(x => host === '224.0.0.251' || x.ip === host).forEach(x => setImmediate(() => x.emit('message', b, { address: ip, port: 5353 }))); } }); return s;
  } };
}
const tvName = (net, ip, t, opts) => { const names = [], m = new Mdns({ ips: () => [ip], socket: () => net.add(ip, opts), change: n => names.push(n), wait: 25 }); m.names = names; m.start(); t.after(() => m.stop()); return m; };
const claimed = () => new Promise(f => setTimeout(f, 200));
test('ad: TV ev ağında nevzat.local diye bulunur; IPv6 sorana da beklemesin diye yanıt verilir; başka ad ve bozuk paket yanıtsız kalır', async t => {
  const net = lan(), tv = tvName(net, '10.0.0.5', t); await claimed(); assert.deepEqual(tv.names, ['nevzat.local']); net.sent.length = 0;
  tv.heard(askName('nevzat.local'), { address: '10.0.0.9', port: 5353 }); assert.deepEqual(net.sent[0].m.hosts, [{ name: 'nevzat.local', ip: '10.0.0.5' }]); assert.equal(net.sent[0].host, '224.0.0.251');
  const six = askName('NEVZAT.local'); six[six.length - 3] = 28; tv.heard(six, { address: '10.0.0.9', port: 5353 }); assert.equal(net.sent.length, 2);
  tv.heard(askName('nevzat.local'), { address: '10.0.0.9', port: 40000 }); assert.deepEqual([net.sent[2].host, net.sent[2].port, net.sent[2].m.asks.length], ['10.0.0.9', 40000, 1]);
  tv.heard(askName('yazici.local'), { address: '10.0.0.9', port: 5353 }); tv.heard(answer('nevzat.local', '10.0.0.7'), { address: '10.0.0.7', port: 5353 }); assert.equal(net.sent.length, 3); assert.equal(tv.name, 'nevzat.local');
  for (const bad of [[0], [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 192, 12], [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 40, 65]]) { assert.throws(() => parse(Buffer.from(bad))); net.all[0].emit('message', Buffer.from(bad), { address: '10.0.0.9', port: 5353 }); }
});
test('ad: evde ikinci bir TV varsa nevzat-2.local olur; kapı kapalıysa ad çıkmaz, servis çalışır', async t => {
  const net = lan(), a = tvName(net, '10.0.0.5', t); await claimed(); const b = tvName(net, '10.0.0.6', t); await claimed(); assert.equal(a.name, 'nevzat.local'); assert.equal(b.name, 'nevzat-2.local');
  const c = tvName(lan(), '10.0.0.7', t, { fail: true }); await claimed(); assert.equal(c.name, ''); assert.equal(c.socket, null);
  const d = await dev(t, { mdns: () => lan().add('10.0.0.8') }); const u = await ui(d); assert.equal(u.last('hello').host, ''); await new Promise(r => setTimeout(r, 900)); assert.equal(u.last('host'), 'nevzat.local:' + d.service.port); u.close();
});
test('Home tuşu: uygulamadan NvzTV’ye dönerken araya girmez', () => {
  const h = homeKey(); h.k.expect(); h.away(330, 'app'); h.go(20); h.away(200, 'none'); assert.equal(h.opened, 0);
  h.front(); h.away(300, 'none'); assert.equal(h.opened, 1);
});

test('telefonun liste soruları TV ekranına gider, yanıtı telefona döner; anahtarsız sorulamaz', async t => {
  const d = await dev(t); assert.equal((await d.post('/api/tv', { op: 'start' })).code, 'closed');
  const u = await ui(d); await fetch(d.base + '/ui/state', { method: 'POST', body: JSON.stringify({ visible: true }) });
  const p = d.post('/api/tv', { op: 'page', kind: 'vod', cat: 3, from: 30, n: 30, urls: 'x' }); await soon(); const q = u.last('ask'); assert.deepEqual(q, { id: q.id, op: 'page', kind: 'vod', cat: '3', from: 30, n: 30 });
  await fetch(d.base + '/ui/answer', { method: 'POST', body: JSON.stringify({ id: q.id, out: { ok: true, items: [{ name: 'Film' }], total: 1 } }) }); const r = await p; assert.equal(r.ok, true); assert.equal(r.items[0].name, 'Film');
  assert.equal((await fetch(d.base + '/api/tv', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"op":"start"}' }).then(x => x.json())).code, 'key');
  d.service.askWait = 80; assert.match((await d.post('/api/tv', { op: 'start' })).message, /No answer from the TV/); u.close();
});
test('bilgisayardaki süzgeç: yalnızca bilinen alanlar, sınırlı boyda TV’ye geçer', async t => {
  const d = await dev(t), u = await ui(d); await d.post('/ui/state', { visible: true });
  const p = d.post('/api/tv', { op: 'query', kind: 'vod', f: { text: 'a'.repeat(300), yes: ['Drama', { x: 1 }], no: 'Komedi', year: [1990, null], rating: [null, null], length: ['90', 'x'], days: '30', seen: 'hepsi', url: 'http://x' } }); await soon(); const q = u.last('ask');
  assert.deepEqual(q.f, { text: 'a'.repeat(80), yes: ['Drama', '[object Object]'], year: [1990, null], length: [90, null], days: 30 }); await d.post('/ui/answer', { id: q.id, out: { ok: true, items: [] } }); assert.equal((await p).ok, true); u.close();
});
test('telefondan oynatma: başka uygulama açıkken NvzTV öne gelir, soru görününce iletilir', async t => {
  const d = await dev(t), u = await ui(d); d.tv.calls.length = 0; const p = d.post('/api/tv', { op: 'play', kind: 'vod', it: 'x:vod:5' }); await soon();
  assert.ok(d.tv.calls.some(c => c.path.includes('SprAppTV01.NvzTV'))); assert.equal(u.last('ask'), undefined);
  await fetch(d.base + '/ui/state', { method: 'POST', body: JSON.stringify({ visible: true }) }); await soon(); const q = u.last('ask'); assert.equal(q.it, 'x:vod:5');
  await fetch(d.base + '/ui/answer', { method: 'POST', body: JSON.stringify({ id: q.id, out: { ok: true, message: 'TV’de başladı.' } }) }); assert.equal((await p).message, 'TV’de başladı.'); u.close();
});

test('telefondan seçilen şehir TV’ye gider, kaydedilir; anlamsız olan reddedilir', async t => {
  const d = await dev(t), s = await ui(d);
  assert.equal(s.last('hello').place, null);
  for (const bad of [{}, { name: 'X', lat: 'a', lon: 1 }, { name: 'X', lat: 91, lon: 1 }, { name: 'X', lat: 1, lon: -181 }, { name: '  ', lat: 1, lon: 1 }]) assert.equal((await d.post('/api/place', bad)).ok, false);
  const r = await d.post('/api/place', { name: 'Kadıköy', lat: 40.98, lon: 29.03, cc: 'TR', baska: 'x' }); await soon();
  assert.equal(r.ok, true); assert.match(r.message, /Kadıköy/); assert.deepEqual(s.last('place'), { name: 'Kadıköy', lat: 40.98, lon: 29.03, cc: 'TR' });
  assert.deepEqual(JSON.parse(fs.readFileSync(d.service.store.file, 'utf8')).place, { name: 'Kadıköy', lat: 40.98, lon: 29.03, cc: 'TR' });
  s.close();
});
