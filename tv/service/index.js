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

var APP_ID = 'SprAppTV01.NvzTV';
var PORT = 8787;
var MAX_BODY = 5 * 1024 * 1024;
var MAX_LINKS = 20;

var APPS = {
  netflix: { id: '3201907018807', name: 'Netflix' },
  disney: { id: '3201901017640', name: 'Disney+' },
  prime: { id: '3201910019365', name: 'Prime Video' }
};

var KEYS = {
  up: 'KEY_UP', down: 'KEY_DOWN', left: 'KEY_LEFT', right: 'KEY_RIGHT', ok: 'KEY_ENTER',
  back: 'KEY_RETURN', home: 'KEY_HOME', volup: 'KEY_VOLUP', voldown: 'KEY_VOLDOWN', mute: 'KEY_MUTE',
  chup: 'KEY_CHUP', chdown: 'KEY_CHDOWN', play: 'KEY_PLAY', pause: 'KEY_PAUSE'
};

function buf(data, enc) {
  // Node 4.4.3'te Buffer.from metin kabul etmiyor.
  return (Buffer.from && Buffer.from !== Uint8Array.from) ? Buffer.from(data, enc) : new Buffer(data, enc);
}

function noop() {}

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

function classify(text) {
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
  }
  if (/\.m3u$/i.test(p) || (/\/get\.php$/i.test(p) && u.query.username)) return { kind: 'playlist', url: link };
  if (/\.(m3u8|mp4|m4v|mkv|mov|webm|avi|ts|mpd)$/i.test(p)) return { kind: 'video', url: link };
  if (hostIs(host, 'netflix.com')) return { kind: 'app', app: 'netflix', url: link };
  if (hostIs(host, 'disneyplus.com')) return { kind: 'app', app: 'disney', url: link };
  if (hostIs(host, 'primevideo.com')) return { kind: 'app', app: 'prime', url: link };
  return { kind: 'web', url: link };
}

/* ---------- Kalıcı kayıt ---------- */

function Store(file) {
  this.file = file || null;
  this.data = { token: null, remoteToken: null, playlist: null, links: [] };
  if (!this.file) this.file = Store.findFile();
  try {
    var saved = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    for (var k in saved) this.data[k] = saved[k];
  } catch (e) { /* ilk açılış */ }
  if (!this.data.token) {
    var abc = 'abcdefghjkmnpqrstuvwxyz23456789';
    var bytes = crypto.randomBytes(10);
    var t = '';
    for (var i = 0; i < bytes.length; i++) t += abc[bytes[i] % abc.length];
    this.data.token = t;
    this.save();
  }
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

/* ---------- TV kumanda bağlantısı (port 8002, en küçük WebSocket istemcisi) ---------- */

function Remote(host, store) {
  this.host = host;
  this.store = store;
  this.sock = null;
  this.ready = false;
  this.denied = false;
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
      open = true;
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
    this.ready = true;
    var q = this.queue;
    this.queue = [];
    for (var i = 0; i < q.length; i++) this.write(q[i]);
  } else if (m.event === 'ms.channel.unauthorized' || m.event === 'ms.channel.timeOut') {
    this.denied = true;
    this.queue = [];
    this.store.data.remoteToken = null;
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
  this.home = new HomeKey(this, opts.home);
  this.watchHome = !!this.tizen;
}

Service.prototype.start = function (done) {
  var self = this;
  done = done || noop;
  var tries = 0;
  this.server = http.createServer(function (req, res) {
    try { self.handle(req, res); } catch (e) {
      console.log('İstek hatası: ' + (e && e.stack));
      try { self.json(res, 500, { ok: false, message: 'TV tarafında bir hata oldu.' }); } catch (e2) { /* yanıt başlamış */ }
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
  this.sleepTimer = setInterval(function () { self.sleepTick(); }, 2000);
  this.beat = setInterval(function () {
    for (var i = 0; i < self.clients.length; i++) self.clients[i].write(': .\n\n');
  }, 20000);
};

Service.prototype.stop = function () {
  clearInterval(this.beat);
  clearInterval(this.homeTimer);
  clearInterval(this.sleepTimer);
  this.remote.close();
  for (var q in this.asks || {}) this.asks[q].end({ message: 'TV’nin servisi kapanıyor.' });
  for (var i = 0; i < this.clients.length; i++) this.clients[i].end();
  this.clients = [];
  if (this.server) this.server.close();
};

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

Service.prototype.json = function (res, code, data) {
  var body = buf(JSON.stringify(data));
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': body.length, 'Cache-Control': 'no-store' });
  res.end(body);
};

Service.prototype.emit = function (event, data) {
  for (var i = 0; i < this.clients.length; i++) this.clients[i].write('event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n');
};

Service.prototype.hello = function () {
  return { token: this.store.data.token, port: this.port, ips: this.ips(), playlist: this.store.data.playlist, links: this.store.data.links, sleep: this.store.data.sleep || 0, paired: !!this.store.data.remoteToken };
};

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
  if (p === '/' && req.method === 'GET') {
    var page = buf(this.phonePage);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': page.length, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
    return res.end(page);
  }
  if (this.staticHandler && this.staticHandler(req, res, p)) return;
  if (p !== '/send' && p.indexOf('/api/') !== 0) return this.json(res, 404, { ok: false, message: 'Böyle bir sayfa yok.' });

  readBody(req, function (err, body) {
    if (err) return self.json(res, 413, { ok: false, message: 'Dosya çok büyük (en fazla 5 MB).' });
    var type = String(req.headers['content-type'] || '');
    var data = {};
    if (p !== '/api/subtitle' && body.length) {
      var text = body.toString('utf8');
      if (type.indexOf('json') >= 0) { try { data = JSON.parse(text) || {}; } catch (e) { data = {}; } }
      else if (type.indexOf('x-www-form-urlencoded') >= 0) data = qs.parse(text);
      else data = { u: text };
    }
    // Anahtar olmadan kimse (kötü niyetli bir web sitesi dahil) TV'ye bir şey gönderemez.
    var key = String(u.query.k || data.k || '');
    if (key !== self.store.data.token) return self.json(res, 403, { ok: false, code: 'key', message: 'Bu telefon TV ile eşleşmemiş. TV’deki karekodu okut.' });
    if (p === '/send' && u.query.u) u.query.u = rawTail(req.url) || u.query.u;
    self.route(p, req.method, u.query, data, body, res);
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
  function remoteReply(state) {
    if (state === 'ok') return reply(true, '');
    if (state === 'ask') return reply(false, 'TV ekranında çıkan soruda “İzin ver”i seç.', { code: 'ask' });
    if (state === 'denied') return reply(false, 'TV izin vermedi. TV’de Ayarlar > Genel > Harici Cihaz Yöneticisi > Aygıt Bağlantı Yöneticisi’nden NvzTV’ye izin ver.', { code: 'denied' });
    reply(false, 'TV’nin kumanda bağlantısına ulaşılamadı.', { code: 'offline' });
  }

  if (p === '/send') return this.open(String(query.u || data.u || data.url || data.text || ''), reply);

  if (p === '/api/state') {
    return this.json(res, 200, { ok: true, links: this.store.data.links, playing: this.ui.playing, visible: this.ui.visible, playlist: this.store.data.playlist ? this.store.data.playlist.name : null });
  }
  if (method !== 'POST') return this.json(res, 405, { ok: false, message: 'Bu adres yalnızca POST kabul ediyor.' });

  if (p === '/api/playlist') {
    var pl = makePlaylist(data);
    if (!pl) return reply(false, 'Liste adresi ya da sunucu, kullanıcı adı ve şifre gerekiyor.');
    this.setPlaylist(pl);
    return reply(true, 'Liste TV’ye eklendi.');
  }
  if (p === '/api/subtitle') {
    if (!body.length) return reply(false, 'Dosya boş.');
    if (!this.clients.length || !this.ui.playing) return reply(false, 'Önce TV’de NvzTV ile bir film ya da dizi aç, sonra altyazıyı gönder.');
    this.emit('subtitle', { name: String(query.name || 'Altyazı').slice(0, 120), data: body.toString('base64') });
    return reply(true, 'Altyazı TV’de açıldı.');
  }
  if (p === '/api/tv') return this.ask(data, reply);
  if (p === '/api/wake') return this.launch(APP_ID, function (ok) { reply(!!ok, ok ? 'NvzTV açılıyor.' : 'NvzTV açılamadı. TV’de elle aç.'); });
  if (p === '/api/cmd') {
    if (!this.clients.length) return reply(false, 'TV’de NvzTV açık değil.');
    this.emit('cmd', data);
    return reply(true, '');
  }
  if (p === '/api/key') {
    var key = Object.prototype.hasOwnProperty.call(KEYS, data.key) ? KEYS[data.key] : null;
    if (!key) return reply(false, 'Bilinmeyen tuş.');
    return this.remote.send([remoteKey(key)], remoteReply);
  }
  if (p === '/api/text') {
    var text = String(data.text || '').slice(0, 2000);
    if (this.ui.visible && this.clients.length) { this.emit('text', { text: text, enter: !!data.enter }); return reply(true, ''); }
    var msgs = [{ method: 'ms.remote.control', params: { Cmd: buf(text).toString('base64'), DataOfCmd: 'base64', TypeOfRemote: 'SendInputString' } }];
    if (data.enter) msgs.push({ method: 'ms.remote.control', params: { TypeOfRemote: 'SendInputEnd' } });
    return this.remote.send(msgs, remoteReply);
  }
  if (p === '/api/mouse') {
    var msg = data.click
      ? { method: 'ms.remote.control', params: { Cmd: 'LeftClick', TypeOfRemote: 'ProcessMouseDevice' } }
      : { method: 'ms.remote.control', params: { Cmd: 'Move', Position: { x: clamp(data.x), y: clamp(data.y), Time: '0' }, TypeOfRemote: 'ProcessMouseDevice' } };
    return this.remote.send([msg], remoteReply);
  }
  this.json(res, 404, { ok: false, message: 'Böyle bir komut yok.' });
};

/* TV'ye bilinen uygulamaları tek tek sorar: hangileri yüklü? Yalnızca okur, hiçbir şey açmaz. */
var KNOWN_APPS = ['111299001912', '3201907018807', '11101200001', '3201901017640', '3201910019365', '3201512006785', '3202301029760', '3201601007230', '3201807016597', '3201606009684', '3202203026841', '3201512006963', '3201611010983', '3201805016367', '3201806016390', '3201608010191', '3202010022079', '3201907018784'];
Service.prototype.apps = function (done) {
  var self = this;
  if (this.appCache && Date.now() - this.appCache.at < 10 * 60000) return done(this.appCache.list);
  var found = {}, next = 0, open = 0;
  function finish() {
    var list = [];
    for (var i = 0; i < KNOWN_APPS.length; i++) if (found[KNOWN_APPS[i]]) list.push(found[KNOWN_APPS[i]]);
    if (list.length) self.appCache = { at: Date.now(), list: list };
    done(list);
  }
  function step() {
    if (next >= KNOWN_APPS.length) { if (!open) finish(); return; }
    var id = KNOWN_APPS[next++], over = false;
    open++;
    function end() { if (over) return; over = true; open--; step(); }
    var req = http.get({ host: self.tvHost, port: self.apiPort, path: '/api/v2/applications/' + id, agent: false }, function (res) {
      readBody(res, function (err, body) {
        try { var d = JSON.parse(body.toString('utf8')); if (res.statusCode === 200 && d.id && d.name) found[id] = { id: String(d.id), name: String(d.name) }; } catch (e) { /* yüklü değil */ }
        end();
      });
    });
    req.setTimeout(4000, function () { req.abort(); });
    req.on('error', end);
  }
  for (var n = 0; n < 4; n++) step();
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
  KNOWN_APPS.concat(this.screenApps()).forEach(function (id) { ask('applications/' + id, function (d) { if (d.visible) end('app'); }); });
};
/* Mağazadan yüklenmiş öbür uygulamalar (kimliği "10 harf.Ad" biçiminde). */
Service.prototype.screenApps = function () {
  var self = this, tz = this.tizen;
  if (tz && tz.application && tz.application.getAppsInfo && Date.now() - (this.storeAt || 0) > 600000) {
    this.storeAt = Date.now();
    try { tz.application.getAppsInfo(function (l) { self.storeApps = Array.prototype.slice.call(l).map(function (a) { return a.id; }).filter(function (id) { return /^[A-Za-z0-9]{10}\.\w+$/.test(id) && id.indexOf('SprAppTV01') !== 0 && KNOWN_APPS.indexOf(id) < 0; }).slice(0, 40); }, noop); } catch (e) { /* liste olmadan da çalışır */ }
  }
  return this.storeApps || [];
};

/* Uygulama ekranı ile servis arası. Yalnızca TV'nin kendisinden, web sitelerinden değil. */
Service.prototype.handleUi = function (req, res, p) {
  var self = this;
  var addr = String(req.socket.remoteAddress || '');
  var local = addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
  var origin = req.headers.origin;
  var sameOrigin = origin && origin === 'http://' + req.headers.host;
  if (!local || (origin && /^https?:/i.test(origin) && !sameOrigin)) return this.json(res, 403, { ok: false });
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
  if (p === '/ui/apps') return this.apps(function (list) { self.json(res, 200, { ok: true, apps: list }); });
  readBody(req, function (err, body) {
    var data = {};
    try { data = JSON.parse(body.toString('utf8')); } catch (e) { /* boş */ }
    if (p === '/ui/state') {
      self.ui = { visible: !!data.visible, playing: data.playing || null };
      if (self.ui.visible) { self.front = null; self.flush(); }
      return self.json(res, 200, { ok: true, used: self.store.data.used || {} });
    } else if (p === '/ui/answer') {
      if (self.asks && self.asks[data.id]) self.asks[data.id].end(data.out || {});
    } else if (p === '/ui/playlist') {
      self.store.data.playlist = data.playlist || null;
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
    } else if (p === '/ui/clear-links') {
      self.store.data.links = [];
      self.store.save();
    }
    self.json(res, 200, { ok: true });
  });
};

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
var ASK = 'TV ekranında çıkan soruda “İzin ver”i seç.';
function remoteState(state, reply, message) {
  if (state === 'ok') return reply(true, message);
  if (state === 'ask') return reply(true, ASK);
  reply(false, state === 'denied' ? 'TV izin vermedi. Ayarlar > Genel > Harici Cihaz Yöneticisi > Aygıt Bağlantı Yöneticisi’nden NvzTV’ye izin ver.' : 'TV’nin kumanda bağlantısına ulaşılamadı.');
}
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
  if (what === 'off') return this.remote.send([remoteKey('KEY_POWER')], function (s) { remoteState(s, reply, 'TV kapanıyor.'); });
  if (what === 'restart') { // kumandadaki güç tuşunu basılı tutmak gibi
    return this.remote.send([remoteKey('KEY_POWER', 'Press')], function (s) {
      var waited = 0, t = setInterval(function () {
        if (!self.remote.ready && (waited += 250) < 30000) return;
        clearInterval(t);
        if (self.remote.ready) setTimeout(function () { self.remote.send([remoteKey('KEY_POWER', 'Release')], noop); }, 7000);
      }, 250);
      remoteState(s, reply, 'TV yeniden başlıyor.');
    });
  }
  reply(false, 'Bilinmeyen istek.');
};
/* Uyku: süre dolunca TV kapanır. Başka uygulama açıkken de işler. */
Service.prototype.sleep = function (min, reply) {
  var self = this;
  function set(at) { self.store.data.sleep = at; self.store.save(); self.warned = false; self.emit('sleep', { at: at }); }
  if (min <= 0) { set(0); return reply(true, 'Uyku zamanlayıcısı kapandı.'); }
  this.remote.send([], function (s) { // izin sorusu kullanıcı TV başındayken çıksın
    if (s === 'ok' || s === 'ask') set(Date.now() + Math.min(min, 720) * 60000);
    remoteState(s, reply, '');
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
Service.prototype.ask = function (data, reply) {
  var self = this;
  if (!this.clients.length) return reply(false, 'TV’de NvzTV açık değil.', { code: 'closed' });
  this.asks = this.asks || {}; this.askNo = (this.askNo || 0) + 1;
  var id = String(this.askNo), q = { id: id, op: String(data.op || '') };
  ['kind', 'it', 'ep', 'cat', 'q'].forEach(function (n) { if (data[n] !== undefined) q[n] = String(data[n]).slice(0, 200); });
  ['from', 'n'].forEach(function (n) { if (data[n] !== undefined) q[n] = Number(data[n]) || 0; });
  if (data.first) q.first = true;
  function end(out) {
    var a = self.asks[id]; if (!a) return;
    clearTimeout(a.timer); delete self.asks[id];
    reply(!!out.ok, String(out.message || ''), out);
  }
  this.asks[id] = { end: end, timer: setTimeout(function () { end({ message: 'TV’den yanıt gelmedi. Biraz sonra yeniden dene.' }); }, this.askWait || 60000) };
  if (q.op !== 'play') return this.emit('ask', q);
  this.toUi('ask', q, function (ok) { if (!ok) end({ message: 'NvzTV öne gelemedi. TV’de elle aç.' }); });
};
Service.prototype.flush = function () {
  var q = this.pending;
  this.pending = [];
  for (var i = 0; i < q.length; i++) if (Date.now() - q[i].at < 60000) this.emit(q[i].event, q[i].data);
};

Service.prototype.open = function (text, reply) {
  var self = this;
  var link = classify(text);
  if (!link) return reply(false, 'Gönderilecek bir link bulamadım.');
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
      if (ok) return finish(true, 'YouTube’da açılıyor.');
      self.dialYoutube(link, function (ok1) {
        if (ok1) return finish(true, 'YouTube’da açılıyor.');
        self.browser(link.url, function (ok2) { finish(ok2, ok2 ? 'TV tarayıcısında açılıyor.' : 'YouTube açılamadı. TV açık mı?'); });
      });
    });
  }
  if (link.kind === 'video') {
    return this.toUi('play', { url: link.url }, function (ok) { finish(ok, ok ? 'Video TV’de açılıyor.' : 'NvzTV açılamadı. TV’de bir kez elle aç.'); });
  }
  if (link.kind === 'playlist') {
    this.setPlaylist(makePlaylist({ url: link.url }));
    return finish(true, 'IPTV listesi TV’ye eklendi.');
  }
  if (link.kind === 'app') {
    var app = APPS[link.app];
    return this.launch(app.id, function (ok) {
      finish(ok, ok ? app.name + ' açıldı. İçeriği orada seçmen gerekiyor.' : app.name + ' açılamadı.');
    });
  }
  this.browser(link.url, function (ok) {
    finish(ok, ok ? (link.kind === 'search' ? 'TV’de Google’da aranıyor.' : 'TV tarayıcısında açılıyor.') : 'TV tarayıcısı açılamadı.');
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
  this.used('111299001912');
  var tz = this.tizen, ids = ['9Ur5IzDKqV.TizenYouTube', '111299001912'];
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
  this.used('org.tizen.browser');
  function viaRemote() {
    self.remote.send([{ method: 'ms.channel.emit', params: { event: 'ed.apps.launch', to: 'host', data: { appId: 'org.tizen.browser', action_type: 'NATIVE_LAUNCH', metaTag: link } } }],
      function (state) { done(state === 'ok'); });
  }
  if (!this.tizen) return viaRemote();
  try {
    var ctl = new this.tizen.ApplicationControl('http://tizen.org/appcontrol/operation/view', link);
    this.tizen.application.launchAppControl(ctl, 'org.tizen.browser', function () { done(true); }, viaRemote);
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
  classify: classify,
  makePlaylist: makePlaylist,
  frame: frame,
  readFrames: readFrames
};
