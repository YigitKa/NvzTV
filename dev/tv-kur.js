'use strict';
/* İmzalı paketi TV'ye gönderir ve kurar: node dev/tv-kur.js <tv-ip> <paket.wgt>. Apps2Samsung, uygulamanın adı değişince onu ayrı uygulama sayıyor; bu, aynı paketin üstüne yazar ve kayıtlı bilgileri korur. */
const net = require('net'), TV = process.argv[2], APP = 'SprAppTV01.NvzTV', LOCAL = 9333;
const N = s => Buffer.from(s).readUInt32LE(0), CNXN = N('CNXN'), OPEN = N('OPEN'), OKAY = N('OKAY'), CLSE = N('CLSE'), WRTE = N('WRTE');
const streams = new Map(); let sock, next = 1, buf = Buffer.alloc(0), max = 4096;
function send(cmd, a, b, data) {
  data = data || Buffer.alloc(0); const h = Buffer.alloc(24); let sum = 0; for (const x of data) sum = (sum + x) >>> 0;
  [cmd, a, b, data.length, sum, (cmd ^ 0xffffffff) >>> 0].forEach((v, i) => h.writeUInt32LE(v >>> 0, i * 4)); sock.write(Buffer.concat([h, data]));
}
function open(dest, on) {
  const id = next++, s = { id, remote: 0, queue: [], busy: true, on };
  s.write = d => { for (let i = 0; i < d.length; i += max) s.queue.push(d.subarray(i, i + max)); s.pump(); };
  s.pump = () => { if (s.busy || !s.queue.length) return; s.busy = true; send(WRTE, s.id, s.remote, s.queue.shift()); };
  s.close = () => { if (streams.delete(id)) send(CLSE, id, s.remote); };
  streams.set(id, s); send(OPEN, id, 0, Buffer.from(dest + '\0')); return s;
}
function packet(cmd, a, b, data) {
  if (cmd === CNXN) { max = Math.min(b, 65536); console.log('bağlandı:', data.toString().replace(/\0/g, '')); return ready(); }
  const s = streams.get(b); if (!s) return;
  if (cmd === OKAY) { s.remote = a; s.busy = false; s.pump(); }
  if (cmd === WRTE) { send(OKAY, s.id, s.remote || a); s.on('data', data); }
  if (cmd === CLSE) { streams.delete(b); s.on('close'); }
}
const shell = cmd => new Promise(ok => { let out = ''; const t = setTimeout(() => ok(out), 12000); open('shell:' + cmd, (e, d) => { if (e === 'data') out += d; else { clearTimeout(t); ok(out); } }); });
const fs = require('fs'), FILE = process.argv[3], DEST = '/home/owner/share/tmp/sdk_tools/NvzTV.wgt';
const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b; };
const push = () => new Promise((ok, no) => { const d = fs.readFileSync(FILE), s = open('sync:', (e, x) => { if (e === 'data') { const t = x.toString('latin1'); s.close(); t.startsWith('OKAY') ? ok(d.length) : no(new Error('gönderilemedi: ' + t.slice(0, 200))); } else no(new Error('kapandı')); });
  const p = Buffer.from(DEST + ',33188'), out = [Buffer.from('SEND'), u32(p.length), p]; for (let i = 0; i < d.length; i += 32768) { const c = d.subarray(i, i + 32768); out.push(Buffer.from('DATA'), u32(c.length), c); } out.push(Buffer.from('DONE'), u32(Date.now() / 1000)); s.write(Buffer.concat(out)); });
async function ready() {
  try { console.log('gönderildi', await push()); } catch (e) { console.log(e.message); process.exit(1); }
  console.log((await new Promise(ok => { let out = ''; const t = setTimeout(() => ok(out + '\n(süre doldu)'), 60000); open('shell:0 vd_appinstall SprAppTV01.NvzTV ' + DEST, (e, d) => { if (e === 'data') out += d; else { clearTimeout(t); ok(out); } }); })).trim().split(/\r?\n/).slice(-6).join('\n')); process.exit(0);
}
sock = net.connect(26101, TV, () => send(CNXN, 0x01000000, 262144, Buffer.from('host::\0')));
sock.on('data', d => { buf = Buffer.concat([buf, d]); while (buf.length >= 24) { const n = buf.readUInt32LE(12); if (buf.length < 24 + n) break; packet(buf.readUInt32LE(0), buf.readUInt32LE(4), buf.readUInt32LE(8), buf.subarray(24, 24 + n)); buf = buf.subarray(24 + n); } });
sock.on('error', e => { console.log('bağlantı hatası:', e.message); process.exit(1); }); sock.on('close', () => { console.log('TV bağlantıyı kapattı'); process.exit(0); });
setTimeout(() => process.exit(0), 30 * 60e3);
