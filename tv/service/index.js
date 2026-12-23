'use strict';
/*
 * NvzTV servisi: TV'nin içinde arka planda çalışır.
 * Telefondan gelen linkleri karşılar, doğru yerde açar, telefon sayfasını sunar.
 *
 * TV'deki Node sürümü v4.4.3 olabilir: paket yok, async/destructuring/spread yok.
 */
var http = require('http');
var tls = require('tls');
var fs = require('fs');
var os = require('os');
var path = require('path');
var url = require('url');
var qs = require('querystring');
var crypto = require('crypto');
var Mdns = require('./mdns.js').Mdns;
var LANG = require('./lang.js'); // build.js üretir (lang/*.json)

var APP_ID = 'SprAppTV01.NvzTV';
var PORT = 8787;
var MAX_BODY = 5 * 1024 * 1024;
var MAX_LINKS = 20;

/* TV'nin kendi parçaları: her Tizen TV'de bu kimlikte. Uygulama listesi ise ekrandan gelir (/ui/apps). */
var BROWSER = 'org.tizen.browser';

var KEYS = {
  up: 'KEY_UP', down: 'KEY_DOWN', left: 'KEY_LEFT', right: 'KEY_RIGHT', ok: 'KEY_ENTER',
  back: 'KEY_RETURN', home: 'KEY_HOME', volup: 'KEY_VOLUP', voldown: 'KEY_VOLDOWN', mute: 'KEY_MUTE',
  chup: 'KEY_CHUP', chdown: 'KEY_CHDOWN', play: 'KEY_PLAY', pause: 'KEY_PAUSE', power: 'KEY_POWER'
};

/* NvzTV ekrandayken tuşlar kumanda bağlantısına gitmez, doğrudan ekrana iletilir: izin gerekmez. Sayılar TV kumandasının kodları (js/nav.js S.KEY). */
var OWN = { up: 38, down: 40, left: 37, right: 39, ok: 13, back: 10009, play: 415, pause: 19, chup: 427, chdown: 428 };
var SWIPE = 120; // dokunmatik alanda bir adım sayılan yol

/* Geniş ekranda sayfa, TV arayüzünün kendi dosyalarını kullanır. Yalnızca bu listedekiler verilir; içlerinde kişisel bir şey yok, anahtar istenmez. */
var WEB = { 'genis.js': 'web/genis.js', 'genis.css': 'web/genis.css', 'latin.woff2': 'fonts/bricolage-grotesque-latin-wght-normal.woff2', 'latin-ext.woff2': 'fonts/bricolage-grotesque-latin-ext-wght-normal.woff2' };
['lang', 'util', 'icons', 'weather', 'sky', 'nevzat', 'splash', 'cat'].forEach(function (n) { WEB[n + '.js'] = 'js/' + n + '.js'; });
var TYPES = { js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', woff2: 'font/woff2' };

function buf(data, enc) {
  // Node 4.4.3'te Buffer.from metin kabul etmiyor.
  return (Buffer.from && Buffer.from !== Uint8Array.from) ? Buffer.from(data, enc) : new Buffer(data, enc);
}

function noop() {}

/* Metinler burada İngilizce durur, lang.js çevirir. */
function say(lang, text, vars) {
  var s = (LANG[lang] && LANG[lang][text]) || text;
  return vars ? s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] === undefined ? m : vars[k]; }) : s;
}
function fold(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0131/g, 'i'); }

/* Linkin sitesi TV'de yüklü bir uygulamanın mı? Adından anlaşılır: disneyplus.com = Disney+, tv.apple.com = Apple TV */
function siteOf(host, apps) {
  var words = host.split('.').slice(0, -1).filter(function (w) { return w !== 'www'; });
  return (apps || []).filter(function (a) {
    var n = fold(a.name).replace(/\+/g, ' plus ').split(/[^a-z0-9]+/).filter(Boolean), one = n.join('');
    return one.length > 2 && (words.indexOf(one) >= 0 || (n.length > 1 && n.every(function (w) { return words.indexOf(w) >= 0; })));
  })[0] || null;
}

/* ---------- Link tanıma ---------- */

function extractUrl(text) {
  text = String(text || '').trim();
  var m = text.match(/https?:\/\/[^\s<>"']+/i);
  if (m) return m[0].replace(/[),.;!\]]+$/, '');
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+([\/?#][^\s]*)?$/i.test(text)) return 'https://' + text;
  return null;
}

function seconds(t) {
  if (!t) return 0;
  if (/^\d+s?$/.test(t)) return parseInt(t, 10);
  var m = String(t).match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  return m ? (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + (+(m[3] || 0)) : 0;
}

function hostIs(host, domain) {
  return host === domain || host.slice(-(domain.length + 1)) === '.' + domain;
}

function classify(text, apps) {
  var raw = String(text || '').trim();
  if (!raw) return null;
  var link = extractUrl(raw);
  if (!link) {
    return { kind: 'search', title: raw.slice(0, 120), url: 'https://www.google.com/search?q=' + encodeURIComponent(raw.slice(0, 300)) };
  }
  var u = url.parse(link, true);
  var host = (u.hostname || '').toLowerCase();
  var p = u.pathname || '/';
  if (!host) return null;

  if (hostIs(host, 'youtu.be') || hostIs(host, 'youtube.com')) {
    var id = null;
    var m;
    if (hostIs(host, 'youtu.be')) id = p.split('/')[1];
    else if (u.query.v) id = u.query.v;
    else if ((m = p.match(/^\/(?:shorts|live|embed|v)\/([^\/]+)/))) id = m[1];
    if (id && !/^[\w-]{6,20}$/.test(id)) id = null;
    var list = /^[\w-]{10,60}$/.test(u.query.list || '') ? u.query.list : null;
    if (id || list) return { kind: 'youtube', url: link, id: id, list: list, t: seconds(u.query.t || u.query.start) };
    return { kind: 'web', url: link };
  }
  if (/\.m3u$/i.test(p) || (/\/get\.php$/i.test(p) && u.query.username)) return { kind: 'playlist', url: link };
  if (/\.(m3u8|mp4|m4v|mkv|mov|webm|avi|ts|mpd)$/i.test(p)) return { kind: 'video', url: link };
  var app = siteOf(host, apps);
  return app ? { kind: 'app', app: app, url: link } : { kind: 'web', url: link };
}

/* ---------- Kalıcı kayıt ---------- */

function Store(file) {
  this.file = file || null;
  this.data = { remoteToken: null, playlist: null, links: [], devices: [] };
  if (!this.file) this.file = Store.findFile();
  try {
    var saved = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    for (var k in saved) this.data[k] = saved[k];
  } catch (e) { /* ilk açılış */ }
  if (!Array.isArray(this.data.devices)) this.data.devices = [];
}
Store.findFile = function () {
  var dirs = [path.join(__dirname, '..', '..', '..', 'data'), '/home/owner/share', os.tmpdir()];
  for (var i = 0; i < dirs.length; i++) {
    try {
      var probe = path.join(dirs[i], '.superapp-test');
      fs.writeFileSync(probe, '1');
      fs.unlinkSync(probe);
      return path.join(dirs[i], 'superapp.json');
    } catch (e) { /* sıradakini dene */ }
  }
  return null;
};
Store.prototype.save = function () {
  if (!this.file) return;
  try { fs.writeFileSync(this.file, JSON.stringify(this.data)); } catch (e) { console.log('Kayıt yazılamadı: ' + e.message); }
};

/* ---------- Eşleşmiş cihazlar ----------
 * Her telefon ve bilgisayarın kendi anahtarı var; TV yalnızca özetini saklar, biri silinince ötekiler çalışmaya devam eder.
 * Yeni cihaz, TV ekranında çıkan kodu yazarak anahtar alır: kodu görmek için odada olmak gerekir. */
var CODE_LIFE = 3 * 60000;   // kod bu kadar geçerli
var CODE_TRIES = 5;          // bu kadar yanlıştan sonra kod geçersiz olur
var CODE_LOCK = 10 * 60000;  // ve bu süre ağdan yeni kod istenemez
var CODE_QUIET = 5 * 60000;  // TV'de kod kapatıldıysa da bir süre istenemez
var SEEN_STEP = 10 * 60000;  // "son kullanım" bundan sık yazılmaz: her tuşta dosyaya yazılmasın

function Pairs(service, opts) {
  opts = opts || {};
  this.s = service;
  this.now = opts.now || Date.now;
  this.code = null;  // { value, until }
  this.wrong = 0;    // yanlış denemeler; yeni kod istemek sıfırlamaz, yoksa her kodda baştan denenirdi
  this.wrongAt = 0;
  this.shut = 0;     // bu ana kadar ağdan kod istenemez
  this.adopt();
}
/* 1.6 ve öncesinde herkesin anahtarı aynıydı. O anahtar listede silinebilir tek bir satır olur: yalnızca link gönderir
 * (iPhone kestirmesi bozulmasın) ve telefon sayfası onunla kendi anahtarını alır. */
Pairs.prototype.adopt = function () {
  var data = this.s.store.data, key = data.token;
  if (!key) return;
  data.devices = data.devices.filter(function (d) { return !d.old; }).concat({ id: crypto.randomBytes(6).toString('hex'), name: '', hash: Pairs.hash(key), added: this.now(), seen: 0, old: true });
  delete data.token;
  this.s.store.save();
};
/* Ad TV ekranında görünür: satır sonu, görünmez ve yazı yönünü çeviren karakterler atılır. */
Pairs.clean = function (name) { return String(name || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40); };
Pairs.hash = function (key) { return crypto.createHash('sha256').update(String(key), 'utf8').digest('hex'); };
Pairs.prototype.all = function () { return this.s.store.data.devices; };
Pairs.prototype.list = function () { return this.all().map(function (d) { return { id: d.id, name: d.name, added: d.added, seen: d.seen, old: !!d.old }; }); };
Pairs.prototype.find = function (key) {
  if (!key) return null;
  var h = Pairs.hash(key), t = this.now(), d = this.all().filter(function (x) { return x.hash === h; })[0];
  if (!d) return null;
  if (t - d.seen > SEEN_STEP) { d.seen = t; this.changed(); }
  return d;
};
Pairs.prototype.changed = function (fresh) {
  this.s.store.save();
  this.s.emit('devices', { list: this.list(), fresh: fresh || null });
};
/* Yeni anahtar yalnızca burada, bir kez görünür. */
Pairs.prototype.add = function (name) {
  var key = crypto.randomBytes(16).toString('hex'), t = this.now(), l = this.all(), n = 1, base = name;
  function taken(x) { return l.some(function (d) { return d.name === x; }); }
  while (taken(name)) name = base + ' ' + (++n);
  l.push({ id: crypto.randomBytes(6).toString('hex'), name: name, hash: Pairs.hash(key), added: t, seen: t });
  this.changed(name);
  return key;
};
/* Eski ortak link de kapanır: silinen cihaz onu biliyorsa kodsuz geri dönerdi. */
Pairs.prototype.remove = function (id) {
  if (!this.all().some(function (d) { return d.id === id; })) return;
  this.s.store.data.devices = this.all().filter(function (d) { return d.id !== id && !d.old; });
  this.changed();
};
Pairs.prototype.live = function () { return this.code && this.code.until > this.now() ? this.code : null; };
Pairs.prototype.card = function () { var c = this.live(); return c ? { value: c.value, left: c.until - this.now() } : null; };
/* Kod TV'den istenirse (own) bekleme kalkar: ağdaki biri kilitleyip ev sahibini dışarıda bırakamaz. */
Pairs.prototype.show = function (own) {
  if (own) this.shut = this.wrong = 0;
  else if (this.shut > this.now()) return false;
  if (!this.live() || own) this.code = { value: String(crypto.randomBytes(4).readUInt32BE(0) % 1000000 + 1000000).slice(1), until: this.now() + CODE_LIFE };
  this.s.emit('code', this.card());
  return true;
};
Pairs.prototype.drop = function (wait) {
  this.code = null;
  if (wait) this.shut = this.now() + wait;
  this.s.emit('code', null);
};
/* 'ok' | 'wrong' | 'expired' | 'locked' */
Pairs.prototype.enter = function (value) {
  var c = this.live(), t = this.now();
  if (!c) return this.shut > t ? 'locked' : 'expired';
  if (String(value || '').replace(/\s/g, '') === c.value) { this.wrong = 0; this.drop(); return 'ok'; }
  if (t - this.wrongAt > CODE_LOCK) this.wrong = 0;
  this.wrongAt = t;
  if (++this.wrong < CODE_TRIES) return 'wrong';
  this.wrong = 0;
  this.drop(CODE_LOCK);
  return 'locked';
};

/* ---------- TV kumanda bağlantısı (port 8002, en küçük WebSocket istemcisi) ---------- */

function Remote(host, store) {
  this.host = host;
  this.store = store;
  this.sock = null;
  this.ready = false;
  this.denied = false;
  this.mute = false; // TV hiç sormadan reddediyor
  this.queue = [];
  this.idle = null;
}
Remote.prototype.connect = function () {
  if (this.sock) return;
  var self = this;
  var name = buf('NvzTV').toString('base64');
  var p = '/api/v2/channels/samsung.remote.control?name=' + encodeURIComponent(name);
  if (this.store.data.remoteToken) p += '&token=' + this.store.data.remoteToken;
  this.denied = false;
  // TV kendi imzaladığı bir sertifika kullanıyor; bağlantı ev ağının dışına çıkmıyor.
  var sock = tls.connect({ host: this.host, port: 8002, rejectUnauthorized: false });
  this.sock = sock;
  var head = '';
  var open = false;
  var pending = buf('');
  sock.on('secureConnect', function () {
    sock.write('GET ' + p + ' HTTP/1.1\r\nHost: ' + self.host + ':8002\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
      'Sec-WebSocket-Key: ' + crypto.randomBytes(16).toString('base64') + '\r\nSec-WebSocket-Version: 13\r\n\r\n');
  });
  sock.on('data', function (chunk) {
    if (!open) {
      head += chunk.toString('binary');
      var end = head.indexOf('\r\n\r\n');
      if (end < 0) return;
      if (!/^HTTP\/1\.1 101/.test(head)) { sock.destroy(); return; }
      open = true; self.opened = Date.now();
      chunk = buf(head.slice(end + 4), 'binary');
    }
    pending = Buffer.concat([pending, chunk]);
    pending = readFrames(pending, function (op, payload) {
      if (op === 1) self.onMessage(payload.toString('utf8'));
      else if (op === 9) sock.write(frame(10, payload));
      else if (op === 8) sock.end();
    });
  });
  sock.on('error', noop);
  sock.on('close', function () {
    if (self.sock === sock) { self.sock = null; self.ready = false; }
  });
};
Remote.prototype.onMessage = function (text) {
  var m;
  try { m = JSON.parse(text); } catch (e) { return; }
  if (m.event === 'ms.channel.connect') {
    if (m.data && m.data.token) { this.store.data.remoteToken = String(m.data.token); this.store.save(); }
    this.ready = true; this.mute = false;
    var q = this.queue;
    this.queue = [];
    for (var i = 0; i < q.length; i++) this.write(q[i]);
  } else if (m.event === 'ms.channel.unauthorized' || m.event === 'ms.channel.timeOut') {
    // Sormadan, hemen gelen ret kişinin yanıtı değildir: 2022 model TV kendi içinden gelen kumandayı hiç kabul etmiyor
    // (0,1 sn'de timeOut; başka adla, TV'nin ev ağı adresiyle ve izinli bir anahtarla da denendi).
    this.mute = !this.store.data.remoteToken && Date.now() - (this.opened || 0) < 1200;
    this.store.data.remoteToken = null;
    this.denied = true;
    this.queue = [];
    this.store.save();
    if (this.sock) this.sock.end();
  }
};
Remote.prototype.write = function (msg) {
  var self = this;
  this.sock.write(frame(1, buf(JSON.stringify(msg))));
  clearTimeout(this.idle);
  this.idle = setTimeout(function () { if (self.sock) self.sock.end(); }, 5 * 60 * 1000);
};
Remote.prototype.send = function (msgs, done) {
  var self = this;
  var i;
  if (this.ready && this.sock) {
    for (i = 0; i < msgs.length; i++) this.write(msgs[i]);
    return done('ok');
  }
  for (i = 0; i < msgs.length; i++) this.queue.push(msgs[i]);
  if (this.queue.length > 20) this.queue = this.queue.slice(-20);
  this.connect();
  var waited = 0;
  var timer = setInterval(function () {
    waited += 100;
    if (self.ready) { clearInterval(timer); done('ok'); }
    else if (self.denied) { clearInterval(timer); done('denied'); }
    else if (!self.sock) { clearInterval(timer); self.queue = []; done('offline'); }
    else if (waited >= 2500) { clearInterval(timer); done('ask'); }
  }, 100);
};
Remote.prototype.close = function () {
  clearTimeout(this.idle);
  if (this.sock) this.sock.destroy();
};

function frame(op, payload) {
  var len = payload.length;
  var head;
  if (len < 126) { head = buf([0x80 | op, 0x80 | len]); }
  else if (len < 65536) { head = buf([0x80 | op, 0x80 | 126, len >> 8, len & 255]); }
  else { head = buf([0x80 | op, 0x80 | 127, 0, 0, 0, 0, (len >>> 24) & 255, (len >>> 16) & 255, (len >>> 8) & 255, len & 255]); }
  var mask = crypto.randomBytes(4);
  var body = buf(payload);
  for (var i = 0; i < body.length; i++) body[i] ^= mask[i % 4];
  return Buffer.concat([head, mask, body]);
}

function readFrames(data, onFrame) {
  for (;;) {
    if (data.length < 2) return data;
    var op = data[0] & 15;
    var masked = (data[1] & 128) !== 0;
    var len = data[1] & 127;
    var at = 2;
    if (len === 126) { if (data.length < 4) return data; len = data.readUInt16BE(2); at = 4; }
    else if (len === 127) { if (data.length < 10) return data; len = data.readUInt32BE(6); at = 10; }
    var mask = null;
    if (masked) { if (data.length < at + 4) return data; mask = data.slice(at, at + 4); at += 4; }
    if (data.length < at + len) return data;
    var payload = buf(data.slice(at, at + len));
    if (mask) for (var i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
    data = data.slice(at + len);
    onFrame(op, payload);
  }
}

function remoteKey(key, how) {
  return { method: 'ms.remote.control', params: { Cmd: how || 'Click', DataOfCmd: key, Option: 'false', TypeOfRemote: 'SendRemoteKey' } };
}

/* ---------- Home tuşu ----------
 * Samsung bu tuşu uygulamalara vermiyor. NvzTV'nin ekranı arkadayken de çalışıyor ve öndeki uygulamayı bildiriyor
 * (/ui/front; servis bunu TV'ye kendisi soramıyor). Samsung ana ekranı öne geldiyse Home'a basılmıştır, NvzTV açılır. Samsung ekranında yalnızca kullanıcı kendi kutusundan geçtiyse kalınır.
 * Ekran susarsa (TV belleği boşaltmak için kapattıysa) ikinci yol: NvzTV arkadayken öne başka bir şey gelince TV, NvzTV sürecinin önem
 * puanını artırıyor (200, 300, 330...). Puan arttı ve bilinen hiçbir uygulama ekranda değilse ana ekran açılmıştır. */
var HOME_APPS = ['com.samsung.tv.csfs'];
function HomeKey(service, opts) {
  opts = opts || {};
  this.s = service;
  this.front = opts.front || function () { return service.front && Date.now() - service.front.at < 2500 ? service.front.id : null; };
  this.score = opts.score || ownScore(APP_ID);
  this.seen = opts.seen || function (done) { service.onScreen(done); };
  this.open = opts.open || function () { service.comeHome(); };
  this.now = opts.now || Date.now;
  this.wait = opts.wait || setTimeout;
  this.id = null;        // en son öndeki uygulama
  this.next = 0;         // NvzTV'yi bu andan önce yeniden açma
  this.last = null;      // son puan
  this.at = 0;           // son bakış
  this.own = 0;          // NvzTV'nin açtığı uygulamayı bu ana kadar bekle
  this.calm = 0;         // bu ana kadar değişiklikleri sayma
  this.source = 0;       // son HDMI değişikliği
  this.stay = false;     // kullanıcı Samsung ekranına geçiyor
  this.rest = false;     // Samsung ekranında, isteyerek
  this.busy = false;
  this.log = [];         // son kararlar; /ui/home-log ile yalnızca TV'nin içinden okunur
}
HomeKey.prototype.note = function (m) { this.log.push(new Date().toISOString().slice(11, 19) + ' ' + m); if (this.log.length > 60) this.log.shift(); };
HomeKey.prototype.expect = function (stay) { this.own = this.now() + 10000; this.stay = !!stay; };
HomeKey.prototype.tick = function () {
  var t = this.now(), id = this.front();
  if (id) return this.look(id, t);
  var gap = t - this.at, was = this.last, score = this.score();
  this.at = t;
  if (this.s.ui.visible) { this.last = 0; this.rest = false; this.id = null; return; }
  this.last = score;
  if (score === null || score === was) return;
  this.note(was + '>' + score + (gap > 3000 ? ' uyku' : t < this.own ? ' kendi' : t < this.calm ? ' sakin' : ''));
  if (was === null || gap > 3000 || score < was) return; // TV uykudan yeni kalktı ya da NvzTV öne geliyor (puan düşer)
  if (t < this.own) { this.own = 0; this.calm = t + 2500; this.rest = this.stay; this.stay = false; return; }
  if (t < this.calm || this.busy || this.s.store.data.home === false) return;
  this.judge(t);
};
HomeKey.prototype.look = function (id, t) {
  if (id !== this.id) {
    this.id = id;
    this.rest = HOME_APPS.indexOf(id) >= 0 && this.stay && t < this.own;
    if (this.rest || id !== APP_ID) this.stay = false;
    this.next = 0;
    this.note('önde ' + id + (this.rest ? ' isteyerek' : ''));
  }
  if (HOME_APPS.indexOf(id) < 0 || this.rest || t < this.next || this.s.store.data.home === false) return;
  this.next = t + 4000; // açılmadıysa yeniden dene
  this.open();
};
HomeKey.prototype.judge = function (t) {
  var self = this;
  this.busy = true;
  // Açılmakta olan bir uygulama bir an geç bildirilebilir: iki bakışta da kimse yoksa ana ekrandır.
  this.seen(function (one) {
    if (one !== 'none') return decide(one);
    self.wait(function () { self.seen(decide); }, 350);
  });
  function decide(state) { // 'app' | 'none' | 'off'
    self.busy = false;
    self.note('ekranda ' + state + (self.rest ? ' isteyerek' : ''));
    if (state === 'app') { self.rest = false; return; }
    if (state !== 'none' || self.s.ui.visible || self.rest || t - self.source < 15000 || self.now() < self.next) return;
    self.next = self.now() + 3000;
    self.open();
  }
};
/* Yalnızca kendi uygulamamızın sürecini okur; başka uygulamalara bakmaz. */
function ownScore(app) {
  var pid = 0, tried = 0;
  function read(p, f) { try { return fs.readFileSync('/proc/' + p + '/' + f, 'utf8'); } catch (e) { return ''; } }
  function find() {
    if (Date.now() - tried < 3000) return 0;
    tried = Date.now();
    var all = [];
    try { all = fs.readdirSync('/proc'); } catch (e) { return 0; }
    for (var i = 0; i < all.length; i++) if (/^\d+$/.test(all[i]) && read(all[i], 'cmdline').indexOf('/' + app) >= 0) return all[i];
    return 0;
  }
  return function () {
    var v = pid ? read(pid, 'oom_score_adj') : '';
    if (!v) { pid = find(); v = pid ? read(pid, 'oom_score_adj') : ''; }
    return v ? parseInt(v, 10) : null;
  };
}

/* ---------- Servis ---------- */

function Service(opts) {
  opts = opts || {};
  this.tvHost = opts.tvHost || '127.0.0.1';
  this.port = opts.port === undefined ? PORT : opts.port;
  this.bind = opts.bind || '0.0.0.0'; // telefon ev ağından ulaşabilsin
  this.dialPort = opts.dialPort || 8080;
  this.apiPort = opts.apiPort || 8001;
  this.tizen = opts.tizen || (typeof tizen !== 'undefined' ? tizen : null);
  this.phonePage = opts.phonePage || require('./phone-page.js');
  this.staticHandler = opts.staticHandler || null; // yalnızca bilgisayarda geliştirme için
  this.store = new Store(opts.file);
  this.remote = opts.remote || new Remote(this.tvHost, this.store);
  this.clients = [];
  this.ui = { visible: false, playing: null };
  this.pending = [];
  this.server = null;
  this.pairs = new Pairs(this, opts.pairs);
  this.home = new HomeKey(this, opts.home);
  this.watchHome = !!this.tizen;
  this.dns = this.tizen || opts.mdns ? new Mdns({ ips: function () { return this.ips(); }.bind(this), change: function () { this.emit('host', this.host()); }.bind(this), socket: opts.mdns }) : null;
}

Service.prototype.start = function (done) {
  var self = this;
  done = done || noop;
  var tries = 0;
  this.server = http.createServer(function (req, res) {
    try { self.handle(req, res); } catch (e) {
      console.log('İstek hatası: ' + (e && e.stack));
      try { self.json(res, 500, { ok: false, message: self.t('Something went wrong on the TV.') }); } catch (e2) { /* yanıt başlamış */ }
    }
  });
  this.server.on('error', function (e) {
    // Eski kopya kapanırken port kısa süre dolu kalabilir; telefondaki adres sabit kalsın diye aynı portta bekle.
    if (e.code === 'EADDRINUSE' && tries++ < 10) return setTimeout(listen, 700);
    done(e);
  });
  function listen() { self.server.listen(self.port, self.bind); }
  this.server.on('listening', function () { self.port = self.server.address().port; done(null, self); });
  listen();
  if (this.watchHome) {
    this.homeTimer = setInterval(function () { self.home.tick(); }, 250);
    try { this.tizen.systeminfo.addPropertyValueChangeListener('VIDEOSOURCE', function () { self.home.source = Date.now(); }); } catch (e) { /* bildirmiyorsa olsun */ }
  }
  if (this.dns) this.dns.start();
  this.sleepTimer = setInterval(function () { self.sleepTick(); }, 2000);
  this.beat = setInterval(function () {
    for (var i = 0; i < self.clients.length; i++) self.clients[i].write(': .\n\n');
  }, 20000);
};

Service.prototype.stop = function () {
  clearInterval(this.beat);
  clearInterval(this.homeTimer);
  clearInterval(this.sleepTimer);
  if (this.dns) this.dns.stop();
  this.remote.close();
  for (var q in this.asks || {}) this.asks[q].end({ message: this.t('The service on the TV is closing.') });
  for (var i = 0; i < this.clients.length; i++) this.clients[i].end();
  this.clients = [];
  if (this.server) this.server.close();
};

Service.prototype.t = function (text, vars) { return say(this.store.data.lang, text, vars); };

Service.prototype.ips = function () {
  var out = [];
  var all = os.networkInterfaces();
  for (var name in all) {
    for (var i = 0; i < all[name].length; i++) {
      var a = all[name][i];
      if ((a.family === 'IPv4' || a.family === 4) && !a.internal && a.address.indexOf('169.254.') !== 0) out.push(a.address);
    }
  }
  return out;
};

/* Bilgisayara yazılacak ad: nevzat.local:8787. Ağda duyurulamadıysa boş, ekranda IP adresi kalır. Sondaki sayı gerekli: TV 80 numaralı kapıyı uygulamaya açtırmıyor (EACCES, denendi). */
Service.prototype.host = function () { return this.dns && this.dns.name ? this.dns.name + ':' + this.port : ''; };

Service.prototype.json = function (res, code, data) {
  var body = buf(JSON.stringify(data));
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': body.length, 'Cache-Control': 'no-store' });
  res.end(body);
};

Service.prototype.emit = function (event, data) {
  for (var i = 0; i < this.clients.length; i++) this.clients[i].write('event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n');
};

Service.prototype.hello = function () {
  return { port: this.port, devices: this.pairs.list(), code: this.pairs.card(), ips: this.ips(), host: this.host(), playlist: this.store.data.playlist, place: this.store.data.place || null, links: this.store.data.links, sleep: this.store.data.sleep || 0, paired: !!this.store.data.remoteToken };
};

/* Kendi alan adını sonradan TV'nin adresine çeviren bir site (DNS rebinding) tarayıcıya sayfanın kendisi gibi görünür. Buraya yalnızca sayıyla ya da
 * ev içi bir adla gelinir; internetteki bir ad Host'ta hep noktalı durur. */
function homeHost(req) { return /^(([^.:\[\]]+(\.(local|lan|home))?)|(\d{1,3}\.){3}\d{1,3}|\[[\da-f:.]+\])(:\d+)?$/i.test(req.headers.host || ''); }

Service.prototype.handle = function (req, res) {
  var self = this;
  var u = url.parse(req.url, true);
  var p = u.pathname;

  if (p.indexOf('/ui/') === 0) return this.handleUi(req, res, p);
  if ((p === '/icon.png' || p === '/favicon.ico' || p.indexOf('/apple-touch-icon') === 0) && req.method === 'GET') {
    return fs.readFile(path.join(__dirname, '..', 'icon-phone.png'), function (err, data) {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': data.length, 'Cache-Control': 'max-age=86400' });
      res.end(data);
    });
  }
  if (p.indexOf('/web/') === 0 && req.method === 'GET' && Object.prototype.hasOwnProperty.call(WEB, p.slice(5))) {
    return fs.readFile(path.join(__dirname, '..', WEB[p.slice(5)]), function (err, data) {
      if (err) { res.writeHead(404); return res.end(); }
      // Adresteki özet dosyalar değişince değişir (build.js); özetsiz istek saklanmaz
      res.writeHead(200, { 'Content-Type': TYPES[p.split('.').pop()], 'Content-Length': data.length, 'Cache-Control': u.query.v || /woff2$/.test(p) ? 'max-age=2592000' : 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      res.end(data);
    });
  }
  if (p === '/' && req.method === 'GET') {
    var page = buf(this.phonePage[this.store.data.lang] || this.phonePage.en);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': page.length, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    return res.end(page);
  }
  if (p === '/pair' || p === '/pair/code' || p === '/pair/old') return this.handlePair(req, res, p);
  if (this.staticHandler && this.staticHandler(req, res, p)) return;
  if (p !== '/send' && p.indexOf('/api/') !== 0) return this.json(res, 404, { ok: false, message: this.t('There is no such page.') });

  readBody(req, function (err, body) {
    if (err) return self.json(res, 413, { ok: false, message: self.t('The file is too large (5 MB at most).') });
    var type = String(req.headers['content-type'] || '');
    var data = {};
    if (p !== '/api/subtitle' && body.length) {
      var text = body.toString('utf8');
      if (type.indexOf('json') >= 0) { try { data = JSON.parse(text) || {}; } catch (e) { data = {}; } }
      else if (type.indexOf('x-www-form-urlencoded') >= 0) data = qs.parse(text);
      else data = { u: text };
    }
    // Anahtar olmadan kimse (kötü niyetli bir web sitesi dahil) TV'ye bir şey gönderemez.
    var who = self.pairs.find(String(u.query.k || data.k || ''));
    if (!who || (who.old && p !== '/send')) return self.json(res, 403, { ok: false, code: 'key', message: self.t('This device is not paired with the TV. Enter the code from the TV screen once.') });
    if (p === '/send' && u.query.u) u.query.u = rawTail(req.url) || u.query.u;
    self.route(p, req.method, u.query, data, body, res);
  });
};

/* Eşleştirme: anahtarsız gelinebilen tek yer. /pair/code kodu TV ekranında gösterir, /pair kodu, /pair/old önceki sürümün anahtarını alıp yeni anahtar verir. */
Service.prototype.handlePair = function (req, res, p) {
  var self = this, origin = req.headers.origin;
  if (req.method !== 'POST') return this.json(res, 405, { ok: false, message: this.t('This address only accepts POST.') });
  // Evdeki bir tarayıcıda açılan başka bir site TV'de kod açtıramasın, kod deneyemesin: JSON türü, izin vermediğimiz bir ön soru gerektirir.
  if (!homeHost(req) || (origin && origin !== 'http://' + req.headers.host) || !/^application\/json/i.test(req.headers['content-type'] || '')) return this.json(res, 403, { ok: false });
  readBody(req, function (err, body) {
    if (err) return self.json(res, 413, { ok: false });
    var data = {}, pairs = self.pairs, was;
    try { data = JSON.parse(body.toString('utf8')) || {}; } catch (e) { /* boş */ }
    function no(status, code, message) { self.json(res, status, { ok: false, code: code, message: message }); }
    function locked() { no(429, 'locked', self.t('New codes are paused for {n} min. To get one now, open Phone on the TV and choose “Show a code”.', { n: Math.max(1, Math.ceil((pairs.shut - pairs.now()) / 60000)) })); }
    if (p === '/pair/code') {
      if (!self.clients.length || !self.ui.visible) return no(200, 'closed', self.t('The code appears in NvzTV. Open NvzTV on the TV, then try again.'));
      if (!pairs.show()) return locked();
      return self.json(res, 200, { ok: true, message: '' });
    }
    function yes() { self.json(res, 200, { ok: true, key: pairs.add(Pairs.clean(data.name) || self.t('Unnamed device')), message: self.t('This device is paired.') }); }
    if (p === '/pair/old') {
      was = pairs.find(data.key);
      return was && was.old ? yes() : no(403, 'old', self.t('This device is not paired with the TV. Enter the code from the TV screen once.'));
    }
    var state = pairs.enter(data.code);
    if (state === 'locked') return locked();
    if (state === 'expired') return no(403, state, self.t('This code is no longer valid. Get a new one.'));
    if (state === 'wrong') return no(403, state, self.t('That is not the code on the TV. Tries left: {n}', { n: CODE_TRIES - pairs.wrong }));
    yes();
  });
};

Service.prototype.route = function (p, method, query, data, body, res) {
  var self = this;
  function reply(ok, message, extra) {
    var out = extra || {};
    out.ok = ok;
    out.message = message;
    self.json(res, 200, out);
  }
  var here = this.clients.length > 0 && this.ui.visible;
  function remoteReply(state) { reply(state === 'ok', state === 'ok' ? '' : self.why(state), state === 'ok' ? {} : { code: state }); }

  if (p === '/send') return this.open(String(query.u || data.u || data.url || data.text || ''), reply);

  if (p === '/api/state') {
    var on = this.ui.playing;
    if (on) on = Object.assign({}, on, { age: Date.now() - this.ui.at }); // sayfa süreyi kendi saatine bakmadan ilerletsin
    return this.json(res, 200, { ok: true, open: !!this.clients.length, spot: this.store.data.place || null, apps: this.store.data.apps || [], links: this.store.data.links, playing: on, visible: this.ui.visible, playlist: this.store.data.playlist ? this.store.data.playlist.name : null, place: this.store.data.place ? this.store.data.place.name : null, cc: this.store.data.place ? this.store.data.place.cc || null : null });
  }
  if (method !== 'POST') return this.json(res, 405, { ok: false, message: this.t('This address only accepts POST.') });

  if (p === '/api/playlist') {
    var pl = makePlaylist(data);
    if (!pl) return reply(false, self.t('A list address, or a server with username and password, is needed.'));
    this.setPlaylist(pl);
    return reply(true, self.t('The list was added to the TV.'));
  }
  if (p === '/api/place') {
    var place = makePlace(data);
    if (!place) return reply(false, self.t('That place was not understood. Tap one from the list.'));
    this.store.data.place = place;
    this.store.save();
    this.emit('place', place);
    return reply(true, self.t('The weather is now for {place}.', { place: place.name }));
  }
  if (p === '/api/subtitle') {
    if (!body.length) return reply(false, self.t('The file is empty.'));
    if (!this.clients.length || !this.ui.playing) return reply(false, self.t('Open a movie or series in NvzTV on the TV first, then send the subtitles.'));
    this.emit('subtitle', { name: String(query.name || self.t('Subtitles')).slice(0, 120), data: body.toString('base64') });
    return reply(true, self.t('The subtitles are on.'));
  }
  if (p === '/api/tv') return this.ask(data, reply);
  if (p === '/api/wake') return this.launch(APP_ID, function (ok) { reply(!!ok, self.t(ok ? 'Opening NvzTV.' : 'NvzTV could not be opened. Open it on the TV yourself.')); });
  if (p === '/api/app') {
    var app = (this.store.data.apps || []).filter(function (a) { return a.id === data.id; })[0] || (data.id === BROWSER ? { id: BROWSER, name: self.t('The browser') } : null);
    if (!app) return reply(false, self.t('That app is no longer on the TV.'));
    return this.launch(app.id, function (ok) { reply(!!ok, self.t(ok ? 'Opening {name}.' : '{name} could not be opened. Is it installed on the TV?', { name: app.name })); });
  }
  if (p === '/api/cmd') {
    if (!this.clients.length) return reply(false, self.t('NvzTV is not open on the TV.'));
    this.emit('cmd', data);
    return reply(true, '');
  }
  if (p === '/api/key') {
    var key = Object.prototype.hasOwnProperty.call(KEYS, data.key) ? KEYS[data.key] : null;
    if (!key) return reply(false, self.t('Unknown key.'));
    if (data.key === 'home') { // Ana sayfa her yerden NvzTV'dir
      if (here) { this.emit('home', {}); return reply(true, ''); }
      return this.launch(APP_ID, function (ok) { reply(!!ok, ok ? '' : self.t('NvzTV could not be opened. Open it on the TV yourself.')); });
    }
    if (here && OWN[data.key]) { this.emit('key', { code: OWN[data.key] }); return reply(true, ''); }
    if (this.clients.length && /^(volup|voldown|mute)$/.test(data.key)) { this.emit('volume', { key: data.key }); return reply(true, ''); }
    return this.remote.send([remoteKey(key)], function (state) {
      if (state === 'denied' && self.remote.mute && OWN[data.key]) return reply(false, self.t('Another app is open on the TV, and this TV lets only its own remote control it. The Home key here brings NvzTV back.'), { code: state });
      remoteReply(state);
    });
  }
  if (p === '/api/text') {
    var text = String(data.text || '').slice(0, 2000);
    if (this.ui.visible && this.clients.length) { this.emit('text', { text: text, enter: !!data.enter }); return reply(true, ''); }
    var msgs = [{ method: 'ms.remote.control', params: { Cmd: buf(text).toString('base64'), DataOfCmd: 'base64', TypeOfRemote: 'SendInputString' } }];
    if (data.enter) msgs.push({ method: 'ms.remote.control', params: { TypeOfRemote: 'SendInputEnd' } });
    return this.remote.send(msgs, remoteReply);
  }
  if (p === '/api/mouse') {
    if (here) { this.swipe(data); return reply(true, ''); }
    var msg = data.click
      ? { method: 'ms.remote.control', params: { Cmd: 'LeftClick', TypeOfRemote: 'ProcessMouseDevice' } }
      : { method: 'ms.remote.control', params: { Cmd: 'Move', Position: { x: clamp(data.x), y: clamp(data.y), Time: '0' }, TypeOfRemote: 'ProcessMouseDevice' } };
    return this.remote.send([msg], remoteReply);
  }
  this.json(res, 404, { ok: false, message: this.t('There is no such command.') });
};

/* Dokunmatik alan NvzTV'de seçimi gezdirir: biriken yol bir adımı bulunca ok tuşu, dokunuş Tamam olur. */
Service.prototype.swipe = function (data) {
  var s = this.pad, now = Date.now(), i;
  if (data.click) { this.pad = null; return this.emit('key', { code: OWN.ok }); }
  if (!s || now - s.at > 500) s = this.pad = { x: 0, y: 0 };
  s.at = now; s.x += clamp(data.x); s.y += clamp(data.y);
  for (i = 0; i < 4; i++) {
    var side = Math.abs(s.x) >= Math.abs(s.y), way = side ? s.x : s.y;
    if (Math.abs(way) < SWIPE) return;
    this.emit('key', { code: side ? (way > 0 ? OWN.right : OWN.left) : (way > 0 ? OWN.down : OWN.up) });
    if (side) { s.x -= way > 0 ? SWIPE : -SWIPE; s.y = 0; } else { s.y -= way > 0 ? SWIPE : -SWIPE; s.x = 0; }
  }
};

/* Ekranda bilinen bir uygulama var mı? Biri bile görünürse hemen 'app', TV kapanıyorsa 'off', hiçbiri yoksa 'none'. */
Service.prototype.onScreen = function (done) {
  var self = this, over = false, left = 0;
  function end(state) { if (!over) { over = true; done(state); } }
  function ask(p, f) {
    left++;
    var once = false, fin = function () { if (once) return; once = true; if (!--left) end('none'); };
    var req = http.get({ host: self.tvHost, port: self.apiPort, path: '/api/v2/' + p, agent: false }, function (res) {
      readBody(res, function (err, body) { try { f(JSON.parse(body.toString('utf8'))); } catch (e) { /* yüklü değil */ } fin(); });
    });
    req.setTimeout(1500, function () { req.abort(); });
    req.on('error', fin);
  }
  ask('', function (d) { if (d.device && d.device.PowerState && d.device.PowerState !== 'on') end('off'); });
  (this.store.data.apps || []).forEach(function (a) { ask('applications/' + encodeURIComponent(a.id), function (d) { if (d.visible) end('app'); }); });
  // TV bazı uygulamaları bu kimlikle tanımıyor, YouTube gibi bazılarını da başka adla çalıştırıp "görünmüyor" diyor. En son önde görülen uygulamanın
  // kapandığını TV açıkça söylemedikçe o açık sayılır: filmin önüne geçilmez.
  var last = this.front && this.front.id;
  if (last && last !== APP_ID && HOME_APPS.indexOf(last) < 0) ask('applications/' + encodeURIComponent(last), function (d) { if (d.visible !== false) end('app'); });
};
/* Uygulama ekranı ile servis arası. Yalnızca TV'nin kendisinden, web sitelerinden değil. */
Service.prototype.handleUi = function (req, res, p) {
  var self = this;
  var addr = String(req.socket.remoteAddress || '');
  var local = addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
  var origin = req.headers.origin;
  var sameOrigin = origin && origin === 'http://' + req.headers.host;
  if (!local || !homeHost(req) || (origin && /^https?:/i.test(origin) && !sameOrigin)) return this.json(res, 403, { ok: false });
  if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  if (p === '/ui/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
    this.clients.push(res);
    res.write('event: hello\ndata: ' + JSON.stringify(this.hello()) + '\n\n');
    req.on('close', function () {
      var i = self.clients.indexOf(res);
      if (i >= 0) self.clients.splice(i, 1);
      if (!self.clients.length) self.ui = { visible: false, playing: null };
    });
    return;
  }
  if (p === '/ui/home-log') return this.json(res, 200, this.home.log);
  readBody(req, function (err, body) {
    var data = {};
    try { data = JSON.parse(body.toString('utf8')); } catch (e) { /* boş */ }
    if (p === '/ui/state') {
      self.ui = { visible: !!data.visible, playing: data.playing || null, at: Date.now() };
      if (/^[a-z]{2,3}$/.test(data.lang || '') && data.lang !== self.store.data.lang) { self.store.data.lang = data.lang; self.store.save(); }
      if (self.ui.visible) { self.front = null; self.flush(); }
      return self.json(res, 200, { ok: true, used: self.store.data.used || {} });
    } else if (p === '/ui/answer') {
      if (self.asks && self.asks[data.id]) self.asks[data.id].end(data.out || {});
    } else if (p === '/ui/playlist') {
      self.store.data.playlist = data.playlist || null;
      self.store.save();
    } else if (p === '/ui/place') {
      self.store.data.place = makePlace(data);
      self.store.save();
    } else if (p === '/ui/apps') { // TV'nin uygulama listesini yalnızca ekran okuyabiliyor
      self.store.data.apps = [].concat(data.apps || []).filter(function (a) { return a && a.id && a.name; }).slice(0, 80).map(function (a) { return { id: String(a.id).slice(0, 80), name: String(a.name).slice(0, 80) }; });
      self.store.save();
    } else if (p === '/ui/open') {
      return self.open(String(data.u || ''), function (ok, message) { self.json(res, 200, { ok: ok, message: message }); });
    } else if (p === '/ui/front') {
      self.front = { id: String(data.id || '').slice(0, 80), at: Date.now() };
      if (self.watchHome) self.home.tick();
    } else if (p === '/ui/expect') {
      self.home.expect(data.stay);
    } else if (p === '/ui/home') {
      self.store.data.home = !!data.on;
      self.store.save();
    } else if (p === '/ui/power') {
      return self.power(String(data.what || ''), function (ok, message) { self.json(res, 200, { ok: ok, message: message }); });
    } else if (p === '/ui/sleep') {
      return self.sleep(Number(data.min) || 0, function (ok, message) { self.json(res, 200, { ok: ok, message: message, at: self.store.data.sleep || 0 }); });
    } else if (p === '/ui/code') { // kodu gösteren de kapatan da TV'nin başındaki kişi
      if (data.show) self.pairs.show(true); else self.pairs.drop(CODE_QUIET);
    } else if (p === '/ui/unpair') {
      self.pairs.remove(String(data.id || ''));
    } else if (p === '/ui/clear-links') {
      self.store.data.links = [];
      self.store.save();
    }
    self.json(res, 200, { ok: true });
  });
};

/* Hava durumunun yeri: { name, lat, lon, cc: ülke kodu }. Geçersizse null. */
function makePlace(d) {
  var name = String((d && d.name) || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 40), lat = parseFloat(d && d.lat), lon = parseFloat(d && d.lon);
  if (!(name && lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180)) return null;
  var place = { name: name, lat: lat, lon: lon };
  if (/^[A-Z]{2}$/.test(d.cc || '')) place.cc = d.cc;
  return place;
}

Service.prototype.setPlaylist = function (pl) {
  this.store.data.playlist = pl;
  this.store.save();
  this.emit('playlist', pl);
};

/* Home'a basıldı: NvzTV öne gelir ve ana sayfasını gösterir. */
Service.prototype.comeHome = function () {
  if (this.clients.length && this.ui.visible) this.emit('home', {});
  else this.pending = [{ event: 'home', data: {}, at: Date.now() }];
  this.launch(APP_ID, noop);
};

/* ---------- Güç ve uyku ----------
 * Samsung kapatma işlevini uygulamalara vermiyor; TV'nin kumanda bağlantısından güç tuşu gönderilir. İlk kullanımda TV izin sorar. */
Service.prototype.why = function (state) {
  return this.t(state === 'ask' ? 'Choose “Allow” in the question on the TV screen.' : state === 'denied' ? this.remote.mute ? 'This TV does not accept remote keys from an app. Use the TV’s own remote for this.' : 'Permission was not given on the TV. Try again and choose “Allow” in the question on the TV screen.' : 'The TV’s remote control link cannot be reached.');
};
Service.prototype.told = function (state, reply, message) { reply(state === 'ok' || state === 'ask', state === 'ok' ? message : this.why(state)); };
Service.prototype.power = function (what, reply) {
  var self = this;
  if (what === 'relaunch') { // ekran kendini kapatır, sonra buradan yeniden açılır
    reply(true, '');
    var tries = 0, t = setInterval(function () {
      if (self.clients.length && ++tries < 20) return;
      clearInterval(t);
      setTimeout(function () { self.launch(APP_ID, noop); }, 600);
    }, 200);
    return;
  }
  if (what === 'off') return this.remote.send([remoteKey('KEY_POWER')], function (s) { self.told(s, reply, self.t('The TV is turning off.')); });
  if (what === 'restart') { // kumandadaki güç tuşunu basılı tutmak gibi
    return this.remote.send([remoteKey('KEY_POWER', 'Press')], function (s) {
      var waited = 0, t = setInterval(function () {
        if (!self.remote.ready && (waited += 250) < 30000) return;
        clearInterval(t);
        if (self.remote.ready) setTimeout(function () { self.remote.send([remoteKey('KEY_POWER', 'Release')], noop); }, 7000);
      }, 250);
      self.told(s, reply, self.t('The TV is restarting.'));
    });
  }
  reply(false, this.t('Unknown request.'));
};
/* Uyku: süre dolunca TV kapanır. Başka uygulama açıkken de işler. */
Service.prototype.sleep = function (min, reply) {
  var self = this;
  function set(at) { self.store.data.sleep = at; self.store.save(); self.warned = false; self.emit('sleep', { at: at }); }
  if (min <= 0) { set(0); return reply(true, self.t('The sleep timer is off.')); }
  this.remote.send([], function (s) { // izin sorusu kullanıcı TV başındayken çıksın
    if (s === 'ok' || s === 'ask') set(Date.now() + Math.min(min, 720) * 60000);
    self.told(s, reply, '');
  });
};
Service.prototype.sleepTick = function () {
  var self = this, at = this.store.data.sleep, left = at - Date.now();
  if (!at || left > 60000) return;
  if (left > 0) { if (!this.warned) { this.warned = true; this.emit('sleep-soon', {}); } return; }
  this.store.data.sleep = 0; this.store.save(); this.emit('sleep', { at: 0 });
  if (left < -90000) return; // TV bu arada kapanmış; güç tuşu onu açardı
  this.onScreen(function (state) { if (state !== 'off') self.remote.send([remoteKey('KEY_POWER')], noop); });
};

/* Açık olan ekrana iletir; ekran kapalıysa uygulamayı öne getirip bekletir. */
Service.prototype.toUi = function (event, data, done) {
  if (this.clients.length && this.ui.visible) { this.emit(event, data); return done(true); }
  this.pending = [{ event: event, data: data, at: Date.now() }];
  this.launch(APP_ID, done);
};
/* Telefonun film ve dizi soruları: liste TV ekranındaki uygulamada durur, servis soruyu ona iletir, yanıtını telefona verir. */
/* Bilgisayar sayfasının süzgeci: yalnızca bilinen alanlar, sınırlı boyda geçer. */
function sieve(f) {
  var out = {}, num = function (v) { return v === null || v === undefined || v === '' || !isFinite(Number(v)) ? null : Number(v); };
  if (f.text) out.text = String(f.text).slice(0, 80);
  ['yes', 'no', 'qs', 'who'].forEach(function (n) { if (Array.isArray(f[n]) && f[n].length) out[n] = f[n].slice(0, 30).map(function (x) { return String(x).slice(0, 80); }); });
  ['year', 'rating', 'length'].forEach(function (n) { var r = Array.isArray(f[n]) ? [num(f[n][0]), num(f[n][1])] : null; if (r && (r[0] !== null || r[1] !== null)) out[n] = r; });
  if (Number(f.days) > 0) out.days = Number(f.days);
  if (/^(new|half|done)$/.test(f.seen)) out.seen = f.seen;
  return out;
}
Service.prototype.ask = function (data, reply) {
  var self = this;
  if (!this.clients.length) return reply(false, self.t('NvzTV is not open on the TV.'), { code: 'closed' });
  this.asks = this.asks || {}; this.askNo = (this.askNo || 0) + 1;
  var id = String(this.askNo), q = { id: id, op: String(data.op || '') };
  ['kind', 'it', 'ep', 'cat', 'q', 'sort'].forEach(function (n) { if (data[n] !== undefined) q[n] = String(data[n]).slice(0, 200); });
  ['from', 'n'].forEach(function (n) { if (data[n] !== undefined) q[n] = Number(data[n]) || 0; });
  if (data.first) q.first = true;
  if (data.f && typeof data.f === 'object') q.f = sieve(data.f);
  function end(out) {
    var a = self.asks[id]; if (!a) return;
    clearTimeout(a.timer); delete self.asks[id];
    reply(!!out.ok, String(out.message || ''), out);
  }
  this.asks[id] = { end: end, timer: setTimeout(function () { end({ message: self.t('No answer from the TV. Try again in a moment.') }); }, this.askWait || 60000) };
  if (q.op !== 'play' && q.op !== 'open') return this.emit('ask', q);
  this.toUi('ask', q, function (ok) { if (!ok) end({ message: self.t('NvzTV could not come to the front. Open it on the TV yourself.') }); });
};
Service.prototype.flush = function () {
  var q = this.pending;
  this.pending = [];
  for (var i = 0; i < q.length; i++) if (Date.now() - q[i].at < 60000) this.emit(q[i].event, q[i].data);
};

Service.prototype.open = function (text, reply) {
  var self = this;
  var link = classify(text, this.store.data.apps);
  if (!link) return reply(false, this.t('I found no link to send.'));
  var item = { url: link.url, kind: link.kind, title: link.title || null, at: Date.now() };

  function finish(ok, message) {
    if (ok && link.kind !== 'playlist') {
      var links = self.store.data.links.filter(function (l) { return l.url !== item.url; });
      links.unshift(item);
      self.store.data.links = links.slice(0, MAX_LINKS);
      self.store.save();
      self.emit('links', self.store.data.links);
    }
    reply(ok, message, { kind: link.kind });
  }

  if (link.kind === 'youtube') {
    return this.youtubeApp(link, function (ok) {
      if (ok) return finish(true, self.t('Opening on YouTube.'));
      self.dialYoutube(link, function (ok1) {
        if (ok1) return finish(true, self.t('Opening on YouTube.'));
        self.browser(link.url, function (ok2) { finish(ok2, self.t(ok2 ? 'Opening in the TV browser.' : 'YouTube could not be opened. Is the TV on?')); });
      });
    });
  }
  if (link.kind === 'video') {
    return this.toUi('play', { url: link.url }, function (ok) { finish(ok, self.t(ok ? 'The video is opening on the TV.' : 'NvzTV could not be opened. Open it on the TV yourself.')); });
  }
  if (link.kind === 'playlist') {
    this.setPlaylist(makePlaylist({ url: link.url }));
    return finish(true, self.t('The IPTV list was added to the TV.'));
  }
  if (link.kind === 'app') {
    return this.launch(link.app.id, function (ok) {
      finish(ok, self.t(ok ? '{name} is open. Choose the title there.' : '{name} could not be opened.', { name: link.app.name }));
    });
  }
  this.browser(link.url, function (ok) {
    finish(ok, self.t(ok ? (link.kind === 'search' ? 'Searching Google on the TV.' : 'Opening in the TV browser.') : 'The TV browser could not be opened.'));
  });
};

Service.prototype.dialYoutube = function (link, done) {
  var parts = [];
  if (link.id) parts.push('v=' + link.id);
  if (link.list) parts.push('list=' + link.list);
  if (link.t) parts.push('t=' + link.t);
  /* TV, gönderen adresi (Origin) olmayan isteği 403 ile geri çeviriyor. */
  this.post(this.dialPort, '/ws/apps/YouTube', parts.join('&'), done, 'https://www.youtube.com');
};

/* 2022 TV'ler kendi içinden gelen DIAL isteğini 401 ile reddediyor; YouTube'u TV'nin kendi komutuyla, video adresini vererek açarız. */
Service.prototype.youtubeApp = function (link, done) {
  this.home.expect();
  var tz = this.tizen, ids = (this.store.data.apps || []).filter(function (a) { return fold(a.name) === 'youtube'; }).map(function (a) { return a.id; });
  if (ids.length) this.used(ids[0]);
  if (!tz) return done(false);
  var values = (link.id ? ['v=' + link.id] : []).concat(link.list ? ['list=' + link.list] : [], link.t ? ['t=' + link.t] : []).join('&');
  (function next(i) {
    if (i >= ids.length) return done(false);
    try {
      var data = [new tz.ApplicationControlData('PAYLOAD', [JSON.stringify({ values: values })])];
      tz.application.launchAppControl(new tz.ApplicationControl('http://tizen.org/appcontrol/operation/view', link.id ? 'https://www.youtube.com/watch?' + values : link.url, null, null, data), ids[i], function () { done(true); }, function () { next(i + 1); });
    } catch (e) { next(i + 1); }
  })(0);
};

/* Telefondan açılan uygulamalar da NvzTV'deki kullanım sırasına girer. */
Service.prototype.used = function (id) {
  if (!this.store.data.used) this.store.data.used = {};
  this.store.data.used[id] = Date.now();
  this.store.save();
};

Service.prototype.launch = function (id, done) {
  var self = this;
  if (id !== APP_ID) { this.home.expect(); this.used(id); }
  function viaApi() { self.post(self.apiPort, '/api/v2/applications/' + id, '', done); }
  if (!this.tizen) return viaApi();
  try { this.tizen.application.launch(id, function () { done(true); }, viaApi); } catch (e) { viaApi(); }
};

Service.prototype.browser = function (link, done) {
  var self = this;
  this.home.expect();
  this.used(BROWSER);
  function viaRemote() {
    self.remote.send([{ method: 'ms.channel.emit', params: { event: 'ed.apps.launch', to: 'host', data: { appId: BROWSER, action_type: 'NATIVE_LAUNCH', metaTag: link } } }],
      function (state) { done(state === 'ok'); });
  }
  if (!this.tizen) return viaRemote();
  try {
    var ctl = new this.tizen.ApplicationControl('http://tizen.org/appcontrol/operation/view', link);
    this.tizen.application.launchAppControl(ctl, BROWSER, function () { done(true); }, viaRemote);
  } catch (e) { viaRemote(); }
};

Service.prototype.post = function (port, p, body, done, origin) {
  var called = false;
  function end(ok) { if (!called) { called = true; done(ok); } }
  var data = buf(body), headers = { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': data.length };
  if (origin) headers.Origin = origin;
  var req = http.request({ host: this.tvHost, port: port, path: p, method: 'POST', headers: headers }, function (res) {
    res.resume();
    if (res.statusCode >= 300) console.log('POST ' + port + p + ' ' + res.statusCode);
    end(res.statusCode >= 200 && res.statusCode < 300);
  });
  req.setTimeout(6000, function () { req.abort(); end(false); });
  req.on('error', function () { end(false); });
  req.end(data);
};

/* Kestirmeler linki adresin sonuna kodlamadan ekler: "...&u=https://x/?a=1&b=2". &b=2 kaybolmasın. */
function rawTail(reqUrl) {
  var i = reqUrl.indexOf('&u=');
  var tail = i < 0 ? '' : reqUrl.slice(i + 3);
  return /^https?:\/\//i.test(tail) ? tail : null;
}

function clamp(n) { n = Math.round(Number(n) || 0); return Math.max(-400, Math.min(400, n)); }

/* "http://s:80/player_api.php" ya da "http://s:80/c/" yapıştırılırsa sunucu köküne indirger; gerçek alt yolu korur. */
function serverRoot(u) {
  var p = (u.pathname || '').replace(/\/(get|player_api|panel_api|xmltv)\.php$/i, '').replace(/\/c\/?$/i, '').replace(/\/+$/, '');
  return u.protocol + '//' + u.host + p;
}

function makePlaylist(d) {
  var link = extractUrl(d.url);
  if (link) {
    var u = url.parse(link, true);
    // get.php adresleri aslında Xtream hesabıdır; öyle açınca film ve diziler de düzenli gelir.
    if (/\/get\.php$/i.test(u.pathname || '') && u.query.username && u.query.password) {
      return { type: 'xtream', server: serverRoot(u), user: String(u.query.username), pass: String(u.query.password), m3u: link, name: u.hostname };
    }
    return { type: 'm3u', url: link, name: u.hostname };
  }
  var server = String(d.server || '').trim().replace(/\/+$/, '');
  if (server && !/^https?:\/\//i.test(server)) server = 'http://' + server;
  var s = server ? url.parse(server) : null;
  if (s && s.hostname && d.user && d.pass) return { type: 'xtream', server: serverRoot(s), user: String(d.user).trim(), pass: String(d.pass).trim(), name: s.hostname };
  return null;
}

function readBody(req, done) {
  var parts = [];
  var size = 0;
  var over = false;
  req.on('data', function (c) {
    size += c.length;
    if (size > MAX_BODY) { if (!over) { over = true; parts = []; done(new Error('too big'), buf('')); } return; }
    parts.push(c);
  });
  req.on('end', function () { if (!over) done(null, Buffer.concat(parts)); });
  req.on('error', noop);
}

var running = null;
module.exports = {
  onStart: function () {
    if (running) return;
    running = new Service();
    running.start(function (e) { console.log(e ? 'Servis açılamadı: ' + e.message : 'Servis açık: ' + running.port); });
  },
  onRequest: noop,
  onExit: function () { if (running) running.stop(); running = null; },
  Service: Service,
  Remote: Remote,
  HomeKey: HomeKey,
  Pairs: Pairs,
  classify: classify,
  makePlaylist: makePlaylist,
  frame: frame,
  readFrames: readFrames
};
