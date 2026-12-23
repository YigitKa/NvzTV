'use strict';
/* Ankara hava durumu (Open-Meteo: ücretsiz, hesap istemiyor). Son veri saklanır; internet yoksa o gösterilir. */
(function () {
  const PLACE = { name: 'Ankara', lat: 39.93, lon: 32.86 };
  const URL_ = 'https://api.open-meteo.com/v1/forecast?latitude=' + PLACE.lat + '&longitude=' + PLACE.lon +
    '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m&hourly=temperature_2m,weather_code,precipitation_probability,is_day' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max&timezone=Europe%2FIstanbul&forecast_days=7';

  const KIND = c => (c === 0 ? 'clear' : c <= 2 ? 'partly' : c === 3 ? 'cloudy' : c <= 48 ? 'fog' : c >= 95 ? 'storm' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : 'rain');
  const LABEL = { 0: 'Açık', 1: 'Az bulutlu', 2: 'Parçalı bulutlu', 3: 'Kapalı', 45: 'Sisli', 48: 'Kırağılı sis', 51: 'Hafif çisenti', 53: 'Çisenti', 55: 'Yoğun çisenti', 56: 'Donan çisenti', 57: 'Donan çisenti', 61: 'Hafif yağmurlu', 63: 'Yağmurlu', 65: 'Kuvvetli yağmurlu', 66: 'Donan yağmur', 67: 'Donan yağmur', 71: 'Hafif karlı', 73: 'Karlı', 75: 'Yoğun karlı', 77: 'Kar taneli', 80: 'Hafif sağanak', 81: 'Sağanak', 82: 'Kuvvetli sağanak', 85: 'Kar sağanağı', 86: 'Yoğun kar sağanağı', 95: 'Gök gürültülü', 96: 'Dolu ve fırtına', 99: 'Dolu ve fırtına' };

  /* Sunucu Ankara saatini saat dilimsiz verir; TV'nin dilimi ne olursa olsun aynı anı bul. */
  const at = s => Date.parse(s + ':00+03:00');

  const W = S.weather = {
    place: PLACE.name, data: S.db.get('weather', null), listeners: [], label: c => LABEL[c] || 'Açık', kind: KIND,
    on(f) { this.listeners.push(f); },
    async load() {
      try {
        const r = await fetch(URL_, { cache: 'no-store' });
        if (!r.ok) throw new Error(r.status);
        const j = await r.json();
        this.data = {
          at: Date.now(),
          now: { t: j.current.temperature_2m, feels: j.current.apparent_temperature, hum: j.current.relative_humidity_2m, wind: j.current.wind_speed_10m, code: j.current.weather_code, day: !!j.current.is_day },
          hours: j.hourly.time.map((t, i) => ({ at: at(t), t: j.hourly.temperature_2m[i], code: j.hourly.weather_code[i], rain: j.hourly.precipitation_probability[i], day: !!j.hourly.is_day[i] })),
          days: j.daily.time.map((t, i) => ({ at: at(t + 'T12:00'), max: j.daily.temperature_2m_max[i], min: j.daily.temperature_2m_min[i], code: j.daily.weather_code[i], rain: j.daily.precipitation_probability_max[i], rise: at(j.daily.sunrise[i]), set: at(j.daily.sunset[i]) }))
        };
        S.db.set('weather', this.data);
      } catch (e) { console.warn('Hava durumu alınamadı', e); }
      this.listeners.forEach(f => f());
    },
    fresh() { return this.data && Date.now() - this.data.at < 6 * 3600e3; },
    /* Günün evresi gerçek gün doğumu ve batımından gelir. */
    phase() {
      if (this.force) return this.force.phase;
      const n = Date.now(), d = this.data && this.data.days.find(x => Math.abs(x.at - n) < 12.5 * 3600e3);
      const rise = d ? d.rise : new Date().setHours(7, 0, 0, 0), set = d ? d.set : new Date().setHours(18, 30, 0, 0), half = 45 * 60e3;
      return n < rise - half || n > set + half ? 'night' : n < rise + half ? 'dawn' : n > set - half ? 'dusk' : 'day';
    },
    sky() { return this.force ? this.force.kind : this.data ? KIND(this.data.now.code) : 'clear'; },
    next(hours) { const n = Date.now() - 3600e3; return this.data ? this.data.hours.filter(h => h.at > n).slice(0, hours) : []; }
  };

  /* Sıcaklığın rengi: soğuk mavi, ılık yeşil-sarı, sıcak turuncu. */
  const RAMP = [[-12, 232, 88, 78], [0, 205, 96, 72], [8, 178, 62, 66], [15, 92, 58, 66], [21, 47, 98, 66], [28, 28, 98, 64], [38, 4, 94, 64]];
  W.color = t => { let a = RAMP[0], b = a; for (const r of RAMP) { if (r[0] <= t) a = b = r; else { b = r; break; } } const k = a === b ? 0 : (t - a[0]) / (b[0] - a[0]); return 'hsl(' + [0, 1, 2].map(i => Math.round(a[i + 1] + (b[i + 1] - a[i + 1]) * k) + (i ? '%' : '')).join(',') + ')'; };

  /* Hacimli hava simgeleri: ışık yukarıdan gelir, bulutun altı gölgede kalır. */
  let uid = 0;
  S.wicon = function (code, day) {
    const k = KIND(code), id = 'w' + (++uid), u = n => 'url(#' + id + n + ')';
    const lin = (n, st) => '<linearGradient id="' + id + n + '" x1="0" y1="0" x2="0" y2="1">' + st.map(([o, c, a]) => '<stop offset="' + o + '" stop-color="' + c + '"' + (a !== undefined ? ' stop-opacity="' + a + '"' : '') + '/>').join('') + '</linearGradient>';
    const rad = (n, cx, cy, st) => lin(n, st).replace(/linearGradient/g, 'radialGradient').replace('x1="0" y1="0" x2="0" y2="1"', 'cx="' + cx + '" cy="' + cy + '" r=".75"');
    const sun = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r * 1.75 + '" fill="' + u('h') + '"/>' + (r > 13 ? '<g stroke="#ffd257" stroke-width="3.4" stroke-linecap="round">' + [0, 45, 90, 135, 180, 225, 270, 315].map(a => '<path transform="rotate(' + a + ' ' + x + ' ' + y + ')" d="M' + x + ' ' + (y - r - 6.5) + 'v-4.5"/>').join('') + '</g>' : '') + '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + u('s') + '"/>';
    const moon = (x, y, r) => '<circle cx="' + x + '" cy="' + y + '" r="' + r * 1.7 + '" fill="' + u('g') + '"/><path transform="translate(' + x + ' ' + y + ') scale(' + r / 16 + ')" d="M5 -15.200A16 16 0 1 0 15.600 4.500 13.200 13.200 0 0 1 5 -15.200z" fill="' + u('m') + '"/>' + (r > 13 ? '<path d="M46 12l1.300 3.700 3.700 1.300-3.700 1.300L46 22l-1.300-3.700L41 17l3.700-1.300zM54 26l.8 2.200 2.200.8-2.200.8L54 32l-.8-2.200-2.200-.8 2.200-.8z" fill="#fff6cf"/>' : '');
    const orb = day === false ? moon : sun;
    const cloud = (x, y, s, n) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M15.500 42h31.500a12.500 12.500 0 0 0 1.700-24.900A17.500 17.500 0 0 0 15.400 14.200 14 14 0 0 0 15.500 42z" fill="' + u(n) + '"/><path d="M17 20.500A15 15 0 0 1 43 14" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2.400" stroke-linecap="round"/></g>';
    const tear = (x, y) => '<path d="M' + x + ' ' + y + 'c-2.800 4.300-3.800 5.900-3.800 7.700a3.800 3.800 0 0 0 7.600 0c0-1.800-1-3.400-3.800-7.700z" fill="' + u('r') + '"/>';
    const flake = (x, y) => '<g stroke="#fff" stroke-width="2.100" stroke-linecap="round" transform="translate(' + x + ' ' + y + ')"><path d="M0-4.300v8.600M-3.700-2.150l7.400 4.300M-3.700 2.150l7.400-4.300"/></g>';
    const art = {
      clear: orb(32, 32, day === false ? 19 : 14.5), partly: orb(40, 21, 12.5) + cloud(3, 14, .96, 'c'), cloudy: cloud(20, 3, .72, 'd') + cloud(1, 13, 1, 'c'),
      fog: cloud(4, 1, .92, 'c') + '<g stroke="' + u('f') + '" stroke-width="4.200" stroke-linecap="round"><path d="M10 47.100h36M19 55.500h35"/></g>',
      rain: tear(20, 45) + tear(33, 49) + tear(46, 45) + cloud(2, 2, 1, 'd'), snow: flake(19, 51) + flake(33, 57) + flake(47, 51) + cloud(2, 2, 1, 'c'),
      storm: cloud(2, 2, 1, 'd') + '<path d="M36 35L23.500 50.500h8.200L28 63l14.500-17h-8.700L40 35z" fill="' + u('b') + '"/>'
    }[k];
    const s = S.el('span', { class: 'wi', role: 'img', 'aria-label': W.label(code) });
    s.innerHTML = '<svg viewBox="0 0 64 64"><defs>' + rad('s', .35, .3, [[0, '#fff3b0'], [.55, '#ffcf3f'], [1, '#ff9d1e']]) + rad('h', .5, .5, [[0, '#ffd257', .55], [.66, '#ffd257', 0]]) + rad('g', .5, .5, [[0, '#cfdcff', .42], [.66, '#cfdcff', 0]]) + lin('m', [[0, '#fffdf0'], [1, '#c3d0ff']]) + lin('c', [[0, '#ffffff'], [.55, '#eaf2fc'], [1, '#b3cbe9']]) + lin('d', [[0, '#dbe6f3'], [1, '#7f9bc0']]) + lin('r', [[0, '#a9e2ff'], [1, '#2f9bf0']]) + '<linearGradient id="' + id + 'f" gradientUnits="userSpaceOnUse" x1="8" y1="0" x2="56" y2="0"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#b9cde6"/></linearGradient>' + lin('b', [[0, '#fff0a0'], [1, '#ffae1f']]) + '</defs>' + art + '</svg>';
    return s;
  };
})();
