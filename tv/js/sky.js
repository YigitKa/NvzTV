'use strict';
/* Arka plan: ekran kartında hesaplanan gerçekçi gökyüzü (saate ve seçilen yerin havasına göre).
   Bir kez çizilir, sonra yalnızca kaydırılır; TV'yi yormaz. Üstüne içerik görselleri gelir; Canlı TV'de video için pencere açar. */
(function () {
  const FRAG = `
precision highp float;
uniform vec2 R, sun, va; uniform vec3 zen, mid, hor, sunC, lit, dark, vt, vb; uniform float th, soft, op, night, haze, disc, seed;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; mat2 m = mat2(.8,.6,-.6,.8); for (int i = 0; i < 7; i++) { v += a * n(p); p = m * p * 2.03 + 3.1; a *= .5; } return v; }
void main(){
  vec2 uv = gl_FragCoord.xy / R; float asp = R.x / R.y, y = uv.y; vec2 p = vec2((uv.x - .5) * asp, y);
  vec3 c = mix(hor, mid, smoothstep(.0, .5, y)); c = mix(c, zen, smoothstep(.34, 1.05, y));
  vec2 d = p - vec2((sun.x - .5) * asp, sun.y); float r = length(d);
  if (night > 0.) {
    float band = fbm(vec2(p.x * 1.1 + y * .9, y * 1.7 - p.x * .5) * 2.1 + 4.); float way = exp(-pow((p.x * .55 + y - .82) * 2.6, 2.));
    c += night * way * (.05 + .17 * smoothstep(.38, .8, band)) * vec3(.62, .66, 1.);
    for (int k = 0; k < 2; k++) { float g = k == 0 ? 95. : 170.; vec2 q = p * g, i = floor(q); float s = h(i + float(k) * 31.); vec2 o = vec2(h(i + 3.7), h(i + 9.1)) * .6 + .2;
      float b = smoothstep(.972 - way * .012, 1., s) * smoothstep(k == 0 ? .17 : .2, .0, length(fract(q) - o)); c += night * b * mix(vec3(.75,.85,1.), vec3(1.,.9,.75), h(i + 5.)) * (.55 + .8 * h(i + 1.3)); }
  }
  c += sunC * (.42 * exp(-r * 2.) + .3 * exp(-r * 6.)) * (1.05 - c); c = mix(c, mix(sunC, vec3(1.), .55), (night > 0. ? .1 : .85) * exp(-r * 13.));
  if (disc > 0.) { float m = smoothstep(disc, disc * .93, r); vec3 face = night > 0. ? vec3(.97,.96,.9) * (.84 + .2 * smoothstep(.3, .7, fbm(d * 26. + 2.))) : mix(sunC, vec3(1.,.97,.82), .72); c = mix(c, face, m); }
  float z = y + .34; vec2 q = vec2(p.x / z, 1.25 / z) * 1.35 + seed; vec2 w = vec2(fbm(q * 1.15), fbm(q * 1.15 + 7.3));
  vec2 s = q * 1.5 + w * 1.25; float v = fbm(s); vec2 to = normalize(vec2(sun.x - uv.x, (sun.y - uv.y) * .7) + .001) * .13; float v2 = fbm(s + to), v3 = fbm(s + to * 2.4);
  float den = smoothstep(th, th + soft, v); float light = clamp(.62 + (v - v2) * 2.6 + (v - v3) * 1.1, 0., 1.);
  vec3 cl = mix(dark, lit, light); cl += sunC * exp(-r * 3.4) * (1. - den * .75) * .55; cl = mix(cl, mix(hor, cl, .45), smoothstep(.42, .0, y));
  c = mix(c, cl, den * op);
  c = mix(c, hor, haze * exp(-y * 2.2)); c *= 1. - .16 * dot(uv - .5, uv - .5);
  float t = (1. - y) * 1.08 - .04; c = mix(c, t < .35 ? vt : vb, t < .24 ? va.x * (1. - max(t, 0.) / .24) : va.y * clamp((t - .46) / .54, 0., 1.));
  c += (h(gl_FragCoord.xy * .37) - .5) / 160.;
  gl_FragColor = vec4(c, 1.);
}`;
  const hex = x => [1, 3, 5].map(i => parseInt(x.substr(i, 2), 16) / 255);
  /* Günün evresi: göğün üç rengi, ışık, bulutun aydınlık ve gölge yüzü, ışığın yeri. */
  const LIGHT = {
    day: { zen: '#0b56b8', mid: '#3f93e6', hor: '#b9defa', sunC: '#ffe9b8', lit: '#ffffff', dark: '#93b4d8', sun: [.62, .8], disc: 0, night: 0 },
    dawn: { zen: '#2b4c9c', mid: '#8f86c6', hor: '#ffc59a', sunC: '#ffb072', lit: '#ffe3cd', dark: '#8577a8', sun: [.6, .3], disc: .05, night: 0 },
    dusk: { zen: '#1d2468', mid: '#7c4a96', hor: '#ff9d6b', sunC: '#ff8a55', lit: '#ffc2a0', dark: '#573a78', sun: [.6, .27], disc: .055, night: 0 },
    night: { zen: '#060b2c', mid: '#152a6b', hor: '#3f5fa8', sunC: '#5f7fd0', lit: '#7f95cf', dark: '#1a2757', sun: [.58, .78], disc: .042, night: 1 }
  };
  const AIR = { clear: [.62, .34, .55, .05], partly: [.5, .26, .95, .08], cloudy: [.32, .3, .96, .2], rain: [.24, .4, .97, .3], storm: [.2, .36, 1, .22], snow: [.3, .45, .9, .55], fog: [.3, .7, .7, .85] };
  const GREY = { cloudy: .35, rain: .62, storm: .72, snow: .4, fog: .55 };

  /* Yazılar okunsun diye üstteki ve alttaki karartma: [üst renk, saydamlık, alt renk, saydamlık]. Ana ekranda gökyüzünün içine çizilir: TV'de tam ekran
     her saydam katman gezinirken birkaç kareye mal oluyor (2026-12-23: beş katmanla 29, tek katmanla 55 kare/sn). Aynı nedenle görünmeyen katman gizlenir. */
  const VEIL = { night: [[6, 12, 48], .22, [6, 12, 48], .6], day: [[8, 52, 122], .3, [7, 40, 100], .74], dawn: [[62, 40, 104], .28, [48, 34, 96], .68], dusk: [[52, 14, 66], .28, [48, 12, 66], .6] };

  const root = S.el('div', { id: 'sky' });
  const canvas = S.el('canvas', { class: 'heaven', width: 1600, height: 900 });
  const fall = S.el('canvas', { class: 'fall', width: 960, height: 540 });
  const arts = [0, 1].map(() => S.el('div', { class: 'art-bg' }, S.el('i'))), veils = [['low', 2, 256], ['side', 480, 270]].map(([n, width, height]) => S.el('canvas', { class: 'veil ' + n, width, height })); // küçük tuval, büyütülerek gösterilir: yeniden boyanmaz
  [canvas, fall, arts[0], arts[1]].concat(veils).forEach(e => root.appendChild(e));

  /* Çizilen küçük resim ekran kartına doku olarak verilir (bitmaprenderer): sıradan 2d tuvali TV tam ekran boyayıp her görünüşünde yeniden boyuyor (115 ms). */
  function ink(c, draw) {
    if (!window.OffscreenCanvas) { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); return draw(g); }
    const o = new OffscreenCanvas(c.width, c.height); draw(o.getContext('2d')); c.getContext('bitmaprenderer').transferFromImageBitmap(o.transferToImageBitmap());
  }
  /* low: aşağı inince gelen koyuluk. Gökyüzünde zaten olan karartmanın üstüne yalnızca eksiği eklenir; Canlı TV'de gökyüzü yok, tamamı çizilir. */
  let lowed = '';
  function lower(phase, whole) {
    if (lowed === phase + whole) return; lowed = phase + whole;
    const [c1, a1, c2, a2] = VEIL[phase]; ink(veils[0], g => { for (let i = 0; i < 256; i++) {
      const t = (i + .5) / 256, s = Math.min(1, t / .75), al = a1 + (a2 - a1) * s, ab = whole ? 0 : t < .24 ? a1 * (1 - t / .24) : t > .46 ? a2 * (t - .46) / .54 : 0, cb = t < .35 ? c1 : c2, a = 1 - (1 - al) / (1 - ab); if (a < .004) continue;
      const c = c1.map((v, k) => Math.max(0, Math.min(255, Math.round((v * a1 * (1 - s) + c2[k] * a2 * s - cb[k] * ab * (1 - a)) / a)))); g.fillStyle = 'rgba(' + c.join() + ',' + a.toFixed(4) + ')'; g.fillRect(0, i, 2, 1);
    } });
  }
  /* Üst üste düz geçişler: [yön, [yer, saydamlık], …]; yön down, up ya da right. İlk yazılan en altta. */
  const shade = (c, rgb, list) => ink(c, g => list.forEach(([way, ...stops]) => {
    const w = c.width, h = c.height, l = way === 'right' ? g.createLinearGradient(0, 0, w, 0) : way === 'up' ? g.createLinearGradient(0, h, 0, 0) : g.createLinearGradient(0, 0, 0, h);
    stops.forEach(([p, a]) => l.addColorStop(p, 'rgba(' + rgb + ',' + a + ')')); g.fillStyle = l; g.fillRect(0, 0, w, h);
  }));
  shade(veils[1], '5,8,28', [['down', [0, .45], [.18, 0]], ['up', [.05, .95], [.4, .5], [.66, .04]], ['right', [0, .82], [.46, .36], [.74, 0]]]);

  let gl, prog, drawn = '';
  function setup() {
    gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false, alpha: false }); if (!gl) return false;
    prog = gl.createProgram();
    [[gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }'], [gl.FRAGMENT_SHADER, FRAG]].forEach(([t, src]) => { const sh = gl.createShader(t); gl.shaderSource(sh, src); gl.compileShader(sh); if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(sh)); gl.attachShader(prog, sh); });
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return false; }
    gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0); return true;
  }
  function draw(phase, kind) {
    if (drawn === phase + kind) return; drawn = phase + kind;
    const L = LIGHT[phase], A = AIR[kind], g = GREY[kind] || 0, V = VEIL[phase], rgba = (c, a) => 'rgba(' + c.join() + ',' + a + ')';
    root.style.background = 'linear-gradient(180deg,' + rgba(V[0], V[1]) + ',' + rgba(V[0], 0) + ' 24%,' + rgba(V[2], 0) + ' 46%,' + rgba(V[2], V[3]) + '),linear-gradient(180deg,' + L.zen + ',' + L.mid + ' 55%,' + L.hor + ')';
    if (!gl && !setup()) { canvas.style.display = 'none'; return; }
    root.style.background = '#060a20';
    const lum = c => c[0] * .3 + c[1] * .55 + c[2] * .15, dim = phase === 'night' ? .7 : kind === 'rain' || kind === 'storm' ? .66 : .92;
    const col = (n, k) => { const c = hex(L[n]), l = lum(c), t = [l * .9, l * .98, l * 1.12]; return c.map((v, i) => (v + (t[i] - v) * g * (k || 1)) * (g ? 1 - (1 - dim) * g : 1)); };
    const U = (n, v) => { const u = gl.getUniformLocation(prog, n); v.length === 3 ? gl.uniform3f(u, v[0], v[1], v[2]) : v.length === 2 ? gl.uniform2f(u, v[0], v[1]) : gl.uniform1f(u, v[0]); };
    U('R', [canvas.width, canvas.height]); ['zen', 'mid', 'hor', 'lit', 'dark'].forEach(n => U(n, col(n))); U('sunC', hex(L.sunC).map(v => v * (1 - g * .8)));
    U('sun', L.sun); U('th', [A[0]]); U('soft', [A[1]]); U('op', [A[2]]); U('haze', [A[3]]); U('night', [L.night * (g ? .15 : 1)]); U('disc', [0]); U('seed', [2.4]); U('vt', V[0].map(v => v / 255)); U('vb', V[2].map(v => v / 255)); U('va', [V[1], V[3]]);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  let bits = [], raf = 0, last = 0;
  function rainfall(kind) {
    cancelAnimationFrame(raf); raf = 0; fall.style.display = 'none';
    const g = fall.getContext('2d'); g.clearRect(0, 0, 960, 540);
    if ((kind !== 'rain' && kind !== 'snow' && kind !== 'storm') || S.lite || (sky.mode !== 'home' && sky.mode !== 'town') || root.classList.contains('arted') || document.hidden || document.body.classList.contains('playing')) return;
    fall.style.display = ''; const snow = kind === 'snow'; bits = Array.from({ length: 70 }, () => ({ x: Math.random() * 1000, y: Math.random() * 540, v: snow ? .5 + Math.random() * .8 : 9 + Math.random() * 6, r: 1 + Math.random() * 1.8 }));
    const step = t => {
      raf = requestAnimationFrame(step); if (t - last < 32) return; last = t;
      g.clearRect(0, 0, 960, 540); g.fillStyle = '#fff'; g.strokeStyle = 'rgba(210,232,255,.5)'; g.lineWidth = 1; g.beginPath();
      for (const b of bits) { b.y += b.v; b.x -= snow ? Math.sin(b.y / 40 + b.r * 9) * .4 : 1.6; if (b.y > 545) { b.y = -12; b.x = Math.random() * 1000; } if (snow) { g.moveTo(b.x, b.y); g.arc(b.x, b.y, b.r, 0, 7); } else { g.moveTo(b.x, b.y); g.lineTo(b.x + 2, b.y - 11); } }
      snow ? g.fill() : g.stroke();
    };
    raf = requestAnimationFrame(step);
  }

  /* Görsel ayrı iş parçacığında, çözülürken küçültülür ve kopyalanmadan tuvale verilir. TV'de ölçüldü: 4K bir görsel başka
     her yolda ekranı 200-600 ms donduruyor. Kırpmayı CSS yapar (object-fit). Son dört tuval hazır tutulur. */
  /* soft: bulanık zemin burada bir kez pişer; CSS bulanıklığı her karede yeniden hesaplanıyordu. */
  const WORK = 'onmessage=function(e){var d=e.data;createImageBitmap(d.b,{resizeWidth:d.w,resizeQuality:"medium"}).then(function(o){var s=false;if(d.soft&&self.OffscreenCanvas){var c=new OffscreenCanvas(320,180),g=c.getContext("2d");if("filter" in g){var h=352*o.height/o.width,y;if(h<198)h=198;y=Math.min(-9,(180-h)*.3);g.filter="blur(7px) saturate(1.35)";g.drawImage(o,-16,y,352,h);o.close();o=c.transferToImageBitmap();s=true}}postMessage({id:d.id,o:o,s:s},[o])}).catch(function(x){postMessage({id:d.id,x:String(x)})})}';
  const jobs = new Map(), ready = new Map(); let worker, job = 0;
  function crew() {
    if (worker !== undefined) return worker;
    try {
      worker = window.createImageBitmap && window.ImageBitmapRenderingContext ? new Worker(URL.createObjectURL(new Blob([WORK], { type: 'text/javascript' }))) : null;
      if (worker) {
        worker.onmessage = e => { const f = jobs.get(e.data.id); jobs.delete(e.data.id); if (f) f(e.data); };
        worker.onerror = () => { worker = null; jobs.forEach(f => f({ x: 'worker' })); jobs.clear(); };
      }
    } catch (e) { worker = null; }
    return worker;
  }
  const plain = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => ok(i)); i.onerror = no; i.src = url; });
  const shrink = (b, w, soft) => new Promise((ok, no) => {
    if (!crew()) return no(new Error('worker')); const id = ++job;
    jobs.set(id, d => { if (!d.o) return no(new Error(d.x)); const c = S.el('canvas'); c.width = d.o.width; c.height = d.o.height; c.getContext('bitmaprenderer').transferFromImageBitmap(d.o); c.baked = d.s; ok(c); });
    worker.postMessage({ id, b, w, soft });
  });
  function picture(url, sharp) {
    const key = (sharp ? 's' : 'b') + url; if (ready.has(key)) { const p = ready.get(key); ready.delete(key); ready.set(key, p); return p; }
    const p = fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(b => shrink(b, sharp ? 1600 : 480, !sharp)).catch(() => plain(url));
    ready.set(key, p); p.catch(() => ready.delete(key));
    if (ready.size > 4) ready.delete(ready.keys().next().value);
    return p;
  }

  let front = 0, want = '';
  const sky = S.sky = {
    el: root, mode: 'home', shade,
    paint() {
      const p = S.weather.phase(), k = S.weather.sky();
      root.dataset.phase = p; root.dataset.kind = k; document.body.dataset.phase = p; document.body.dataset.kind = k;
      draw(p, k); lower(p, this.mode === 'live'); rainfall(k);
    },
    set(mode) { root.classList.remove('deep', 'calm'); if (this.mode !== mode) { this.mode = mode; root.dataset.mode = mode; if (mode !== 'art') this.art(null); if (mode !== 'live') this.hole(null); this.paint(); } },
    /* Görsel küçük bir katmanda bulanıklaştırılıp büyütülür: TV'yi yormadan cam arkası derinliği verir. */
    art(url, sharp, alt) {
      const key = (url || '') + (sharp ? '#' : ''); if (key === want) return; want = key;
      const show = src => {
        if (want !== key) return;
        const next = arts[1 - front], old = arts[front]; front = 1 - front;
        next.firstChild.textContent = ''; if (src) next.firstChild.appendChild(src);
        const how = (sharp ? ' sharp' : '') + (src && src.baked ? ' baked' : ''); next.className = 'art-bg from' + how; void next.offsetWidth; next.className = 'art-bg' + (src ? ' on' : '') + how; old.className = old.className.replace(' on', ' gone');
        root.classList.toggle('arted', !!src); rainfall(S.weather.sky());
      };
      if (!url || !/^https?:/i.test(url)) return show(null);
      picture(url, sharp).then(show, () => { if (want === key) { if (alt && alt !== url) this.art(alt); else show(null); } });
    },
    warm(url, sharp) { return /^https?:/i.test(url || '') ? picture(url, sharp).then(() => {}, () => {}) : Promise.resolve(); },
    /* Video, sayfanın altındaki katmanda oynar; gökyüzünde yuvarlak köşeli bir pencere açar. */
    hole(r, rad) {
      root.style.visibility = r && r.w >= 1920 ? 'hidden' : ''; if (!r || r.w >= 1920) { root.style.clipPath = ''; return; }
      const X = v => (v / 19.2).toFixed(3) + 'vw', pts = ['0 0', '100% 0', '100% 100%', '0 100%', '0 0'], c = [];
      [[r.x + r.w - rad, r.y + rad, -90], [r.x + r.w - rad, r.y + r.h - rad, 0], [r.x + rad, r.y + r.h - rad, 90], [r.x + rad, r.y + rad, 180]].forEach(([cx, cy, a0]) => { for (let a = 0; a <= 90; a += 15) { const t = (a0 + a) * Math.PI / 180; c.push(X(cx + rad * Math.cos(t)) + ' ' + X(cy + rad * Math.sin(t))); } });
      root.style.clipPath = 'polygon(evenodd, ' + pts.concat(c, c[0], '0 0').join(', ') + ')';
    }
  };
  root.dataset.mode = 'home';
  document.addEventListener('visibilitychange', () => sky.paint());
  S.weather.on(() => sky.paint());
  sky.paint();
})();
