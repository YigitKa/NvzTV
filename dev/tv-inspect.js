'use strict';
/* TV'deki NvzTV'yi hata ayıklama modunda açar, geliştirici kapısından (sdb, 26101) incelemeye yarar.
   node dev/tv-inspect.js <tv-ip>  → uygulamayı açar, http://127.0.0.1:9333 adresini TV'deki sayfaya bağlar. */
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
async function ready() {
  await shell('0 was_kill ' + APP); const out = await shell('0 debug ' + APP); console.log(out.trim());
  const m = /port:\s*(\d+)/.exec(out); if (!m) { console.log('hata ayıklama kapısı alınamadı'); process.exit(1); }
  net.createServer(c => { const s = open('tcp:' + m[1], (e, d) => (e === 'data' ? c.write(d) : c.destroy())); c.on('data', d => s.write(d)); c.on('close', () => s.close()); c.on('error', () => {}); }).listen(LOCAL, '127.0.0.1', () => console.log('hazır: http://127.0.0.1:' + LOCAL + '/json'));
}
sock = net.connect(26101, TV, () => send(CNXN, 0x01000000, 262144, Buffer.from('host::\0')));
sock.on('data', d => { buf = Buffer.concat([buf, d]); while (buf.length >= 24) { const n = buf.readUInt32LE(12); if (buf.length < 24 + n) break; packet(buf.readUInt32LE(0), buf.readUInt32LE(4), buf.readUInt32LE(8), buf.subarray(24, 24 + n)); buf = buf.subarray(24 + n); } });
sock.on('error', e => { console.log('bağlantı hatası:', e.message); process.exit(1); }); sock.on('close', () => { console.log('TV bağlantıyı kapattı'); process.exit(0); });
setTimeout(() => process.exit(0), 30 * 60e3);
