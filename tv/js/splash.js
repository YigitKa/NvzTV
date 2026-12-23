'use strict';
/* Açılış: Nevzat yana bakıyordur (yüzü görünür); seni duyar, başını çevirir, göz kırpıp aşağı kaçar. Model js/nevzat.js içinde. */
(function () {
  const D = S.nevzat, STARE = 1650, LEAVE = 2270, END = 2850, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (t, a, b) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  /* Hedefi biraz geçip geri oturan dönüş */
  const spring = (t, a, b) => { const x = clamp((t - a) / (b - a), 0, 1); return x === 1 ? 1 : 1 - Math.pow(1 - x, 3) * Math.cos(x * 3.6); };
  /* Yavaş kalkan baş dönüşü */
  const swing = (t, a, b) => { const x = clamp((t - a) / (b - a), 0, 1); return spring(.35 * x + .65 * x * x * (3 - 2 * x), 0, 1); };
  const bump = (t, a, len) => { const x = (t - a) / len; return x <= 0 || x >= 1 ? 0 : Math.sin(x * Math.PI); };

  /* t (ms) anındaki duruş. away: SIDE yana, 0 önden (1 olsa arkası dönük olurdu). */
  const SIDE = .36;
  function pose(t) {
    const away = SIDE * (1 - swing(t, 400, 1590)), late = SIDE * (1 - swing(t, 455, 1645)), wide = ease(t, 1080, 1360), go = ease(t, 2270, 2630);
    return {
      away, gaze: ease(t, 430, 560) * (1 - ease(t, 640, 1080)) - (1 - ease(t, 430, 560)) * .8, slit: 1 - wide,
      earL: 9 * bump(t, 170, 190) + 6 * bump(t, 330, 150) + 24 * (away - late) - 5 * bump(t, 1110, 420), earR: -24 * (away - late) + 6 * bump(t, 1110, 420),
      lid: bump(t, 1830, 230), y: -9 * bump(t, 1090, 520) - 12 * bump(t, 2140, 260) + 640 * go * go, body: -5 * bump(t, 2140, 260) + 560 * go * go, gone: clamp((t - 2320) / 500, 0, 1)
    };
  }

  /* 4×4 matrisler (sütun sıralı) */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; return o; };
  const move = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  const size = (x, y, z) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
  const turn = (axis, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return new Float32Array(axis === 'x' ? [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1] : axis === 'y' ? [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1] : [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
  const about = (p, m) => mul(mul(move(p[0], p[1], p[2]), m), move(-p[0], -p[1], -p[2]));

  /* Göz yüzün eğiminde durur (e: x, y, z, eğim x, eğim y): kayarken ve büyürken o düzlemde kalır. */
  const onEye = (e, x, y, w, h) => { const m = size(w, h, 1); m[2] = e[3] * (w - 1); m[6] = e[4] * (h - 1); return mul(move(x, y, e[3] * x + e[4] * y), about(e, m)); };

  const VS = 'attribute vec3 p,q,a,b;uniform mat4 m;uniform float k,g;uniform vec4 v;uniform float f;varying vec3 c;varying float o;void main(){float d=clamp(g*2.-q.z,0.,1.);vec4 w=m*vec4(mix(p.xy,q.xy,d),p.z,1.);float h=(2200.-w.z)/2200.;gl_Position=vec4((w.x-v.x)*v.z,(v.y-w.y)*v.w,-w.z/1200.*h,h);c=mix(a,b,k);o=clamp((f-w.y)/60.,0.,1.);}';
  const FS = 'precision mediump float;uniform vec3 n;varying vec3 c;varying float o;void main(){gl_FragColor=vec4(c*n*o,o);}';
  /* Gece ışığı, düzey 0 1 2: zemin neredeyse söner, Nevzat ay ışığında kalır, gözleri biraz seçilir. */
  const LIGHT = { zemin: [[1, 1, 1], [.13, .15, .24], [.035, .045, .085]], tuy: [[1, 1, 1], [.4, .42, .54], [.17, .185, .26]], goz: [[1, 1, 1], [.62, .66, .56], [.4, .44, .34]] };
  const lit = (l, v) => { v = Math.max(0, Math.min(2, v)); const i = Math.min(1, Math.floor(v)), k = v - i; return l[i].map((x, n) => x + (l[i + 1][n] - x) * k); };
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

  function scene(canvas) {
    const gl = canvas.getContext('webgl', { antialias: true, alpha: true, depth: true }); if (!gl) return null;
    const pr = gl.createProgram(); [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(([t, src]) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(pr, s); });
    ['p', 'q', 'a', 'b'].forEach((n, i) => gl.bindAttribLocation(pr, i, n)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr); const U = {}; ['m', 'k', 'g', 'v', 'f', 'n'].forEach(n => { U[n] = gl.getUniformLocation(pr, n); });
    const count = D.parts.reduce((a, b) => a + b, 0), raw = new Int16Array(bytes(D.pos).buffer), pos = new Float32Array(raw.length);
    for (let i = 0; i < raw.length; i++) pos[i] = raw[i] / (i % 6 === 5 ? 1000 : 10);
    const pb = gl.createBuffer(), cb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.bufferData(gl.ARRAY_BUFFER, bytes(D.col), gl.STATIC_DRAW); [0, 1, 2, 3].forEach(i => gl.enableVertexAttribArray(i));
    gl.clearColor(0, 0, 0, 0); gl.depthFunc(gl.LEQUAL);
    const first = []; D.parts.reduce((a, n, i) => { first[i] = a; return a + n; }, 0);
    return {
      canvas,
      /* Görünen alan: ortası (x, y), yüksekliği H. fade: gövdenin altta silinmeye bittiği yer. */
      view(x, y, H, fade) { gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform4f(U.v, x, y, 2 * canvas.height / canvas.width / H, 2 / H); gl.uniform1f(U.f, fade || 1e5); return this; },
      draw(s) {
        const [yaw, pitch, roll] = s.look || D.turn.map(v => v * s.away), at = clamp(yaw >= 0 ? D.front * (1 - yaw / D.turn[0]) : D.front - yaw / D.left, 0, D.poses - 1), i = Math.min(D.poses - 2, Math.floor(at)); gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.vertexAttribPointer(2, 3, gl.UNSIGNED_BYTE, true, 0, i * count * 3); gl.vertexAttribPointer(3, 3, gl.UNSIGNED_BYTE, true, 0, (i + 1) * count * 3); gl.uniform1f(U.k, at - i);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
        const part = (n, m, g) => { gl.uniform3fv(U.n, lit(n === 0 ? LIGHT.zemin : n >= 5 && n < 9 ? LIGHT.goz : LIGHT.tuy, s.night || 0)); gl.uniformMatrix4fv(U.m, false, m); gl.uniform1f(U.g, g || 0); gl.drawArrays(gl.TRIANGLES, first[n], D.parts[n]); };
        const head = mul(move(0, s.y, 0), about(D.pivot, mul(turn('z', roll), mul(turn('x', pitch), turn('y', yaw)))));
        if (s.gone !== undefined) { if (s.at) this.view(334, 276, 600); part(0, about([334, 276, 0], size(1.25, 1.25, 1)), s.gone); } if (s.at) this.view(...s.at); part(1, move(0, s.body, 0)); part(2, head);
        part(3, mul(head, about([180, 235, -10], turn('z', s.earL)))); part(4, mul(head, about([455, 225, -10], turn('z', s.earR))));
        D.eyes.forEach((e, n) => { const g = s.eyes || [s.gaze * -11 * s.slit, 0], l = 1 - .3 * s.slit, side = clamp(yaw / 34, -1, 1); part(5 + n, mul(head, onEye(e, g[0], g[1], 1 - .62 * s.slit, 1 - .2 * s.slit))); part(7 + n, mul(head, onEye(e, g[0] * .5 - 7 * side, g[1] * .5, l, l))); });
        if (s.lid > .02 && Math.abs(yaw) < 40) { gl.disable(gl.DEPTH_TEST); part(9, head, s.lid / 2); part(10, head, s.lid / 2); }
      }
    };
  }

  const splash = S.splash = {
    pose, END, make: scene, scene: null, on: false, t: 0, log: [], quiet: Promise.resolve(),
    show() {
      if (!D || document.hidden) return;
      const c = S.el('canvas', { id: 'splash', 'aria-hidden': 'true' }); c.width = 1920; c.height = 1080;
      try { this.scene = scene(c); } catch (e) { console.warn('Açılış çizilemedi', e); }
      if (!this.scene) return;
      this.scene.view(334, 276, 600); this.el = c; this.on = true; this.t = 0; this.quiet = new Promise(ok => { this.hush = ok; });
      document.body.classList.add('splash'); document.body.appendChild(c); this.scene.draw(pose(0));
    },
    /* Ağır iş (arkadaki ekranın ilk çizimi, logolar) Nevzat sana hareketsiz bakarken yapılır; bitince göz kırpar ve çekilir.
       work: o sırada yapılacak iş, söz döndürür. Takılan bir kare hareketi atlatmasın diye zaman en çok 50 ms ilerler. */
    run(work) {
      if (!this.on) return Promise.resolve();
      return new Promise(done => {
        this.done = done; let phase = 0, last = 0, calm = 0, from = performance.now(), ready = false;
        const step = now => {
          if (!this.on) return;
          const dt = last ? now - last : 0; last = now; calm = dt && dt < 60 ? calm + 1 : 0; requestAnimationFrame(step);
          if (phase === 0) { if (calm < 2 && now - from < 1200) return; phase = 1; }
          if (phase === 1 && this.t >= STARE) { phase = 2; from = now; calm = 0; this.reveal(); work().then(() => { ready = true; }, () => { ready = true; }); if (this.t < LEAVE) this.t = STARE; }
          if (phase === 2) { if (!(ready && calm > 2) && now - from < 3500 && this.t < LEAVE) return; phase = 3; this.held = Math.round(now - from); }
          this.log.push(Math.round(dt)); this.t += Math.min(50, dt);
          if (this.t >= END) return this.end();
          this.scene.draw(pose(this.t));
        };
        requestAnimationFrame(step);
      });
    },
    reveal() { document.body.classList.remove('splash'); this.hush(); },
    skip() { if (this.on) this.t = Math.max(this.t, LEAVE); },
    /* Film ya da link açılırsa beklemeden çekil. */
    end() { if (!this.on) return; this.on = false; this.reveal(); this.el.remove(); S.cat.adopt(this.scene); this.scene = this.el = null; if (this.done) this.done(); }
  };
  if (!window.SAYFA) splash.show(); // bilgisayardaki sayfa yalnızca modeli kullanır
})();
