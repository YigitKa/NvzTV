'use strict';
/* Bilgisayarda deneme: npm run dev, sonra http://localhost:8787/tv/ (TV ekranı) ve http://localhost:8787/ (telefon sayfası) */
const fs = require('fs'), path = require('path'), url = require('url');
const { fakeTv, fakeIptv, svg } = require('./fakes.js');
require('../build.js').make();
const { Service } = require('../tv/service/index.js');

const TV = path.join(__dirname, '..', 'tv');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.mp4': 'video/mp4', '.svg': 'image/svg+xml' };

function send(res, type, data) { res.writeHead(200, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(data), 'Cache-Control': 'no-store' }); res.end(data); return true; }

/* Deneme listesindeki film ve dizilere gerçek afiş ve görsel giydirir (TVmaze), tasarım gerçeğe yakın görülsün diye. İnternet yoksa çizimler kalır. */
let shows = []; // --afis: başka bir dosyadan açılınca da giydir (ekran görüntüsü betikleri)
const pics = {}, get = u => fetch('https://api.tvmaze.com' + u).then(r => (r.ok ? r.json() : []), () => []);
const back = s => pics[s.id] || (pics[s.id] = get('/shows/' + s.id + '/images').then(l => { const b = l.filter(i => i.type === 'background' && i.resolutions.original.width >= 1280)[0]; return b ? b.resolutions.original.url : ''; }));
const ready = process.argv.includes('--cizim') || (require.main !== module && !process.argv.includes('--afis')) ? Promise.resolve() : Promise.all([get('/shows?page=0'), get('/shows?page=1')]).then(l => { shows = l.flat().filter(s => s.image && s.rating.average).sort((a, b) => b.weight - a.weight).slice(0, 320); });
const text = s => (s.summary || '').replace(/<[^>]+>/g, '').trim(), year = s => (s.premiered || '').slice(0, 4);
const cast = s => s.cast || (s.cast = get('/shows/' + s.id + '/cast').then(l => [...new Set(l.map(c => c.person.name))].slice(0, 6).join(', ')));
async function dress(q, d) {
  await ready; if (!shows.length) return d;
  const vod = i => shows[(i * 7 + 40) % shows.length], ser = i => shows[i % shows.length], now = Math.floor(Date.now() / 1000);
  if (q.action === 'get_vod_streams') d.forEach(v => { const s = vod(v.stream_id - 5000); Object.assign(v, { name: s.name, year: year(s), genre: s.genres.join(', '), plot: text(s) }); v.stream_icon = s.image.medium; v.rating = s.rating.average; v.added = String(now - (v.stream_id - 5000) * 3600); });
  if (q.action === 'get_series') await Promise.all(d.map(async v => { const s = ser(v.series_id - 9000), b = await back(s); Object.assign(v, { name: s.name, cover: s.image.medium, rating: s.rating.average, genre: s.genres.join(', '), releaseDate: s.premiered, plot: text(s), backdrop_path: b ? [b] : [], last_modified: String(now - (v.series_id - 9000) * 7200) }); }));
  if (q.action === 'get_vod_info') { const s = vod(q.vod_id - 5000), b = await back(s), c = await cast(s); Object.assign(d.info, { name: s.name, releasedate: s.premiered, plot: text(s), cast: c || d.info.cast, director: '', genre: s.genres.join(', '), rating: s.rating.average, backdrop_path: b ? [b] : [] }); }
  if (q.action === 'get_series_info') { const s = ser(q.series_id - 9000), b = await back(s); d.info.plot = text(s); d.info.cast = await cast(s); if (b) Object.values(d.episodes).flat().forEach(e => { (e.info = e.info || {}).movie_image = b; }); }
  return d;
}

function handler(req, res, p) {
  if (p === '/fake/player_api.php') { const q = url.parse(req.url, true).query; dress(q, fakeIptv(q, 'http://' + req.headers.host)).catch(e => { console.error(e); return []; }).then(d => send(res, 'application/json', JSON.stringify(d))); return true; }
  if (p.startsWith('/fake/') && p.endsWith('.svg')) return send(res, TYPES['.svg'], svg(p));
  if (p === '/dev/test.mp4' || /^\/fake\/movie\/.*\.mp4$/.test(p)) { // film adresinden dizin de okunabilsin (anahtar kareler)
    const f = path.join(__dirname, 'media', 'test.mp4'), size = fs.statSync(f).size, m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
    const a = m ? +m[1] : 0, b = m && m[2] ? +m[2] : size - 1;
    res.writeHead(m ? 206 : 200, Object.assign({ 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Length': b - a + 1 }, m ? { 'Content-Range': `bytes ${a}-${b}/${size}` } : {}));
    fs.createReadStream(f, { start: a, end: b }).pipe(res).on('error', () => {}); return true;
  }
  if (/^\/dev\/simge\/\w+\.png$/.test(p) && fs.existsSync(path.join(__dirname, p.slice(5)))) return send(res, TYPES['.png'], fs.readFileSync(path.join(__dirname, p.slice(5)))); // TV'den alınmış uygulama simgeleri
  if (p === '/dev/mock-tizen.js') return send(res, TYPES['.js'], fs.readFileSync(path.join(__dirname, 'mock-tizen.js')));
  if (!p.startsWith('/tv/')) return false;
  const file = path.normalize(path.join(TV, decodeURIComponent(p.slice(4)) || 'index.html'));
  if (!file.startsWith(TV + path.sep) || !fs.existsSync(file)) return false;
  let data = fs.readFileSync(file);
  if (file.endsWith('index.html')) data = data.toString().replace('$WEBAPIS/webapis/webapis.js', '/dev/mock-tizen.js');
  return send(res, TYPES[path.extname(file)] || 'application/octet-stream', data);
}

exports.startDev = async function (opts) {
  const tv = await fakeTv();
  const service = new Service(Object.assign({ bind: '127.0.0.1', dialPort: tv.port, apiPort: tv.port, file: path.join(__dirname, 'state.json'), staticHandler: handler }, opts));
  await new Promise((ok, no) => service.start(e => (e ? no(e) : ok())));
  return { service, tv, stop() { service.stop(); tv.close(); } };
};
if (require.main === module) exports.startDev().then(d => {
  console.log('TV ekranı:   http://localhost:' + d.service.port + '/tv/\nTelefon:     http://localhost:' + d.service.port + '/  (kodu TV ekranı gösterir)');
  setInterval(() => { while (d.tv.calls.length) { const c = d.tv.calls.shift(); console.log('SAHTE TV <-', c.method, c.path, c.body); } }, 300);
});
