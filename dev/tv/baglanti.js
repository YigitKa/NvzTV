/* Telefonun gönderdiği isteği taklit eder: node dev/tv/baglanti.js <link>  (anahtarı TV'deki sayfadan alır, ekrana yazmaz) */
(async()=>{const p=(await fetch('http://127.0.0.1:9333/json').then(r=>r.json())).find(x=>x.type==='page'),ws=new WebSocket(p.webSocketDebuggerUrl);await new Promise((a,b)=>{ws.onopen=a;ws.onerror=b});
const adr=await new Promise(r=>{ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id===1)r(m.result.result.value)};ws.send(JSON.stringify({id:1,method:'Runtime.evaluate',params:{expression:'S.link.address()',returnByValue:true}}))});ws.close();
const u=new URL(adr),k=u.searchParams.get('k')||new URLSearchParams(u.hash.slice(1)).get('k');console.log('adres',u.host,'anahtar',k?'var':'yok');require('fs').writeFileSync('dev/tv/.k',k||'')})()
