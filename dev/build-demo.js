'use strict';
/* tv/ klasöründen GitHub Pages için sunucusuz bir demo üretir: çıktı demo-dist/.
   Uygulamayı olduğu gibi alır, Tizen webapis'i mock-tizen.js ile, telefon servisini ve IPTV'yi demo.js ile taklit eder. */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), tv = path.join(root, 'tv'), out = path.join(root, 'demo-dist');

require('../build.js').make(); // lang.js, phone-page.js vb. üret

function copyDir(src, dst, skip) {
  fs.mkdirSync(dst, { recursive: true });
  for (const d of fs.readdirSync(src, { withFileTypes: true })) {
    if (skip && skip(d.name)) continue;
    const s = path.join(src, d.name), t = path.join(dst, d.name);
    if (d.isDirectory()) copyDir(s, t, null); else fs.copyFileSync(s, t);
  }
}

fs.rmSync(out, { recursive: true, force: true });
/* Uygulamanın kendisi: config.xml (yalnızca Tizen paketi için) ve service/ (web'de yüklenmez) hariç. */
copyDir(tv, out, name => name === 'config.xml' || name === 'service');

/* index.html: Tizen webapis'i mock ile değiştir, demo betiklerini ekle. */
/* Demo tarayıcıda her boyutta açılır; TV ise hep 1920×1080. Ekranı TV'nin 16:9 oranında bir sahneye oturtup
   pencereye sığdır, kenarlarda letterbox bırak (TV'de sahne ekranı tam doldurur, boşluk olmaz). */
const fit = '<style>html{font-size:calc(min(100vw / 192, 100vh / 108));background:#080b22;display:flex;align-items:center;justify-content:center}body{width:192rem;height:108rem;position:relative;margin:0;overflow:hidden}</style>';
const html = fs.readFileSync(path.join(tv, 'index.html'), 'utf8')
  .replace('<script src="$WEBAPIS/webapis/webapis.js"></script>',
    '<script src="mock-tizen.js"></script>\n<script src="fake-iptv.js"></script>\n<script src="demo.js"></script>')
  .replace('</head>', fit + '\n</head>');
fs.writeFileSync(path.join(out, 'index.html'), html);

/* mock-tizen.js: mutlak yolları sayfa köküne göreli yap (Pages alt yolu altında da çözülsün).
   Uygulama ikonları (başka şirketlerin logoları) yollanmaz; 404 olur, uygulama ismden marka logosunu kendi bulur. */
const mock = fs.readFileSync(path.join(__dirname, 'mock-tizen.js'), 'utf8')
  .split("'/dev/test.mp4'").join("'dev/test.mp4'")
  .split("'/dev/simge/'").join("'dev/simge/'");
fs.writeFileSync(path.join(out, 'mock-tizen.js'), mock);

fs.copyFileSync(path.join(__dirname, 'fake-iptv.js'), path.join(out, 'fake-iptv.js'));
fs.copyFileSync(path.join(__dirname, 'demo.js'), path.join(out, 'demo.js'));

/* Oynatma denemesi için örnek video (mock-tizen her akış yerine bunu oynatır). */
fs.mkdirSync(path.join(out, 'dev'), { recursive: true });
fs.copyFileSync(path.join(root, 'dev', 'media', 'test.mp4'), path.join(out, 'dev', 'test.mp4'));

fs.writeFileSync(path.join(out, '.nojekyll'), ''); // Pages Jekyll'i çalıştırmasın

const count = (function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? walk(path.join(d, e.name)) : 1), 0); })(out);
console.log('Demo hazır: demo-dist/ (' + count + ' dosya)');
