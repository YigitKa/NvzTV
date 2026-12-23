(async () => {
  const nap = ms => new Promise(r => setTimeout(r, ms)), key = c => { const e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true }); Object.defineProperty(e, 'keyCode', { value: c }); (document.activeElement || document.body).dispatchEvent(e); };
  const out = [], P = S.player; P.open({ id: 'l:deneme', kind: 'link', name: 'Deneme yayını', urls: ['https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8'] });
  for (let i = 0; i < 40 && !(P.started && P.pos > 1500); i++) await nap(250);
  out.push('oynuyor ' + P.started + ' konum ' + P.pos + ' süre ' + P.dur + ' ses ' + P.audios.length + ' altyazı ' + P.subList().length);
  let last = performance.now(), log = [], on = true; const t = n => { log.push(n - last); last = n; if (on) requestAnimationFrame(t); }; requestAnimationFrame(t);
  const step = async (ad, k, ms) => { log = []; key(k); await nap(ms || 600); out.push(ad + ': en uzun ' + Math.max(...log).toFixed(0) + ' ms | ' + (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent.slice(0, 30))); };
  P.hideBar(); await nap(400);
  await step('çubuk', 13); await step('sağ', 39); await step('sağ', 39); await step('yukarı', 38); await step('zaman sağ', 39, 1500); await step('aşağı', 40); await step('çubuk kapat', 40);
  await step('altyazı paneli', 10221); await step('aşağı', 40); await step('sol', 37); await step('geri', 10009); await step('geri', 10009);
  on = false; P.close(); await nap(500); if (S.lib.progress['l:deneme']) delete S.lib.progress['l:deneme']; S.app.home(); return out.join('\n') + '\nkaldı: ' + P.active + ' ' + S.app.atMain();
})()
