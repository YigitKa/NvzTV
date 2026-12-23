'use strict';
/* Sahte Xtream/IPTV yanıtları ve yer tutucu SVG'ler. Hem Node (dev/server.js, testler) hem de tarayıcı (GitHub Pages demosu) kullanır.
   Görsel yolları data: URI'dir; <img>/CSS doğrudan yükler, ayrı sunucu ya da fetch gerektirmez (demo sunucusuz çalışsın diye). */
(function (root) {
  const b64 = typeof btoa !== 'undefined' ? s => btoa(unescape(encodeURIComponent(s))) : s => Buffer.from(s, 'utf8').toString('base64');
  const range = n => Array.from({ length: n }, (_, i) => i);
  /* Adlar gerçek bir listedeki biçimde: ülke öneki, iki dilli türler, ara başlık satırları */
  const LIVE = ['UK.SPORTS', 'UK.NATIONAL', 'UK.NEWS', 'UK.DOCUMENTARY', 'UK.KIDS', 'UK.MUSIC', 'DE.GERMANY', 'TR.ULUSAL'], CHAN = ['Sport', 'City', 'News', 'Planet', 'Kids', 'Music', 'Berlin', 'Ankara'];
  const VOD = ['YENI YUKLENENLER', 'NETFLIX', 'AKSiYON-ACTION', 'BiLiM KURGU-SCIFI', 'AiLE-FAMILY'], SER = ['DIZILER', 'NETFLIX', 'EXXEN', 'DISNEY+', 'TABII', 'BEIN CONNECT', 'HBO MAX', 'AMAZON PRIME', 'TURKCELL TV+', 'BELGESEL', 'APPLE TV+'];
  const WORDS = ['Long', 'Lost', 'Last', 'Blue', 'Silent', 'Hidden', 'Bright', 'Small'], NOUNS = ['Road', 'City', 'Sea', 'Night', 'Winter', 'Bridge', 'Island', 'Wind'];
  const PLOT = 'A teacher returns to her home town after many years. Looking for the lost register of the closed school, she follows a winter everyone wants to forget.';
  const cats = l => l.map((n, i) => ({ category_id: String(i + 1), category_name: n }));

  function svgFor(kind, n) {
    const hue = (n * 47) % 360;
    if (kind === 'back') return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(' + hue + ',55%,38%)"/><stop offset="1" stop-color="hsl(' + (hue + 50) + ',70%,68%)"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/><circle cx="' + (900 + n * 53 % 500) + '" cy="330" r="150" fill="hsl(' + (hue + 60) + ',85%,80%)"/><path d="M0 640L380 380 640 600 980 300 1600 700V900H0z" fill="hsl(' + hue + ',45%,26%)"/><path d="M0 780L500 560 900 760 1300 600 1600 760V900H0z" fill="hsl(' + hue + ',50%,16%)"/></svg>';
    return kind === 'logo'
      ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 110"><rect width="200" height="110" rx="14" fill="hsl(' + hue + ',55%,45%)"/><circle cx="55" cy="55" r="28" fill="#fff"/><rect x="100" y="36" width="70" height="38" rx="8" fill="#fff" opacity=".85"/></svg>'
      : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice"><rect width="200" height="300" fill="hsl(' + hue + ',45%,32%)"/><circle cx="' + (40 + n % 120) + '" cy="110" r="70" fill="hsl(' + (hue + 40) + ',60%,58%)"/><path d="M0 220 L70 150 L120 200 L200 130 V300 H0Z" fill="hsl(' + hue + ',50%,20%)"/></svg>';
  }
  const img = (kind, n) => 'data:image/svg+xml;base64,' + b64(svgFor(kind, n));
  function svg(path) { return svgFor(path.indexOf('/back/') >= 0 ? 'back' : path.indexOf('/logo/') >= 0 ? 'logo' : 'poster', +path.match(/(\d+)\.svg$/)[1]); }

  function fakeIptv(q) {
    if (q.username !== 'test' || q.password !== 'gizli&1') return { user_info: { auth: 0 } };
    const live = range(320).map(i => ({ num: i + 1, stream_id: 1000 + i, name: i < 8 ? '[(' + LIVE[i] + ')VIP PACK]' : LIVE[i % 8].slice(0, 3) + CHAN[i % 8] + ' Channel ' + (i >> 3) + ['', ' HD', ' 4K vɪᴘ'][i % 3], epg_channel_id: i % 4 ? CHAN[i % 8].toLowerCase() + 'channel' + (i >> 3) + '.' + LIVE[i % 8].slice(0, 2).toLowerCase() : null, stream_icon: i % 5 === 4 ? '' : img('logo', i % 8), category_id: String(i % 8 + 1) }));
    const vod = range(1200).map(i => ({ stream_id: 5000 + i, name: WORDS[i % 8] + ' ' + NOUNS[(i >> 3) % 8] + (i > 63 ? ' ' + (i >> 6) : ''), stream_icon: i % 7 === 6 ? '' : img('poster', i), category_id: String(i % 5 + 1), category_ids: [i % 5 + 1], container_extension: 'mp4', year: String(1990 + i % 36), genre: ['Dram, Gizem', 'Aksiyon, Dram', 'Komedi, Aile'][i % 3], plot: PLOT, youtube_trailer: i % 4 === 0 ? 'dQw4w9WgXcQ' : undefined, episode_run_time: String(84 + i % 60), rating: 5 + i % 45 / 10, cast: 'First Actor, Second Actor', added: String(1797000000 - i * 3600) }));
    const series = range(330).map(i => ({ series_id: 9000 + i, name: NOUNS[i % 8] + ' ' + WORDS[(i >> 3) % 8] + (i > 63 ? ' ' + (i >> 6) : ''), cover: img('poster', i + 3), backdrop_path: [img('back', i + 3)], genre: ['Dram', 'Polisiye, Dram', 'Komedi'][i % 3], releaseDate: (2012 + i % 14) + '-03-01', rating: String(6 + i % 4 + .4), plot: PLOT, youtube_trailer: i % 2 === 0 ? 'dQw4w9WgXcQ' : undefined, category_id: String(i % 11 + 1), category_ids: i < 20 ? [1, i % 11 + 1] : [i % 11 + 1], cast: 'First Actor, Second Actor, Third Actor', last_modified: String(1797000000 - i * 3600) }));
    const only = l => (q.category_id ? l.filter(x => x.category_id === q.category_id) : l);
    const now = Math.floor(Date.now() / 1000);
    switch (q.action) {
      case undefined: return { user_info: { auth: 1, status: 'Active' } };
      case 'get_live_categories': return cats(LIVE);
      case 'get_vod_categories': return cats(VOD);
      case 'get_series_categories': return cats(SER);
      case 'get_live_streams': return only(live);
      case 'get_vod_streams': return only(vod);
      case 'get_series': return only(series);
      case 'get_vod_info': return { info: { plot: PLOT, genre: 'Dram, Gizem', releasedate: '2021-10-08', rating: '7.8', duration_secs: 6840, director: 'Test Director', cast: 'First Actor, Second Actor, Third Actor', youtube_trailer: 'dQw4w9WgXcQ', backdrop_path: [img('back', q.vod_id - 5000)], subtitles: ['tur', 'tur', 'eng', 'ces', 'dan', 'fra', 'deu', 'nor'].map((language, index) => ({ index, language, title: null })) } };
      case 'get_series_info': return { info: { plot: PLOT }, episodes: { 1: range(8).map(i => ({ id: q.series_id * 100 + i, episode_num: i + 1, title: i === 2 ? 'Series - S01E03 - The Return' : 'S01E0' + (i + 1), container_extension: 'mkv', info: { movie_image: img('back', i * 9 + 5), plot: PLOT, duration_secs: 2820 } })), 2: range(3).map(i => ({ id: q.series_id * 100 + 50 + i, episode_num: i + 1, title: '', container_extension: 'mkv' })) } };
      case 'get_short_epg': return { epg_listings: [{ title: b64('Evening news special'), description: b64('The main stories of the day, studio guests and live reports.'), start_timestamp: now - 1200, stop_timestamp: now + 1500 }, { title: b64('Weather'), start_timestamp: now + 1500, stop_timestamp: now + 2100 }, { title: b64('Kitchen stories'), start_timestamp: now + 2100, stop_timestamp: now + 5100 }, { title: b64('Late film: The Long Road'), start_timestamp: now + 5100, stop_timestamp: now + 12000 }] };
    }
    return [];
  }

  const api = { fakeIptv: fakeIptv, svg: svg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NVZ_FAKE = api;
})(typeof self !== 'undefined' ? self : this);
