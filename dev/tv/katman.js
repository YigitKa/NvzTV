/* Hangi katman kaç parça boyatıyor: node dev/tv/katman.js */
(async()=>{
const p=(await fetch('http://127.0.0.1:9333/json').then(r=>r.json())).find(x=>x.type==='page'),ws=new WebSocket(p.webSocketDebuggerUrl);await new Promise((a,b)=>{ws.onopen=a;ws.onerror=b});
let n=0;const w=new Map(),ev=[],L=new Map();let bitti;const son=new Promise(r=>bitti=r);
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){w.get(m.id)(m);w.delete(m.id)}else if(m.method==='Tracing.dataCollected')ev.push(...m.params.value);else if(m.method==='Tracing.tracingComplete')bitti();else if(m.method==='LayerTree.layerTreeDidChange')(m.params.layers||[]).forEach(l=>L.set(l.layerId,l))};
const c=(method,params)=>new Promise(r=>{w.set(++n,r);ws.send(JSON.stringify({id:n,method,params}))});
await c('DOM.enable');await c('DOM.getDocument',{depth:1});await c('LayerTree.enable');
await c('Runtime.evaluate',{expression:'(()=>{let s=document.getElementById("dnm");if(!s){s=document.createElement("style");s.id="dnm";document.head.appendChild(s)}s.textContent='+JSON.stringify(process.argv[2]||'')+'})()'});await new Promise(r=>setTimeout(r,900));
await c('Tracing.start',{transferMode:'ReportEvents',traceConfig:{includedCategories:process.argv[3]?['devtools.timeline']:['devtools.timeline','cc','disabled-by-default-devtools.timeline']}});
const g=await c('Runtime.evaluate',{expression:require('fs').readFileSync('dev/tv/gez.js','utf8'),awaitPromise:true,returnByValue:true});console.log(g.result.result.value);
await c('Tracing.end');await Promise.race([son,new Promise(r=>setTimeout(r,20000))]);
const by={};ev.filter(e=>e.name==='RasterTask'&&e.dur).forEach(e=>{const d=(e.args.tileData||{}),k=d.layerId;(by[k]=by[k]||{n:0,t:0});by[k].n++;by[k].t+=e.dur/1e3});
const ad=async id=>{if(!id)return '-';const r=await c('DOM.pushNodesByBackendIdsToFrontend',{backendNodeIds:[id]});const nid=r.result&&r.result.nodeIds[0];if(!nid)return '#'+id;const d=await c('DOM.describeNode',{nodeId:nid});const x=d.result.node,a=x.attributes||[],i=a.indexOf('class');return x.nodeName.toLowerCase()+(i>=0?'.'+a[i+1].replace(/ /g,'.'):'')+(a.indexOf('id')>=0?'#'+a[a.indexOf('id')+1]:'')};
console.log('katman sayısı',L.size,'boyanan',Object.keys(by).length);
for(const [k,v] of Object.entries(by).sort((a,b)=>b[1].t-a[1].t).slice(0,+process.argv[3]||22)){const l=L.get(k)||L.get(String(k));console.log(v.t.toFixed(0).padStart(6)+' ms '+String(v.n).padStart(4)+' parça  '+(l?Math.round(l.width)+'x'+Math.round(l.height)+'  '+await ad(l.backendNodeId):'katman '+k))}
const pt={};ev.filter(e=>e.name==='Paint'&&e.args.data).forEach(e=>{const d=e.args.data,q=d.clip||[],W=Math.abs(q[2]-q[0]),H=Math.abs(q[5]-q[1]),k=(d.nodeId||0)+' '+Math.round(W)+'x'+Math.round(H);(pt[k]=pt[k]||{n:0,t:0,id:d.nodeId});pt[k].n++;pt[k].t+=(e.dur||0)/1e3});
if(process.argv[3]){await c('Runtime.evaluate',{expression:'document.getElementById("dnm").textContent=""'});return ws.close()}
console.log('--- boyama');for(const [k,v] of Object.entries(pt).sort((a,b)=>b[1].n-a[1].n).slice(0,18))console.log(String(v.n).padStart(4)+'x '+v.t.toFixed(0).padStart(5)+' ms  '+k.split(' ')[1]+'  '+await ad(v.id));
ws.close()})()
