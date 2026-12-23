/* Titreme ve takılma ölçümü: node dev/tv/titre.js <betik.js> [deneme css]
   Betik, [[ad, async (key, nap) => {...}], …] döndüren bir ifade. Her parça için: ekrana giden kare, en uzun boşluk, eksik (boş) döşemeli kare, boyama süresi. */
(async () => {
  const p = (await fetch('http://127.0.0.1:' + (process.env.CDP || 9333) + '/json').then(r => r.json())).find(x => x.type === 'page' && !/^edge:/.test(x.url)), ws = new WebSocket(p.webSocketDebuggerUrl); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
  let n = 0, ev = [], bitti; const w = new Map(), L = new Map();
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { w.get(m.id)(m); w.delete(m.id); } else if (m.method === 'Tracing.dataCollected') for (const x of m.params.value) ev.push(x); else if (m.method === 'Tracing.tracingComplete') bitti(); else if (m.method === 'LayerTree.layerTreeDidChange') (m.params.layers || []).forEach(l => L.set(String(l.layerId), l)); };
  const c = (method, params) => new Promise(r => { w.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
  const js = async x => { const r = await c('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.result && r.result.exceptionDetails) throw new Error((r.result.exceptionDetails.exception || {}).description || 'hata'); return r.result && r.result.result.value; };
  /* KATMAN=1: her parçada en çok boyanan katmanlar ve en çok yeniden çizilen kutular */
  const KAT = process.env.KATMAN; if (KAT) { await c('DOM.enable'); await c('DOM.getDocument', { depth: 1 }); await c('LayerTree.enable'); }
  const ad = async id => { if (!id) return '-'; const r = await c('DOM.pushNodesByBackendIdsToFrontend', { backendNodeIds: [id] }), nid = r.result && r.result.nodeIds[0]; if (!nid) return '#' + id; const d = await c('DOM.describeNode', { nodeId: nid }); if (!d.result) return '#' + id; const x = d.result.node, a = x.attributes || [], k = a.indexOf('class'), q = a.indexOf('id'); return x.nodeName.toLowerCase() + (k >= 0 ? '.' + a[k + 1].trim().replace(/ +/g, '.') : '') + (q >= 0 ? '#' + a[q + 1] : ''); };
  const src = require('fs').readFileSync(process.argv[2], 'utf8'), css = process.argv[3] || '';
  await js('window.__key=c=>{const e=new KeyboardEvent("keydown",{bubbles:true,cancelable:true});Object.defineProperty(e,"keyCode",{value:c});(document.activeElement||document.body).dispatchEvent(e)};window.__nap=ms=>new Promise(r=>setTimeout(r,ms));window.__dn=' + src.trim().replace(/;$/, '') + ';(()=>{let s=document.getElementById("dnm");if(!s){s=document.createElement("style");s.id="dnm";document.head.appendChild(s)}s.textContent=' + JSON.stringify(css) + '})();0');
  const names = await js('__dn.map(x=>x[0])'), cats = ['cc', 'benchmark', 'viz', 'devtools.timeline'];
  for (let i = 0; i < names.length; i++) {
    ev = []; const son = new Promise(r => { bitti = r; });
    if (await js('(async()=>{const x=__dn[' + i + '];if(x[2])await x[2](__key,__nap);return 1})()') !== 1) continue;
    await c('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: cats } });
    const say = await js('(async()=>{const f=[];let on=1,l=performance.now();const s=l,t=x=>{f.push(x-l);l=x;if(on)requestAnimationFrame(t)};requestAnimationFrame(t);await __dn[' + i + '][1](__key,__nap);on=0;return JSON.stringify([performance.now()-s,f.length,Math.max(...f),f.filter(x=>x>50).length])})()').catch(e => JSON.stringify([1, 0, 0, 0, e.message]));
    await c('Tracing.end'); await Promise.race([son, new Promise(r => setTimeout(r, 15000))]);
    const [ms, raf, mx, tk, err] = JSON.parse(say), sw = ev.filter(e => /^(Display::DrawAndSwap|DrawFrame)$/.test(e.name) && e.ph !== 'E'), by = {}; sw.forEach(e => (by[e.name] = by[e.name] || []).push(e.ts / 1e3));
    const t = (by['Display::DrawAndSwap'] || by.DrawFrame || []).sort((a, b) => a - b), gap = t.slice(1).map((x, k) => x - t[k]);
    let bos = 0, alan = 0, kare = 0; ev.filter(e => e.name === 'LayerTreeHostImpl::CalculateRenderPasses' && e.args).forEach(e => { const v = +e.args['missing tiles']; if (isNaN(v)) return; kare++; if (v > 0) { bos++; alan = Math.max(alan, v); } });
    const sum = re => ev.filter(e => re.test(e.name) && e.dur).reduce((a, e) => a + e.dur / 1e3, 0).toFixed(0);
    console.log(names[i].padEnd(24) + (raf / ms * 1000).toFixed(0).padStart(3) + ' k/sn, en uzun ' + mx.toFixed(0).padStart(4) + ' ms, 50+ ' + String(tk).padStart(2) + ' | boş kare ' + bos + '/' + kare + (bos ? ' (en çok ' + alan + ' parça)' : '') + ' | boyama ' + sum(/^RasterTask$/) + ' ms, stil ' + sum(/^(UpdateLayoutTree|Layout)$/) + ', paint ' + sum(/^(Paint|CompositeLayers|UpdateLayerTree)$/) + ', ekran kartı ' + (d => (d.length ? (d.reduce((a, e) => a + e.dur / 1e3, 0) / d.length).toFixed(1) + ' ms/kare (' + d.length + ')' : '-'))(ev.filter(e => e.name === 'DirectRenderer::DrawFrame' && e.dur)) + (err ? ' HATA ' + err : ''));
    if (KAT) {
      const top = async (name, key, geo, id) => { const q = {}; ev.filter(e => e.name === name && e.dur).forEach(e => { const k = key(e); (q[k] = q[k] || { n: 0, t: 0, e }).n++; q[k].t += e.dur / 1e3; }); for (const [k, v] of Object.entries(q).sort((a, b) => b[1].t - a[1].t).slice(0, +KAT || 8)) console.log('     ' + v.t.toFixed(0).padStart(5) + ' ms ' + String(v.n).padStart(4) + 'x ' + geo(k, v.e).padEnd(11) + await ad(id(k, v.e))); };
      const tid = e => String((e.args.tileData || {}).layerId); console.log('   boyanan katman:'); await top('RasterTask', tid, k => { const l = L.get(k); return l ? Math.round(l.width) + 'x' + Math.round(l.height) : k; }, k => (L.get(k) || {}).backendNodeId);
      const box = e => { const q = (e.args.data || {}).clip || []; return Math.abs(q[2] - q[0]) + 'x' + Math.abs(q[5] - q[1]); }; console.log('   çizilen kutu:'); await top('Paint', e => (e.args.data || {}).nodeId + ' ' + box(e), k => k.split(' ')[1], (k, e) => (e.args.data || {}).nodeId);
    }
    if (process.env.DOK) require('fs').writeFileSync(process.env.DOK + i + '.json', JSON.stringify(ev));
    if (process.env.ISIM && !i) { const q = {}; ev.forEach(e => { q[e.name] = (q[e.name] || 0) + 1; }); console.log(Object.entries(q).sort((a, b) => b[1] - a[1]).slice(0, 60).map(x => x.join(' ')).join(' | ')); }
  }
  await js('document.getElementById("dnm").textContent="";0'); ws.close();
})().catch(e => { console.error(e.message || e); process.exit(1); });
