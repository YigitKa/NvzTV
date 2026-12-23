/* Atlama ölçümü (~1 dk, ekranda film oynatır):  node dev/tv-cdp.js betik:dev/tv/atla.js   sonra:  node dev/tv-cdp.js "js:window.__olc.join('\n')"
   Aynı filmde üç hedefi karşılaştırır: istenen yer (eski hal), anahtar karenin 150 ms öncesi (yeni hal), tam üstü. Sonda aynı dosyayı <video> ile dener. İzleme kayıtları geri konur. */
window.__is = (async () => {
  const w = ms => new Promise(r => setTimeout(r, ms)), P = S.player, a = webapis.avplay, o = window.__olc = [], sn = ms => (ms / 1000).toFixed(1);
  const keys = ['progress', 'recent', 'done', 'shows', 'slowAt'].map(k => 'sa.' + k), keep = keys.map(k => localStorage[k]), lib = JSON.stringify(S.lib);
  try {
    const src = S.app.source, c = await src.cats('vod'), four = c.find(x => /\b4K\b/i.test(x.name)) || c[0], f = (await src.sift('vod', { cats: [four.id], n: 60 })).items.find(i => !S.lib.progress[i.id] && /\.mp4$/i.test((i.urls || [])[0] || ''));
    if (!f) throw new Error('mp4 film yok');
    P.open(f, [f], 0); for (let i = 0; i < 60 && !(P.started && P.keys); i++) await w(200);
    if (!P.started) throw new Error('açılmadı'); if (!P.keys) throw new Error('dizin okunamadı');
    const K = P.keys, gap = K.slice(1).map((k, i) => k - K[i]).sort((x, y) => x - y); o.push('anahtar kare: ' + K.length + ' tane, aralık ortanca ' + sn(gap[gap.length >> 1]) + ', en uzun ' + sn(gap[gap.length - 1]) + ' sn');
    const go = async (ad, ms, from) => { let bitti = 0; const s = performance.now(); a.seekTo(Math.max(0, Math.round(ms)), () => { bitti = performance.now() - s; }, e => { bitti = performance.now() - s; o.push('  ret ' + (e && e.name || e)); }); const kilit = performance.now() - s;
      for (let i = 0; i < 200 && !bitti; i++) await w(50); await w(100); const at = a.getCurrentTime(); let run = 0; for (let i = 0; i < 160 && !run; i++) { await w(50); if (a.getCurrentTime() > at + 150) run = performance.now() - s; }
      if (from !== undefined) o.push('  ' + ad + ': ' + sn(from) + ' → ' + sn(at) + ' (' + sn(at - from) + ' sn), kilit ' + Math.round(kilit) + ' ms, görüntü yürüdü ' + Math.round(run) + ' ms'); };
    const orta = K[K.length >> 1];
    for (const [ad, hedef] of [['eski', (x, d) => x + d], ['anahtar −150', (x, d) => S.keyNear(K, x, x + d) - 150], ['anahtar tam', (x, d) => S.keyNear(K, x, x + d)]]) {
      o.push(ad); await go('', orta - 150); await w(3000); for (const d of [10000, -10000]) { const x = a.getCurrentTime(); await go((d > 0 ? '+' : '−') + '10', hedef(x, d), x); await w(1500); }
    }
    P.close(); await w(1500); o.push('<video>'); const v = document.createElement('video'); v.muted = true; v.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:99;background:#000'; document.body.appendChild(v);
    const on = (n, max) => new Promise(r => { v.addEventListener(n, () => r(1), { once: true }); setTimeout(() => r(0), max); }), s0 = performance.now(); v.src = f.urls[0]; const ok = await on('loadeddata', 9000); o.push('  açıldı: ' + (ok ? Math.round(performance.now() - s0) + ' ms' : 'hayır ' + (v.error ? v.error.code : '')));
    if (ok) { v.play(); v.currentTime = orta / 1000; await on('seeked', 9000); await w(1500); for (const d of [10000, -10000]) { const x = v.currentTime * 1000, s = performance.now(); v.currentTime = S.keyNear(K, x, x + d) / 1000; const kilit = performance.now() - s, r = await on('seeked', 9000); o.push('  ' + (d > 0 ? '+' : '−') + '10: ' + (r ? Math.round(performance.now() - s) + ' ms' : 'bitmedi') + ', kilit ' + Math.round(kilit) + ' ms, ' + sn(v.currentTime * 1000 - x) + ' sn'); await w(1200); } }
    v.pause(); v.removeAttribute('src'); v.load(); v.remove();
  } catch (e) { o.push('HATA ' + (e.message || e.name)); }
  finally { if (P.item) P.close(); await w(800); const L = JSON.parse(lib); Object.keys(L).forEach(k => { S.lib[k] = L[k]; }); keys.forEach((k, i) => { if (keep[i] === undefined) localStorage.removeItem(k); else localStorage[k] = keep[i]; }); S.app.home(); }
  o.push('BİTTİ');
})(), 'başladı'
