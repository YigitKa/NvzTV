'use strict';
/* Testler için sahte TV (YouTube yayınlama + uygulama açma) ve sahte IPTV sunucusu. */
const http = require('http');

/* 22 Aralık 2026'da TV'nin kendisinin yüklü olduğunu söylediği uygulamalar */
const APPS = { 111299001912: 'YouTube', 3201907018807: 'Netflix', 3201910019365: 'Prime Video', 3201901017640: 'Disney+', 3201807016597: 'Apple TV', 3202301029760: 'HBO Max', 3201606009684: 'Spotify - Music and Podcasts', 3202203026841: 'Twitch', 3202010022079: 'Browser' };

exports.fakeTv = function () {
  const calls = [];
  const server = http.createServer((req, res) => {
    let body = ''; req.on('data', c => { body += c; });
    req.on('end', () => {
      const app = req.method === 'GET' && /^\/api\/v2\/applications\/(.+)$/.exec(req.url);
      if (app) { const name = APPS[app[1]]; res.writeHead(name ? 200 : 404, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(name ? { id: app[1], name, running: false, version: '1.0', visible: false } : { code: 404 })); }
      calls.push({ method: req.method, path: req.url, body }); res.writeHead(req.url.startsWith('/ws/apps/YouTube') ? 201 : 200); res.end(); });
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok({ calls, port: server.address().port, close: () => server.close() })));
};

const b64 = s => Buffer.from(s).toString('base64');
const range = n => Array.from({ length: n }, (_, i) => i);
/* Adlar gerçek bir listedeki biçimde: ülke öneki, iki dilli türler, ara başlık satırları */
const LIVE = ['TR.SPOR', 'TR.ULUSAL', 'TR.HABER', 'TR.BELGESEL', 'TR.COCUK', 'TR.MÜZiK', 'DE.GERMANY', 'EN.ENGLAND'], CHAN = ['Spor', 'Ulusal', 'Haber', 'Belgesel', 'Çocuk', 'Müzik', 'Alman', 'İngiliz'];
const VOD = ['YENI YUKLENENLER', 'NETFLIX', 'AKSiYON-ACTION', 'BiLiM KURGU-SCIFI', 'AiLE-FAMILY'], SER = ['DIZILER', 'NETFLIX', 'EXXEN', 'DISNEY+', 'TABII', 'BEIN CONNECT', 'HBO MAX', 'AMAZON PRIME', 'TURKCELL TV+', 'BELGESEL', 'APPLE TV+'];
const WORDS = ['Uzun', 'Kayıp', 'Son', 'Mavi', 'Sessiz', 'Gizli', 'Işıklı', 'Küçük'], NOUNS = ['Yol', 'Şehir', 'Deniz', 'Gece', 'Kış', 'Köprü', 'Ada', 'Rüzgâr'];
const PLOT = 'Yıllar sonra doğduğu kasabaya dönen bir öğretmen, kapanan okulun kayıp defterini ararken herkesin unutmak istediği bir kışın izini sürer.';
const cats = l => l.map((n, i) => ({ category_id: String(i + 1), category_name: n }));

exports.fakeIptv = function (q, origin) {
  if (q.username !== 'test' || q.password !== 'gizli&1') return { user_info: { auth: 0 } };
  const live = range(320).map(i => ({ num: i + 1, stream_id: 1000 + i, name: i < 8 ? '[(' + LIVE[i] + ')VIP PACK]' : 'TR.' + CHAN[i % 8] + ' Kanal ' + (i >> 3) + ['', ' HD', ' 4K vɪᴘ'][i % 3], epg_channel_id: i % 4 ? CHAN[i % 8].toLowerCase() + 'kanal' + (i >> 3) + '.tr' : null, stream_icon: i % 5 === 4 ? '' : origin + '/fake/logo/' + (i % 8) + '.svg', category_id: String(i % 8 + 1) }));
  const vod = range(1200).map(i => ({ stream_id: 5000 + i, name: WORDS[i % 8] + ' ' + NOUNS[(i >> 3) % 8] + (i > 63 ? ' ' + (i >> 6) : ''), stream_icon: i % 7 === 6 ? '' : origin + '/fake/poster/' + i + '.svg', category_id: String(i % 5 + 1), category_ids: [i % 5 + 1], container_extension: 'mp4', year: String(1990 + i % 36), genre: ['Dram, Gizem', 'Aksiyon, Dram', 'Komedi, Aile'][i % 3], plot: PLOT, episode_run_time: String(84 + i % 60), rating: 5 + i % 45 / 10, cast: 'Birinci Oyuncu, İkinci Oyuncu', added: String(1797000000 - i * 3600) }));
  const series = range(330).map(i => ({ series_id: 9000 + i, name: NOUNS[i % 8] + ' ' + WORDS[(i >> 3) % 8] + (i > 63 ? ' ' + (i >> 6) : ''), cover: origin + '/fake/poster/' + (i + 3) + '.svg', backdrop_path: [origin + '/fake/back/' + (i + 3) + '.svg'], genre: ['Dram', 'Polisiye, Dram', 'Komedi'][i % 3], releaseDate: (2012 + i % 14) + '-03-01', rating: String(6 + i % 4 + .4), plot: PLOT, category_id: String(i % 11 + 1), category_ids: i < 20 ? [1, i % 11 + 1] : [i % 11 + 1], cast: 'Birinci Oyuncu, İkinci Oyuncu, Üçüncü Oyuncu', last_modified: String(1797000000 - i * 3600) }));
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
    case 'get_vod_info': return { info: { plot: PLOT, genre: 'Dram, Gizem', releasedate: '2021-10-08', rating: '7.8', duration_secs: 6840, director: 'Deneme Yönetmen', cast: 'Birinci Oyuncu, İkinci Oyuncu, Üçüncü Oyuncu', youtube_trailer: 'dQw4w9WgXcQ', backdrop_path: [origin + '/fake/back/' + (q.vod_id - 5000) + '.svg'], subtitles: ['tur', 'tur', 'eng', 'ces', 'dan', 'fra', 'deu', 'nor'].map((language, index) => ({ index, language, title: null })) } };
    case 'get_series_info': return { info: { plot: PLOT }, episodes: { 1: range(8).map(i => ({ id: q.series_id * 100 + i, episode_num: i + 1, title: i === 2 ? 'Dizi - S01E03 - Dönüş' : 'S01E0' + (i + 1), container_extension: 'mkv', info: { movie_image: origin + '/fake/back/' + (i * 9 + 5) + '.svg', plot: PLOT, duration_secs: 2820 } })), 2: range(3).map(i => ({ id: q.series_id * 100 + 50 + i, episode_num: i + 1, title: '', container_extension: 'mkv' })) } };
    case 'get_short_epg': return { epg_listings: [{ title: b64('Akşam haberleri: gündem özel'), description: b64('Günün öne çıkan başlıkları, stüdyo konukları ve canlı bağlantılar.'), start_timestamp: now - 1200, stop_timestamp: now + 1500 }, { title: b64('Hava durumu'), start_timestamp: now + 1500, stop_timestamp: now + 2100 }, { title: b64('Yemek programı'), start_timestamp: now + 2100, stop_timestamp: now + 5100 }, { title: b64('Gece sineması: Uzun yol'), start_timestamp: now + 5100, stop_timestamp: now + 12000 }] };
  }
  return [];
};

exports.svg = function (path) {
  const n = +path.match(/(\d+)\.svg$/)[1], hue = (n * 47) % 360;
  if (path.includes('/back/')) return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(' + hue + ',55%,38%)"/><stop offset="1" stop-color="hsl(' + (hue + 50) + ',70%,68%)"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/><circle cx="' + (900 + n * 53 % 500) + '" cy="330" r="150" fill="hsl(' + (hue + 60) + ',85%,80%)"/><path d="M0 640L380 380 640 600 980 300 1600 700V900H0z" fill="hsl(' + hue + ',45%,26%)"/><path d="M0 780L500 560 900 760 1300 600 1600 760V900H0z" fill="hsl(' + hue + ',50%,16%)"/></svg>';
  return path.includes('/logo/')
    ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 110"><rect width="200" height="110" rx="14" fill="hsl(' + hue + ',55%,45%)"/><circle cx="55" cy="55" r="28" fill="#fff"/><rect x="100" y="36" width="70" height="38" rx="8" fill="#fff" opacity=".85"/></svg>'
    : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice"><rect width="200" height="300" fill="hsl(' + hue + ',45%,32%)"/><circle cx="' + (40 + n % 120) + '" cy="110" r="70" fill="hsl(' + (hue + 40) + ',60%,58%)"/><path d="M0 220 L70 150 L120 200 L200 130 V300 H0Z" fill="hsl(' + hue + ',50%,20%)"/></svg>';
};
