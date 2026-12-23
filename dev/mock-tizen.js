'use strict';
/* Bilgisayarda webapis.avplay taklidi. Durum kuralları Samsung belgelerindeki gibi: yanlış anda çağrılan metot hata verir. */
(function () {
  window.SUPERAPP_BASE = location.origin;
  /* TV'nin vereceği uygulama listesi ve HDMI girişleri. Simge dosyası yoksa ekran logoyu mağazadan arar (S.brands). ?dil=en ile dil denenir. */
  const app = (id, name) => ({ id, name, icon: '/dev/simge/' + id + '.png' });
  window.NVZ_APPS = [app('a1.YouTube', 'YouTube'), app('a2.Netflix', 'Netflix'), app('a3.Spotify', 'Spotify - Music and Podcasts'), app('a4.Twitch', 'Twitch'), app('a5.PrimeVideo', 'Prime Video'), app('a6.DisneyPlus', 'Disney+'), app('a7.Plex', 'Plex'), { id: 'org.tizen.browser', name: 'Internet', icon: '/usr/web.png' }, { id: 'com.samsung.tv.parca', name: 'AmbientFTE', icon: '/opt/usr/apps/com.samsung.tv.parca/shared/res/a.png' }];
  window.NVZ_HDMI = { on: [{ type: 'HDMI', number: 3, editName: '' }], all: [{ type: 'HDMI', number: 3 }] };
  const dil = /[?&]dil=(\w+)/.exec(location.search); if (dil) { const p = JSON.parse(localStorage.getItem('sa.prefs') || '{}'); p.lang = dil[1]; localStorage.setItem('sa.prefs', JSON.stringify(p)); }
  const LOG = window.avlog = [];
  let state = 'NONE', v = null, cb = {}, seeking = false, text = null, audio = 1, url = '', timers = [];
  const need = (name, ...ok) => { LOG.push(name); if (!ok.includes(state)) { const e = new Error(name + ' ' + state + ' durumunda çağrılamaz'); e.name = 'InvalidStateError'; LOG.push('HATA ' + e.message); throw e; } if (seeking && name !== 'getCurrentTime' && name !== 'stop' && name !== 'close') LOG.push('HATA seek sürerken ' + name); };
  const live = () => /\/live\//.test(url);
  const clear = () => { timers.forEach(clearInterval); timers = []; };
  window.webapis = {
    appcommon: { AppCommonScreenSaverState: { SCREEN_SAVER_OFF: 0, SCREEN_SAVER_ON: 1 }, setScreenSaver() {} },
    avplay: {
      open(u) { need('open', 'NONE', 'IDLE'); url = u; state = 'IDLE'; v = document.createElement('video'); v.muted = true; v.src = '/dev/test.mp4'; v.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;background:#000'; document.body.insertBefore(v, document.getElementById('sky')); },
      setListener(l) { need('setListener', 'NONE', 'IDLE'); cb = l; },
      setBufferingParam(o, u, n) { need('setBufferingParam', 'IDLE'); LOG.push(o + n); },
      setDisplayRect(x, y, w, h) { need('setDisplayRect', 'IDLE', 'READY', 'PLAYING', 'PAUSED'); if ([x, y, w, h].some(n => !(n >= 0))) { const e = new Error('setDisplayRect eksi değer almaz'); e.name = 'InvalidValuesError'; LOG.push('HATA ' + e.message); throw e; } const f = n => n / 10 + 'rem'; v.style.left = f(x); v.style.top = f(y); v.style.width = f(w); v.style.height = f(h); },
      setDisplayMethod(m) { need('setDisplayMethod', 'IDLE', 'READY', 'PLAYING', 'PAUSED'); v.style.objectFit = m.includes('FULL') ? 'fill' : 'contain'; },
      prepareAsync(ok, bad) {
        need('prepareAsync', 'IDLE'); const mine = v;
        if (/bozuk/.test(url) || (/\/live\/.*\/1002\.m3u8/.test(url)) || (/\/live\/.*\/1010\./.test(url))) return setTimeout(() => bad({ name: 'PLAYER_ERROR_CONNECTION_FAILED' }), 150);
        const go = () => { if (mine === v) { state = 'READY'; ok(); } };
        if (v.readyState >= 1) go(); else v.onloadedmetadata = go;
      },
      play() {
        need('play', 'READY', 'PLAYING', 'PAUSED'); state = 'PLAYING'; v.play(); clear();
        timers.push(setInterval(() => { if (state === 'PLAYING' && cb.oncurrentplaytime) cb.oncurrentplaytime(Math.round(v.currentTime * 1000)); }, 500));
        timers.push(setInterval(() => { if (state === 'PLAYING' && text !== null && cb.onsubtitlechange) cb.onsubtitlechange('1500', text === 3 ? 'Bu, videonun içindeki<br>Türkçe altyazı.' : 'This is the <i>embedded</i> English subtitle.', '0', []); }, 2000));
        v.onended = () => cb.onstreamcompleted && cb.onstreamcompleted();
      },
      pause() { need('pause', 'PLAYING', 'PAUSED'); state = 'PAUSED'; v.pause(); },
      stop() { need('stop', 'NONE', 'IDLE', 'READY', 'PLAYING', 'PAUSED'); if (v) v.pause(); clear(); state = v ? 'IDLE' : 'NONE'; },
      close() { need('close', 'NONE', 'IDLE', 'READY', 'PLAYING', 'PAUSED'); clear(); if (v) v.remove(); v = null; text = null; audio = 1; seeking = false; state = 'NONE'; },
      /* Gerçek TV gibi: hedeften sonraki anahtar kareye konar (test.mp4'te 3 sn'de bir). */
      seekTo(ms, ok) { need('seekTo', 'IDLE', 'READY', 'PLAYING', 'PAUSED'); seeking = true; LOG.push('seekTo ' + ms); v.currentTime = Math.min(v.duration - 1, Math.ceil(ms / 3000) * 3); setTimeout(() => { seeking = false; if (ok) ok(); }, 200); },
      getState: () => state,
      getCurrentTime() { return v ? Math.round(v.currentTime * 1000) : 0; },
      getDuration() { return v && !live() ? Math.round(v.duration * 1000) : 0; },
      getTotalTrackInfo() {
        need('getTotalTrackInfo', 'READY', 'PLAYING', 'PAUSED');
        const t = [{ type: 'VIDEO', index: 0, extra_info: '{"fourCC":"H264"}' }, { type: 'AUDIO', index: 1, extra_info: '{"language":"tur"}' }];
        return live() ? t : t.concat([{ type: 'AUDIO', index: 2, extra_info: '{"language":"eng"}' }, { type: 'TEXT', index: 3, extra_info: '{"track_lang":"tur"}' }, { type: 'TEXT', index: 4, extra_info: '{"track_lang":"eng"}' }]);
      },
      getCurrentStreamInfo() { need('getCurrentStreamInfo', 'READY', 'PLAYING', 'PAUSED'); return [{ type: 'AUDIO', index: audio, extra_info: '{}' }]; },
      setSelectTrack(type, i) { need('setSelectTrack', 'PLAYING', 'PAUSED'); LOG.push(type + i); if (type === 'TEXT') text = i; else audio = i; },
      suspend() { need('suspend', 'READY', 'PLAYING', 'PAUSED'); v.pause(); },
      restore() { need('restore', 'NONE', 'PLAYING', 'PAUSED'); if (v && state === 'PLAYING') v.play(); }
    }
  };
})();
