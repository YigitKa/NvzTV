/* Home denemesi: node dev/tv/homedene.js  Samsung ana ekranını (com.samsung.tv.csfs) açıp NvzTV'nin ne kadar sürede geldiğini ölçer. */
const T = 'http://' + (process.env.TV || require('fs').readFileSync(__dirname + '/.ip', 'utf8').trim()) + ':8001/api/v2/applications/', SA = 'SprAppTV01.NvzTV', nap = ms => new Promise(r => setTimeout(r, ms));
const vis = id => fetch(T + id, { signal: AbortSignal.timeout(3000) }).then(r => r.json()).then(r => !!r.visible, () => null);
let ws, n = 0; const wait = new Map();
const js = x => new Promise(ok => { const id = ++n; wait.set(id, ok); setTimeout(() => ok('süre'), 4000); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: x, awaitPromise: true, returnByValue: true } })); });
const ac = id => js("new Promise(r=>tizen.application.launch('" + id + "',()=>r('açıldı'),e=>r(e.name)))");
const until = async (id, want, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await vis(id) === want) return Date.now() - t; await nap(60); } return null; };
const front = async () => { if (!await vis(SA)) { await fetch(T + SA, { method: 'POST' }); await until(SA, true, 6000); } await nap(1200); };
(async () => {
  const p = (await fetch('http://127.0.0.1:9333/json').then(r => r.json())).find(x => x.type === 'page'); ws = new WebSocket(p.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)((m.result && m.result.result || {}).value); wait.delete(m.id); } };
  const home = async (ad, bekle) => { await ac('com.samsung.tv.csfs'); const gone = await until(SA, false, 2500), back = await until(SA, true, 6000); console.log(ad, '| gizlendi', gone, 'ms | NvzTV geri geldi:', back === null ? 'HAYIR' : back + ' ms', bekle); };
  for (const a of process.argv.slice(2)) {
    await front();
    if (a === 'sekme') { await js('S.app.tab(3);S.link.push();1'); await nap(700); await home('Diziler sekmesindeyken Home', '(gelmeli)'); await nap(900); console.log('  ana menüde mi:', await js('S.app.at===0&&!S.app.detail')); await nap(10500); }
    if (a === 'menu') { await js('S.app.home();S.link.push();1'); await nap(700); await home('Ana menüdeyken Home', '(gelmeli)'); }
    if (a === 'netflix' || a === 'disney') { const [id, rest] = a === 'netflix' ? ['org.tizen.netflix-app', '3201907018807'] : ['MCmYXNxgcu.DisneyPlus', '3201901017640']; await js("S.app.launch('" + id + "','x');1"); console.log(a, 'göründü', await until(rest, true, 9000), 'ms'); await nap(5000); console.log('  5 sn sonra hâlâ önde:', await vis(rest)); await home(a + ' açıkken Home', '(gelmeli)'); await nap(10500); }
    if (a === 'youtube' || a === 'tarayici') { await js("S.app.launch('" + (a === 'youtube' ? '9Ur5IzDKqV.TizenYouTube' : 'org.tizen.browser') + "','x');1"); console.log(a, 'NvzTV gizlendi', await until(SA, false, 5000), 'ms'); await nap(6000); console.log('  6 sn sonra NvzTV öne atladı mı:', await vis(SA)); await home(a + ' açıkken Home', '(gelmeli)'); await nap(10500); }
  }
  ws.close();
})();
