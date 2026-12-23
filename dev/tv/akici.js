(async () => {
  const nap = ms => new Promise(r => setTimeout(r, ms)), key = c => { const e = new KeyboardEvent('keydown', { bubbles: true, cancelable: true }); Object.defineProperty(e, 'keyCode', { value: c }); (document.activeElement || document.body).dispatchEvent(e); };
  const run = async (name, keys, gap) => { const f = []; let on = true, last = performance.now(); const t = n => { f.push(n - last); last = n; if (on) requestAnimationFrame(t); }; requestAnimationFrame(t); const t0 = performance.now(); for (const k of keys) { key(k); await nap(gap); } on = false; const d = performance.now() - t0; return name + ': ' + (f.length / d * 1000).toFixed(0) + ' kare/sn, en uzun ' + Math.max(...f).toFixed(0) + ' ms, 100 ms üstü ' + f.filter(x => x > 100).length; };
  S.app.home(); await nap(1500); const out = [];
  out.push('uygulama ' + S.apps.list.length + ', gerçek logo ' + document.querySelectorAll('.app canvas').length + ', çizim ' + document.querySelectorAll('.app svg').length + ', sıra ' + S.apps.list.slice(0, 5).map(a => a.name).join());
  key(40); await nap(1200);
  out.push(await run('ızgara', [39, 39, 39, 40, 37, 37, 38, 39, 39, 39, 40, 39, 38], 420));
  key(40); key(40); await nap(900); out.push(await run('raflar', [40, 38, 40, 38], 700)); S.app.home(); return document.hidden + ' ' + out.join('\n');
})()
