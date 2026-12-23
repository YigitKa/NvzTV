'use strict';
/* node dev/tv-cdp.js adım…  adımlar: js:<ifade>  betik:<dosya>  bas:<tuş kodu>  bekle:<ms>  resim:<dosya>  (önce tv-inspect.js çalışmalı) */
(async () => {
  const p = (await fetch('http://127.0.0.1:' + (process.env.CDP || 9333) + '/json').then(r => r.json())).find(x => x.type === 'page' && !/^edge:/.test(x.url)), ws = new WebSocket(p.webSocketDebuggerUrl), wait = new Map(); let n = 0;
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  const call = (method, params) => new Promise((ok, no) => { const id = ++n, t = setTimeout(() => { wait.delete(id); no(new Error(method + ' yanıt vermedi')); }, 50000); wait.set(id, m => { clearTimeout(t); m.error ? no(new Error(m.error.message)) : ok(m.result); }); ws.send(JSON.stringify({ id, method, params })); });
  const txt = a => a.map(x => (x.value !== undefined ? x.value : x.description || x.type)).join(' ');
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const f = wait.get(m.id); wait.delete(m.id); if (f) f(m); } else if (m.method === 'Runtime.consoleAPICalled') console.log('[' + m.params.type + ']', txt(m.params.args)); else if (m.method === 'Runtime.exceptionThrown') console.log('[HATA]', (m.params.exceptionDetails.exception || {}).description || m.params.exceptionDetails.text); else if (m.method === 'Log.entryAdded') console.log('[' + m.params.entry.level + ']', m.params.entry.text, m.params.entry.url || ''); };
  await call('Runtime.enable'); await call('Log.enable');
  for (const a of process.argv.slice(2)) {
    let i = a.indexOf(':'), k = a.slice(0, i), v = a.slice(i + 1); if (k === 'betik') { k = 'js'; v = require('fs').readFileSync(v, 'utf8'); }
    try {
      if (k === 'js') { const r = await call('Runtime.evaluate', { expression: v, awaitPromise: true, returnByValue: true }); if (v.includes('/*dosya:')) { const f = /dosya:(\S+?)\*/.exec(v)[1]; for (const [n, d] of Object.entries(r.result.value || {})) require('fs').writeFileSync(f + n, Buffer.from(d.split(',')[1] || '', 'base64')); console.log('kaydedildi', Object.keys(r.result.value || {}).join(' ')); continue; }
        console.log('=>', r.exceptionDetails ? 'HATA ' + ((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text) : typeof r.result.value === 'string' ? r.result.value : JSON.stringify(r.result.value)); }
      if (k === 'bas') await call('Runtime.evaluate', { expression: '(()=>{const e=new KeyboardEvent("keydown",{bubbles:true,cancelable:true});Object.defineProperty(e,"keyCode",{value:' + v + '});(document.activeElement||document.body).dispatchEvent(e)})()' });
      if (k === 'profil') {
        await call('Profiler.enable'); await call('Profiler.setSamplingInterval', { interval: 500 }); await call('Profiler.start');
        const r = await call('Runtime.evaluate', { expression: v, awaitPromise: true, returnByValue: true }); console.log('=>', r.result.value || JSON.stringify(r.exceptionDetails));
        const { profile } = await call('Profiler.stop'), by = new Map(), node = new Map(profile.nodes.map(x => [x.id, x]));
        profile.samples.forEach((id, i) => { const f = node.get(id).callFrame, key = (f.functionName || 'adsız') + ' ' + f.url.split('/').pop() + ':' + (f.lineNumber + 1) + ':' + f.columnNumber; by.set(key, (by.get(key) || 0) + profile.timeDeltas[i] / 1000); });
        [...by].sort((x, y) => y[1] - x[1]).slice(0, 16).forEach(([key, ms]) => console.log(ms.toFixed(0).padStart(7) + ' ms  ' + key));
      }
      if (k === 'bekle') await new Promise(r => setTimeout(r, +v));
      if (k === 'resim') { const r = await call('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); require('fs').writeFileSync(v, Buffer.from(r.data, 'base64')); console.log('resim', v); }
    } catch (e) { console.log(k, e.message); }
  }
  ws.close();
})().catch(e => { console.error(e.message || e); process.exit(1); });
