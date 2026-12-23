'use strict';
/* Seçilen yerin hava durumu (Open-Meteo: ücretsiz, hesap istemiyor). Yer Ayarlar'dan ya da telefondan seçilir; seçilene kadar TV'nin saat diliminin şehri.
   Son veri saklanır; internet yoksa o gösterilir. */
(function () {
  const from = p => 'https://api.open-meteo.com/v1/forecast?latitude=' + p.lat + '&longitude=' + p.lon +
    '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m&hourly=temperature_2m,weather_code,precipitation_probability,is_day' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max&timezone=auto&forecast_days=7';

  const KIND = c => (c === 0 ? 'clear' : c <= 2 ? 'partly' : c === 3 ? 'cloudy' : c <= 48 ? 'fog' : c >= 95 ? 'storm' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : 'rain');
  const LABEL = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Freezing fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains', 80: 'Light showers', 81: 'Showers', 82: 'Heavy showers', 85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Thunderstorm with hail' };

  /* ---- Yer arama ---- */
  const ask = (q, lang) => fetch('https://geocoding-api.open-meteo.com/v1/search?count=100&format=json&language=' + lang + '&name=' + encodeURIComponent(q)).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => (j.results || []).filter(x => /^PPL/.test(x.feature_code)));
  const bare = s => String(s || '').replace(/ (İlçesi|İli)$/, ''); // Türkçe yanıtta idari adların eki

  const W = S.weather = {
    spot: S.db.get('place', null) || S.db.get('placeAuto', null), get place() { return this.spot ? this.spot.name : ''; }, data: S.db.get('weather', null), listeners: [], label: c => S.t(LABEL[c] || 'Clear'), kind: KIND,
    on(f) { this.listeners.push(f); },
    /* Eski yerin havası bir an bile yeni adla görünmesin: önce silinir, sonra alınır. */
    move(p) { this.spot = Object.assign({ name: p.name, lat: p.lat, lon: p.lon }, p.cc ? { cc: p.cc } : {}); S.db.set('place', this.spot); this.data = null; S.db.set('weather', null); this.listeners.forEach(f => f()); return this.load(); },
    /* Hiç seçilmediyse: "Europe/Istanbul" → Istanbul. Ülke bilgisi de buradan gelir. */
    async guess() {
      let zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* bilinmiyor */ } if (!/^[A-Z]\w+\/[A-Z]/.test(zone) || /^Etc\//.test(zone)) return;
      const hit = (await ask(zone.split('/').pop().replace(/_/g, ' '), S.lang).catch(() => [])).filter(x => x.timezone === zone).sort((a, b) => (b.population || 0) - (a.population || 0))[0]; if (!hit || this.spot) return;
      this.spot = { name: hit.name, lat: hit.latitude, lon: hit.longitude, cc: hit.country_code }; S.db.set('placeAuto', this.spot);
    },
    /* Aynı adda onlarca köy var: önce adı tutan il ve ilçe merkezleri (yarım yazılmışsa büyük şehirler), sonra kalabalık olanlar. "Kadıköy İstanbul" gibi yazılırsa ilk sözcük aranır, kalanı süzer.
       Telefondaki eşi: yerBul (phone/index.html). */
    async search(q) {
      const f = S.fold, w = q.split(/[\s,]+/).filter(Boolean); let l = await ask(q, S.lang), n = f(q);
      if (!l.length && w.length > 1) { n = f(w[0]); const more = w.slice(1).map(f); l = (await ask(w[0], S.lang)).filter(x => { const t = f([x.name, x.admin2, x.admin1, x.country].join(' ')); return more.every(m => t.includes(m)); }); }
      const mark = x => (f(x.name) === n ? 4 : 0) + (/^PPL(C|A2?)$/.test(x.feature_code) || f(bare(x.admin2)) === f(x.name) ? 2 : 0) + (x.population > 2e5 && f(x.name).startsWith(n) ? 3 : 0), had = {};
      return l.map(x => [mark(x), x.population || 0, x]).sort((a, b) => b[0] - a[0] || b[1] - a[1]).map(a => a[2])
        .map(x => ({ name: x.name, lat: x.latitude, lon: x.longitude, cc: x.country_code || '', more: [bare(x.admin2), bare(x.admin1), x.country_code === S.country ? '' : x.country].filter((y, i, a) => y && f(y) !== f(x.name) && !a.slice(i + 1).some(z => f(z) === f(y))).join(', ') }))
        .filter(x => { const k = x.name + '|' + x.more; return had[k] ? false : (had[k] = true); }).slice(0, 8);
    },
    async load() {
      if (!this.spot) await this.guess(); const spot = this.spot; if (!spot) return this.listeners.forEach(f => f());
      try {
        const r = await fetch(from(spot), { cache: 'no-store' });
        if (!r.ok) throw new Error(r.status);
        const j = await r.json(); if (spot !== this.spot) return; // bu arada başka yer seçildi
        const at = s => Date.parse(s + ':00Z') - j.utc_offset_seconds * 1000; // sunucu yerin kendi saatini dilimsiz verir
        this.data = {
          at: Date.now(), off: j.utc_offset_seconds * 1000,
          now: { t: j.current.temperature_2m, feels: j.current.apparent_temperature, hum: j.current.relative_humidity_2m, wind: j.current.wind_speed_10m, code: j.current.weather_code, day: !!j.current.is_day },
          hours: j.hourly.time.map((t, i) => ({ at: at(t), t: j.hourly.temperature_2m[i], code: j.hourly.weather_code[i], rain: j.hourly.precipitation_probability[i], day: !!j.hourly.is_day[i] })),
          days: j.daily.time.map((t, i) => ({ at: at(t + 'T12:00'), max: j.daily.temperature_2m_max[i], min: j.daily.temperature_2m_min[i], code: j.daily.weather_code[i], rain: j.daily.precipitation_probability_max[i], rise: at(j.daily.sunrise[i]), set: at(j.daily.sunset[i]) }))
        };
        S.db.set('weather', this.data);
      } catch (e) { console.warn('Hava durumu alınamadı', e); }
      this.listeners.forEach(f => f());
    },
    /* Saat ve gün, seçilen yerin kendi saatiyle yazılır (TV başka ülkede olsa da). */
    local(t) { return new Date(t + (this.data && this.data.off !== undefined ? this.data.off : -new Date(t).getTimezoneOffset() * 60e3)); },
    clock(t) { return S.hm(this.local(t), 'UTC'); },
    weekday(t) { return S.date(this.local(t), { weekday: 'long', timeZone: 'UTC' }); },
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

  /* Ana sayfadaki hava: solda şimdi ve saatler, sağda hafta. */
  const el = S.el, deg = n => (Math.round(n) === 0 ? 0 : Math.round(n)) + '°', pct = n => S.t('{n}%', { n });
  W.panel = function () {
    const d = W.data; if (!d) return [];
    const next = W.next(26), n = d.now, today = d.days.find(x => Math.abs(x.at - Date.now()) < 12.5 * 3600e3) || d.days[0], tom = d.days[d.days.indexOf(today) + 1] || today;
    const wet = next.slice(0, 14).find(h => h.rain >= 50), sun = [['rise', today.rise, S.t('Sunrise')], ['set', today.set, S.t('Sunset')], ['rise', tom.rise, S.t('Sunrise')]].find(x => x[1] > Date.now()) || ['rise', tom.rise, S.t('Sunrise')];
    const fact = (icon, name, val) => el('div', { class: 'fact' }, [S.icon(icon), el('div', {}, [el('b', { text: val }), el('small', { text: name })])]);
    const now = el('div', { class: 'now' }, [
      el('div', { class: 'big' }, [S.wicon(n.code, n.day), el('span', { class: 'deg', text: deg(n.t) }), el('div', { class: 'say' }, [el('h1', { text: W.place }), el('p', { text: W.label(n.code) }), el('p', { class: 'range' }, [S.icon('up'), el('span', { text: deg(today.max) }), S.icon('down'), el('span', { text: deg(today.min) })])])]),
      el('div', { class: 'factrow' }, [fact('thermo', S.t('Feels like'), deg(n.feels)), fact('wind', S.t('Wind'), S.t('{n} km/h', { n: Math.round(n.wind) })), fact('drop', S.t('Humidity'), pct(n.hum)), wet ? fact('umbrella', W.kind(wet.code) === 'snow' ? S.t('Snow expected') : S.t('Rain expected'), W.clock(wet.at)) : fact(sun[0], sun[2], W.clock(sun[1]))]),
      el('div', { class: 'hours glass' }, next.filter((h, i) => i % 3 === 0).slice(0, 8).map((h, i) => el('div', { class: 'hour' + (i ? '' : ' first') }, [el('small', { text: i ? W.clock(h.at) : S.t('Now') }), S.wicon(i ? h.code : n.code, i ? h.day : n.day), el('b', { text: deg(i ? h.t : n.t) }), el('em', { text: h.rain >= 20 ? pct(h.rain) : '' })])))
    ]);
    const lo = Math.min.apply(null, d.days.map(x => x.min)), hi = Math.max.apply(null, d.days.map(x => x.max)), span = Math.max(4, hi - lo);
    return [now, el('div', { class: 'week glass' }, d.days.map(x => {
      const fill = el('i'); fill.style.cssText = 'left:' + (x.min - lo) / span * 100 + '%;right:' + (hi - x.max) / span * 100 + '%;background:linear-gradient(90deg,' + W.color(x.min) + ',' + W.color((x.min + x.max) / 2) + ',' + W.color(x.max) + ')';
      return el('div', { class: 'day' + (x === today ? ' today' : '') }, [el('b', { text: x === today ? S.t('Today') : W.weekday(x.at) }), S.wicon(x.code, true), el('em', { text: x.rain >= 20 ? pct(x.rain) : '' }), el('span', { class: 'lo', text: deg(x.min) }), el('div', { class: 'span' }, fill), el('span', { class: 'hi', text: deg(x.max) })]);
    }))];
  };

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
