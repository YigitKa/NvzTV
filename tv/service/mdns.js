'use strict';
/*
 * TV'yi ev ağında adıyla buldurur: tarayıcıya IP yerine nevzat.local yazılır (çok noktaya yayınlı DNS, RFC 6762).
 * Yalnızca ev ağında konuşur, internete istek çıkmaz. TV'de bu kapı kapalıysa ad çıkmaz, IP adresi yine çalışır.
 */
var dgram = require('dgram');

var GROUP = '224.0.0.251', PORT = 5353, BASE = 'nevzat';
var A = 1, NSEC = 47;

// Node 4.4.3'te Buffer.from yok sayılır (bkz. index.js buf)
function bytes(list) { return (Buffer.from && Buffer.from !== Uint8Array.from) ? Buffer.from(list) : new Buffer(list); }

function nameOut(name) {
  var out = [];
  name.split('.').forEach(function (part) { out.push(part.length); for (var i = 0; i < part.length; i++) out.push(part.charCodeAt(i)); });
  return out.concat(0);
}
/* Ad, başka bir yere işaret edebilir (sıkıştırma). Bozuk ya da dönüp duran paket hata verir, paket atılır. */
function nameIn(b, p) {
  var parts = [], end = -1, hops = 0;
  for (;;) {
    var n = b.readUInt8(p);
    if (n >= 192) { if (++hops > 10) throw new Error('döngü'); if (end < 0) end = p + 2; p = b.readUInt16BE(p) & 0x3fff; continue; }
    if (n > 63) throw new Error('bozuk ad');
    if (!n) return { name: parts.join('.').toLowerCase(), end: end < 0 ? p + 1 : end };
    if (p + 1 + n > b.length || parts.length > 20) throw new Error('kısa paket');
    parts.push(b.toString('binary', p + 1, p + 1 + n)); p += 1 + n;
  }
}
function parse(b) {
  var out = { id: b.readUInt16BE(0), reply: !!(b.readUInt8(2) & 128), asks: [], hosts: [] }, p = 12, i, x;
  var asks = b.readUInt16BE(4), rest = b.readUInt16BE(6) + b.readUInt16BE(8) + b.readUInt16BE(10);
  for (i = 0; i < asks; i++) { x = nameIn(b, p); out.asks.push({ name: x.name, type: b.readUInt16BE(x.end), direct: !!(b.readUInt16BE(x.end + 2) & 0x8000) }); p = x.end + 4; }
  for (i = 0; i < rest && p < b.length; i++) {
    x = nameIn(b, p); var n = b.readUInt16BE(x.end + 8), at = x.end + 10;
    if (b.readUInt16BE(x.end) === A && n === 4 && at + 4 <= b.length) out.hosts.push({ name: x.name, ip: [b.readUInt8(at), b.readUInt8(at + 1), b.readUInt8(at + 2), b.readUInt8(at + 3)].join('.') });
    p = at + n;
  }
  return out;
}
function ask(name) { return bytes([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0].concat(nameOut(name), 0, A, 0, 1)); }
/* NSEC "yalnızca IPv4 adresim var" der; olmazsa bilgisayar IPv6 yanıtını saniyelerce bekliyor.
   old: çok noktayı bilmeyen eski istemci; sorusu yanıtta geri yazılır, süre kısa tutulur. */
function answer(name, ip, old) {
  var n = nameOut(name), cls = old ? 0 : 128, ttl = [0, 0, 0, old ? 10 : 120];
  var head = old ? [old.id >> 8, old.id & 255, 132, 0, 0, 1, 0, 2, 0, 0, 0, 0].concat(n, old.type >> 8, old.type & 255, 0, 1) : [0, 0, 132, 0, 0, 0, 0, 2, 0, 0, 0, 0];
  return bytes(head.concat(n, 0, A, cls, 1, ttl, 0, 4, ip.split('.').map(Number), n, 0, NSEC, cls, 1, ttl, 0, n.length + 3, n, 0, 1, 64));
}

/* opts: ips() → TV'nin adresleri, change(ad) ad belli olunca ya da kaybolunca, socket() deneme için */
function Mdns(opts) {
  this.ips = opts.ips;
  this.change = opts.change || function () {};
  this.make = opts.socket || function () { return dgram.createSocket({ type: 'udp4', reuseAddr: true }); };
  this.wait = opts.wait || 250;
  this.name = ''; this.want = ''; this.socket = null; this.timers = []; this.at = '';
}
Mdns.prototype.start = function () {
  var self = this;
  this.open();
  this.beat = setInterval(function () { if (!self.socket || self.ips().join() !== self.at) self.open(); }, 30000); // ağ değişti ya da TV uykudan kalktı
};
Mdns.prototype.stop = function () { clearInterval(this.beat); this.close(); };
Mdns.prototype.close = function () {
  this.timers.forEach(clearTimeout); this.timers = [];
  var s = this.socket; this.socket = null;
  if (s) try { s.close(); } catch (e) { /* zaten kapalı */ }
  if (this.name) { this.name = ''; this.change(''); }
};
Mdns.prototype.open = function () {
  var self = this, ips = this.ips(), s;
  this.close(); this.at = ips.join();
  if (!ips.length) return;
  try { s = this.socket = this.make(); } catch (e) { return; }
  s.on('error', function () { if (self.socket === s) self.close(); });
  s.on('message', function (b, from) { if (self.socket === s) try { self.heard(b, from); } catch (e) { /* bozuk paket */ } });
  s.bind(PORT, function () {
    if (self.socket !== s) return;
    var joined = 0;
    ips.forEach(function (ip) { try { s.addMembership(GROUP, ip); joined++; } catch (e) { /* bu ağ çok noktayı desteklemiyor */ } });
    if (!joined) return self.close();
    try { s.setMulticastTTL(255); } catch (e) { /* olmasa da olur */ }
    self.claim(1);
  });
};
Mdns.prototype.later = function (n, run) { this.timers.push(setTimeout(run, n * this.wait)); };
Mdns.prototype.send = function (b, port, host) { if (this.socket) this.socket.send(b, 0, b.length, port || PORT, host || GROUP, function () {}); };
/* Önce sorulur: evde bu adı kullanan başka bir TV varsa nevzat-2 olunur. */
Mdns.prototype.claim = function (n) {
  var self = this, i;
  this.timers.forEach(clearTimeout); this.timers = [];
  if (n > 9) return;
  this.no = n; this.want = BASE + (n > 1 ? '-' + n : '') + '.local';
  for (i = 0; i < 3; i++) this.later(i, function () { self.send(ask(self.want)); });
  this.later(3, function () { self.name = self.want; self.want = ''; self.send(answer(self.name, self.ip())); self.later(4, function () { self.send(answer(self.name, self.ip())); }); self.change(self.name); });
};
/* Soranla aynı ağdaki adres */
Mdns.prototype.ip = function (from) {
  var ips = this.ips(), net = String(from || '').replace(/\d+$/, '');
  return ips.filter(function (ip) { return net && ip.indexOf(net) === 0; })[0] || ips[0] || '0.0.0.0';
};
Mdns.prototype.heard = function (b, from) {
  var self = this, m = parse(b);
  if (m.reply) { if (this.want && m.hosts.some(function (h) { return h.name === self.want && self.ips().indexOf(h.ip) < 0; })) this.claim(this.no + 1); return; }
  if (!this.name) return;
  var q = m.asks.filter(function (x) { return x.name === self.name; })[0]; if (!q) return;
  var ip = this.ip(from.address);
  if (from.port !== PORT) return this.send(answer(this.name, ip, { id: m.id, type: q.type }), from.port, from.address);
  if (q.direct) this.send(answer(this.name, ip), PORT, from.address);
  this.send(answer(this.name, ip));
};

module.exports = { Mdns: Mdns, parse: parse, ask: ask, answer: answer };
