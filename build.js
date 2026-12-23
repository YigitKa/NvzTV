'use strict';
/* tv/ klasörünü TV'ye yüklenebilir pakete (.wgt = zip) çevirir. İmzalama ayrı adımdır. */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const root = __dirname, tv = path.join(root, 'tv');

function phone() {
  const S = { el() {}, fold: String }; new Function('S', fs.readFileSync(path.join(tv, 'js', 'icons.js'), 'utf8'))(S);
  const svg = n => { if (!S.ICONS[n]) throw new Error('Simge yok: ' + n); return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + S.ICONS[n] + '</svg>'; };
  const src = fs.readFileSync(path.join(root, 'phone', 'index.html'), 'utf8'), all = langs(), pages = {}, imza = stamp();
  Object.keys(all).forEach(l => {
    const own = pick(all[l].texts, src), fill = { imza, lang: l, locale: all[l].locale, texts: JSON.stringify(own).replace(/<\//g, '<\\/') };
    pages[l] = src.replace(/\[\[([^[\]]+)\]\]/g, (m, t) => all[l].texts[t] || t).replace(/\{\{(\w+)\}\}/g, (m, n) => (fill[n] !== undefined ? fill[n] : svg(n)));
  });
  write('service/phone-page.js', 'module.exports = ', pages, 'phone/index.html ya da lang/*.json');
}
/* Geniş ekranda sayfanın istediği dosyaların özeti: tarayıcı onları saklar, içleri değişince yeniden alır. */
function stamp() {
  const h = crypto.createHash('sha1'); ['web/genis.js', 'web/genis.css'].concat(['lang', 'util', 'icons', 'weather', 'sky', 'nevzat', 'splash', 'cat'].map(n => 'js/' + n + '.js')).forEach(f => h.update(fs.readFileSync(path.join(tv, ...f.split('/')), 'utf8').replace(/\r\n/g, '\n')));
  return h.digest('hex').slice(0, 10);
}
/* Diller: lang/*.json. TV ekranı hepsini (js/lang.js), servis yalnızca kendi metinlerini (service/lang.js), telefon sayfası da kendininkileri taşır. */
function langs() {
  const all = {}; fs.readdirSync(path.join(root, 'lang')).filter(f => f.endsWith('.json')).sort((a, b) => (b === 'en.json') - (a === 'en.json') || a.localeCompare(b)).forEach(f => { all[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(root, 'lang', f), 'utf8')); });
  return all;
}
const pick = (texts, src) => Object.fromEntries(Object.entries(texts).filter(([k]) => src.includes(k)));
function write(file, head, data, from) { fs.writeFileSync(path.join(tv, ...file.split('/')), "'use strict';\n// build.js üretir; " + from + ' dosyasını düzenle.\n' + head + JSON.stringify(data) + ';\n'); }
function words() {
  const all = langs(), src = fs.readFileSync(path.join(tv, 'service', 'index.js'), 'utf8');
  write('js/lang.js', 'window.NVZ_LANG = ', all, 'lang/*.json');
  write('service/lang.js', 'module.exports = ', Object.fromEntries(Object.keys(all).map(l => [l, pick(all[l].texts, src)])), 'lang/*.json');
}
const make = () => { words(); phone(); };
function files(dir, base) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => d.isDirectory() ? files(path.join(dir, d.name), base + d.name + '/') : [base + d.name]);
}
function zip(out) {
  const parts = [], central = []; let at = 0;
  const names = files(tv, '').sort((a, b) => (b === 'config.xml') - (a === 'config.xml') || a.localeCompare(b));
  for (const name of names) {
    const data = fs.readFileSync(path.join(tv, name)), body = zlib.deflateRawSync(data), n = Buffer.from(name);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(8, 8); h.writeUInt16LE(0x21, 12);
    h.writeUInt32LE(zlib.crc32(data), 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE(at, 42);
    parts.push(h, n, body); central.push(c, n); at += 30 + n.length + body.length;
  }
  const dir = Buffer.concat(central), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(names.length, 8); e.writeUInt16LE(names.length, 10); e.writeUInt32LE(dir.length, 12); e.writeUInt32LE(at, 16);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.concat([...parts, dir, e]));
  return names;
}
module.exports = { make, langs };
if (require.main === module) {
  make();
  const out = path.join(root, 'dist', 'NvzTV.wgt'), names = zip(out);
  console.log('Hazır: dist/NvzTV.wgt (' + names.length + ' dosya, ' + Math.round(fs.statSync(out).size / 1024) + ' KB, imzasız)');
}
