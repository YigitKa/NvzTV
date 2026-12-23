'use strict';
/* Saatin yanındaki Nevzat: seçili kutuya bakar; üzerinde durulunca tam ekrana geçip ekran koruyucu olur.
   Küçükken yalnızca bakışı değişirken ya da göz kırparken çizilir. */
(function () {
  const el = S.el, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), deg = 180 / Math.PI, HOLD = 900, IN = 1000, OUT = 480;
  const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  /* Kutunun Nevzat'a göre yeri (ekran genişliğinin 1920'de biri) -> baş [sağ, yukarı] derece ve gözlerin kayması */
  const aim = (dx, dy) => ({ yaw: clamp(Math.atan2(dx, 620) * deg * .42, -27, 27), pitch: clamp(-Math.atan2(dy, 760) * deg * .42, -20, 10), ex: clamp(dx / 90, -8, 8), ey: clamp(dy / 110, -4, 6) });

  /* Ekran koruyucudaki hareketler: [süre ms, hedef]. Yazılmayan her şey 0: karşıya, sana bakar. slit 1 ince, 0 kocaman gözbebeği; shut göz kapağı; y aşağı. */
  const ME = { night: 0, yaw: 0, pitch: 0, roll: 0, ex: 0, ey: 0, slit: .3, shut: 0, y: 0 };
  const ACTS = {
    sag: [[2300, { yaw: 32, pitch: -3, roll: -3, ex: 8 }]], sol: [[2300, { yaw: -32, pitch: -4, roll: 4, ex: -8 }]], yukari: [[2200, { pitch: 10, yaw: -12, ey: -4, slit: .1 }]],
    egik: [[2400, { roll: 15, yaw: -6, slit: 0 }]], egik2: [[2200, { roll: -13, yaw: 7, slit: 0 }]], omuz: [[700, { yaw: 24, ex: 8 }], [2600, { yaw: 44, pitch: 1, roll: -4, ex: 5 }]],
    uyku: [[1500, { shut: .5, pitch: -6 }], [4200, { shut: 1, pitch: -13, roll: 4, y: 12 }], [900, { slit: 0, y: -8 }]], saklan: [[1200, { y: 520 }], [1900, { y: 215, slit: 0, ey: -3 }], [700, { y: 520 }]]
  };
  const busy = () => document.body.classList.contains('playing'); // tam ekran video ya da konsol (views.js Plug.still)
  const names = Object.keys(ACTS);
  /* Küçük Nevzat 10 saniye ilgisiz kalınca dalar: sağa, sola, tavana ve sana bakar. [ağırlık, bakış] */
  const BORED = 10000, YOU = { yaw: 0, pitch: 0, ex: 0, ey: 0, roll: 0 };
  const ROAM = { you: YOU, tilt: { yaw: 0, pitch: -1, ex: 0, ey: 0, roll: 13 }, left: { yaw: -27, pitch: -2, ex: -8, ey: 0, roll: 3 }, right: { yaw: 27, pitch: -2, ex: 8, ey: 0, roll: -3 }, up: { yaw: 10, pitch: 9, ex: 3, ey: -4, roll: 0 }, down: { yaw: -12, pitch: -16, ex: -4, ey: 5, roll: 0 } };
  const places = Object.keys(ROAM);
  /* Bekleme ekranı ne kadar karanlık: gündüz 0, akşam 1, gece yarısına doğru ve sabaha kadar 2. */
  const darkness = (mode, phase, h) => (mode === 'off' ? 0 : h >= 23 || h < 6 ? 2 : mode === 'on' || phase === 'night' || h >= 21 || h < 7 ? 1 : 0);
  /* Kritik sönümlü yay: yumuşak kalkar, yumuşak durur. */
  const glide = (o, k, to, sec, dt) => { const w = 2 / sec, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), d = o[k] - to, v = o.v[k] || 0, q = (v + w * d) * dt; o.v[k] = (v - w * q) * e; o[k] = to + (d + q) * e; };

  const cat = S.cat = {
    aim, ACTS, ROAM, darkness, el: el('div', { class: 'cat f', tabindex: '-1', role: 'button', 'aria-label': 'Nevzat' }), scene: null, want: aim(-700, 500), now: null, run: false, blink: 0, rise: 0, full: null,
    /* Açılıştaki tuvali devralır: model TV'nin belleğine bir kez yüklenir. */
    adopt(scene) {
      if (this.scene || !scene) return;
      this.scene = scene; scene.canvas.id = ''; this.seat(); this.now = Object.assign({}, this.want, { yaw: 0, pitch: 0 }); this.rise = 1; this.wake(); this.later();
    },
    seat() { const c = this.scene.canvas; c.width = 320; c.height = 280; this.scene.view(330, 282, 490, 520); this.el.appendChild(c); },
    start() {
      this.el.run = () => this.open();
      document.addEventListener('focusin', e => { clearTimeout(this.hold); if (e.target === this.el) this.hold = setTimeout(() => this.open(), HOLD); this.look(e.target); this.stir(); });
      document.addEventListener('keydown', () => this.stir(), true); this.stir();
      if (!S.splash.on && S.nevzat && !this.scene) { try { this.adopt(S.splash.make(el('canvas'))); } catch (e) { console.warn('Nevzat çizilemedi', e); } }
    },
    /* Yer, kaydırma bitince bir daha okunur; kutular odaklanınca kayıyor. */
    look(t) {
      clearTimeout(this.again); this.target = t; const see = () => {
        if (!this.scene || !this.target || document.hidden || busy()) return;
        const a = this.el.getBoundingClientRect(), b = this.target.getBoundingClientRect(), k = 1920 / innerWidth; if (!a.width || !b.width) return;
        this.want = aim((b.left + b.width / 2 - a.left - a.width / 2) * k, (b.top + b.height / 2 - a.top - a.height / 2) * k); this.wake();
      };
      requestAnimationFrame(see); this.again = setTimeout(see, 420);
    },
    /* Her tuşta dikkati yerine gelir; sonra yeniden 10 saniye sayılır. */
    stir() { clearTimeout(this.bored); if (this.roam) { this.roam = ''; this.look(this.target || document.activeElement); } this.bored = setTimeout(() => this.drift(), BORED); },
    drift() {
      clearTimeout(this.bored); if (!this.scene || this.full || document.hidden || busy() || S.app.detail) { this.roam = ''; this.bored = setTimeout(() => this.drift(), BORED); return; }
      let to; if (this.roam && this.roam !== 'you' && Math.random() < .5) to = 'you'; else do to = places[Math.floor(Math.random() * places.length)]; while (to === this.roam);
      this.roam = to; this.want = ROAM[to]; if (Math.random() < .35) this.blink = 1; this.wake(); this.bored = setTimeout(() => this.drift(), 1500 + Math.random() * (to === 'you' ? 3200 : 1900));
    },
    later() { clearTimeout(this.nap); this.nap = setTimeout(() => { if (!document.hidden && !busy()) { this.blink = 1; this.wake(); } this.later(); }, 3500 + Math.random() * 5500); },
    wake() { if (this.run || !this.scene || this.full) return; this.run = true; this.last = 0; requestAnimationFrame(t => this.step(t)); },
    step(t) {
      if (this.full) { this.run = false; return; }
      if (this.last && t - this.last < 28) { requestAnimationFrame(x => this.step(x)); return; } // saniyede 30 kez yeter: her karede çizmek gezinmeyi yavaşlatıyor
      const dt = this.last ? Math.min(60, t - this.last) : 16, n = this.now, w = this.want, slow = this.roam ? 2 : 1; this.last = t;
      const go = (k, ms) => { const to = w[k] || 0, d = to - (n[k] || 0); n[k] = Math.abs(d) < .12 ? to : (n[k] || 0) + d * (1 - Math.exp(-dt / ms)); return n[k] !== to; };
      let more = [go('ex', 55), go('ey', 55), go('yaw', 130 * slow), go('pitch', 130 * slow), go('roll', 170 * slow)].some(Boolean); // önce gözler, sonra baş
      if (this.blink > 0) { this.blink = Math.max(0, this.blink - dt / 230); more = true; }
      if (this.rise > 0) { this.rise = Math.max(0, this.rise - dt / 520); more = true; }
      const up = this.rise * this.rise * 520, lag = clamp(w.yaw - n.yaw, -30, 30) * .3;
      this.scene.draw({ look: [n.yaw, n.pitch, n.yaw * -.12 + n.roll], eyes: [n.ex, n.ey], slit: this.roam ? .05 : .2, earL: lag, earR: lag, lid: Math.sin(this.blink * Math.PI), y: up, body: up });
      if (more) requestAnimationFrame(x => this.step(x)); else this.run = false;
    },

    /* ---- Tam ekran ---- */
    open() {
      clearTimeout(this.hold); if (this.full || !this.scene || document.hidden || S.player.active || S.splash.on) return;
      const r = this.el.getBoundingClientRect(), k = 1080 / innerHeight, c = this.scene.canvas, time = el('div', { class: 'clock' }), wx = el('div', { class: 'out' }), box = el('div', { id: 'nevzat', 'aria-hidden': 'true' }, [el('div', { class: 'say' }, [wx, time])]);
      this.roam = ''; if (S.app.page && S.app.page.rest) S.app.page.rest(true);
      const f = this.full = { el: box, time, wx, from: { s: r.height * k / 490, x: (r.left + r.width / 2) * k, y: (r.top + r.height / 2) * k }, t: 0, out: 0, last: 0, age: 0, queue: [[1700, {}]], act: '', next: 1500, ear: 0, earAt: 2600, side: 1, frames: [] };
      f.n = Object.assign({ v: {} }, ME, { yaw: this.now.yaw, pitch: this.now.pitch, ex: this.now.ex, ey: this.now.ey }); f.to = ME; f.left = 0;
      c.width = 1920; c.height = 1080; box.insertBefore(c, box.firstChild); this.clock(); document.body.appendChild(box); f.tick = setInterval(() => this.clock(), 5000);
      this.saver(false); requestAnimationFrame(t => this.play(t));
    },
    /* TV'nin kendi ekran koruyucusu bizimkinin üstüne açılmasın; kapanınca eski düzene dönülür. */
    saver(on) { try { const a = webapis.appcommon, s = a.AppCommonScreenSaverState; a.setScreenSaver(on ? s.SCREEN_SAVER_ON : s.SCREEN_SAVER_OFF); } catch (e) { /* TV dışında yok */ } },
    clock() { const f = this.full, c = document.querySelector('nav .clock'); if (f.time.innerHTML !== c.innerHTML) f.time.innerHTML = c.innerHTML; f.dark = darkness(S.prefs.night, S.weather.phase(), new Date().getHours()); f.el.classList.toggle('night', f.dark > 0); f.el.classList.toggle('deep', f.dark > 1); this.sky(f); },
    /* Hava: şimdi, bugünün en yükseği ve en düşüğü; akşamdan sonra yarın. */
    sky(f) {
      const W = S.weather, d = W.data; if (!d || !W.fresh()) { f.wx.textContent = ''; f.wxAt = 0; return; } const late = new Date().getHours() >= 18; if (f.wxAt === d.at + (late ? 1 : 0)) return; f.wxAt = d.at + (late ? 1 : 0); f.wx.textContent = '';
      const i = Math.max(0, d.days.findIndex(x => Math.abs(x.at - Date.now()) < 12.5 * 3600e3)), day = d.days[i + (late ? 1 : 0)] || d.days[i], deg = v => Math.round(v) + '°';
      [S.wicon(d.now.code, d.now.day), el('b', { text: deg(d.now.t) }), el('div', {}, [el('p', { text: W.label(d.now.code) }), el('p', { class: 'range' }, [el('span', { text: S.t(late ? 'Tomorrow' : 'Today') }), S.icon('up'), el('span', { text: deg(day.max) }), S.icon('down'), el('span', { text: deg(day.min) }), late && day.code !== d.now.code ? el('span', { text: W.label(day.code) }) : null])])].forEach(x => f.wx.appendChild(x));
    },
    /* now: hareketsiz, hemen kapat (film, link, başka uygulama) */
    close(now) {
      clearTimeout(this.hold); const f = this.full; if (!f) return; document.body.classList.remove('kedi'); f.el.classList.remove('on');
      if (!now) { if (!f.out) { f.out = 1; f.t = Math.min(f.t, IN); f.n.v = {}; } return; }
      clearInterval(f.tick); f.el.remove(); this.full = null; this.seat(); this.saver(true); this.stir(); if (S.app.page && S.app.page.rest) S.app.page.rest(false);
      Object.assign(this.now, { yaw: clamp(f.n.yaw, -27, 27), pitch: f.n.pitch, ex: f.n.ex, ey: f.n.ey }); this.run = false; this.wake(); this.later();
    },
    plan(f) {
      if (!f.queue.length) { let a; do a = f.dark && Math.random() < .3 ? 'uyku' : names[Math.floor(Math.random() * names.length)]; while (a === f.act); f.act = a; f.queue = ACTS[a].concat([[1300 + Math.random() * 1700, { slit: Math.random() < .5 ? 0 : .45 }]]); }
      const [ms, to] = f.queue.shift(); f.left = ms; f.to = Object.assign({}, ME, to);
    },
    play(t) {
      const f = this.full; if (!f) return; if (document.hidden || S.player.active) return this.close(true);
      requestAnimationFrame(x => this.play(x)); const gap = f.last ? t - f.last : 16;
      const dt = Math.min(50, gap); f.last = t; f.frames.push(Math.round(gap)); if (f.frames.length > 600) f.frames.shift();
      f.t += f.out ? -dt * IN / OUT : dt; f.age += dt; if (f.out && f.t <= 0) return this.close(true);
      if (!f.out && f.t >= IN && !f.on) { f.on = true; document.body.classList.add('kedi'); f.el.classList.add('on'); }
      if (f.out) f.to = Object.assign({}, ME, this.want); else if ((f.left -= dt) <= 0) this.plan(f);
      const n = f.n, s = dt / 1000, far = Math.abs(f.to.yaw - n.yaw) > 60;
      glide(n, 'ex', f.to.ex, .12, s); glide(n, 'ey', f.to.ey, .12, s); glide(n, 'yaw', f.to.yaw, far || Math.abs(n.v.yaw || 0) > 90 ? .42 : .3, s); glide(n, 'pitch', f.to.pitch, .34, s); glide(n, 'roll', f.to.roll, .36, s); glide(n, 'slit', f.to.slit, .22, s); glide(n, 'shut', f.to.shut, .3, s); glide(n, 'y', f.to.y, .26, s); glide(n, 'night', f.dark, 1.1, s);
      if ((f.next -= dt) <= 0 && !f.blink) { f.blink = 1; f.next = Math.random() < .2 ? 260 : 2200 + Math.random() * 3800; } if (f.blink) f.blink = Math.max(0, f.blink - dt / 230);
      if ((f.earAt -= dt) <= 0) { f.ear = 1; f.side = Math.random() < .5 ? 0 : 1; f.earAt = Math.random() < .35 ? 330 : 1800 + Math.random() * 3600; } if (f.ear) f.ear = Math.max(0, f.ear - dt / 210);
      const p = smooth(f.t / IN), a = f.from, z = Math.exp(Math.log(a.s) + (Math.log(1.8) - Math.log(a.s)) * p), x = a.x + (1221 - a.x) * p, y = a.y + (551 - a.y) * p, breath = Math.sin(f.age / 900) * p, twitch = 10 * Math.sin(f.ear * Math.PI), lag = clamp((n.v.yaw || 0) * .05, -9, 9);
      this.scene.draw({ at: [330 - (x - 960) / z, 282 - (y - 540) / z, 1080 / z, 520 + 900 * p * p], gone: 1 - smooth((f.t - 120) / (IN - 120)), look: [n.yaw, n.pitch + breath * .7, n.roll], eyes: [n.ex, n.ey], slit: n.slit * (1 - .5 * Math.min(1, n.night)), night: n.night * p,
        earL: (f.side ? 0 : twitch) + lag, earR: (f.side ? -twitch : 0) + lag, lid: Math.max(clamp(n.shut, 0, 1), Math.sin((f.blink || 0) * Math.PI)), y: n.y + breath * 2, body: n.y - breath * 1.5 });
    }
  };
})();
