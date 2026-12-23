/* Açılışı ölçer: node dev/tv/acilis.js  (önce tv-inspect.js) Sayfayı yeniden yükler; ilk 7 saniyenin en ağır işlerini ve animasyonun karelerini yazar. */
(async () => {
  const p = (await fetch('http://127.0.0.1:' + (process.env.CDP || 9333) + '/json').then(r => r.json())).find(x => x.type === 'page'), ws = new WebSocket(p.webSocketDebuggerUrl); let n = 0; const wait = new Map();
  await new Promise(r => { ws.onopen = r; }); ws.onmessage = e => { const m = JSON.parse(e.data); if (wait.has(m.id)) { wait.get(m.id)(m.result || {}); wait.delete(m.id); } };
  const call = (method, params) => new Promise(ok => { const id = ++n; wait.set(id, ok); setTimeout(() => ok({}), 20000); ws.send(JSON.stringify({ id, method, params: params || {} })); });
  await call('Page.enable'); await call('Profiler.enable'); await call('Profiler.setSamplingInterval', { interval: 1000 }); await call('Profiler.start'); await call('Page.reload'); await new Promise(r => setTimeout(r, 8500));
  const { profile } = await call('Profiler.stop'), r = await call('Runtime.evaluate', { returnByValue: true, expression: 'JSON.stringify({beklet:S.splash.held,kare:S.splash.log.length,uzun:S.splash.log.filter(x=>x>45),ort:Math.round(S.splash.log.reduce((a,b)=>a+b,0)/S.splash.log.length),boya:performance.getEntriesByType("paint").map(e=>Math.round(e.startTime)),hazir:Math.round(performance.timing.domContentLoadedEventEnd-performance.timing.navigationStart)})' });
  console.log(r.result && r.result.value); if (profile) {
    const by = new Map(), node = new Map(profile.nodes.map(x => [x.id, x])), up = new Map(); profile.nodes.forEach(x => (x.children || []).forEach(c => up.set(c, x.id)));
    const mine = id => { for (let i = id; i; i = up.get(i)) { const f = node.get(i).callFrame; if (/\/js\//.test(f.url)) return f.url.split('/').pop() + ':' + (f.lineNumber + 1) + ' ' + (f.functionName || 'adsız'); } return node.get(id).callFrame.functionName; };
    profile.samples.forEach((id, i) => { const k = mine(id); by.set(k, (by.get(k) || 0) + profile.timeDeltas[i] / 1000); }); [...by].sort((a, b) => b[1] - a[1]).slice(0, 18).forEach(([k, ms]) => console.log(ms.toFixed(0).padStart(6) + ' ms  ' + k));
  }
  ws.close();
})();
