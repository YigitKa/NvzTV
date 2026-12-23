/* Bu bilgisayarı TV ile bir kez eşleştirir: node dev/tv/baglanti.js  → anahtar dev/tv/.k dosyasına yazılır, ekrana yazılmaz.
   Kodu TV'deki sayfadan okur (9333 kapısı baglan.sh ile açılır). Kod birkaç saniye TV ekranında görünür. */
const fs = require('fs'), KEY = __dirname + '/.k';
(async () => {
  const page = (await fetch('http://127.0.0.1:9333/json').then(r => r.json())).find(x => x.type === 'page'), ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
  let n = 0; const wait = {}; ws.onmessage = e => { const m = JSON.parse(e.data); if (wait[m.id]) wait[m.id](m.result.result.value); };
  const tv = expression => new Promise(r => { wait[++n] = r; ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, returnByValue: true } })); });
  try {
    const site = await tv('S.link.site()'), old = fs.existsSync(KEY) ? fs.readFileSync(KEY, 'utf8').trim() : '';
    if (old && (await fetch(site + '/api/state?k=' + encodeURIComponent(old))).ok) return console.log('Zaten eşleşmiş:', new URL(site).host);
    await tv('S.link.code(true)'); let code = '';
    for (let i = 0; i < 20 && !code; i++) { await new Promise(r => setTimeout(r, 250)); code = await tv("(document.querySelector('#code b') || {}).textContent || ''"); }
    const d = await fetch(site + '/pair', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, name: 'dev/tv' }) }).then(r => r.json());
    if (!d.ok) { process.exitCode = 1; return console.log('Eşleşmedi:', d.message); }
    fs.writeFileSync(KEY, d.key); console.log('Eşleşti:', new URL(site).host);
  } finally { ws.close(); }
})();
