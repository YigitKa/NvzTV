(async()=>{const key=c=>{const e=new KeyboardEvent("keydown",{bubbles:true,cancelable:true});Object.defineProperty(e,"keyCode",{value:c});(document.activeElement||document.body).dispatchEvent(e)},nap=ms=>new Promise(r=>setTimeout(r,ms));
let st=document.getElementById('dnm');if(!st){st=document.createElement('style');st.id='dnm';document.head.appendChild(st)}
if(S.app.zone==='nav')key(40);const o=[],R=S.app.page.rows,art=S.sky.art;
const tur=async(ad,css,no)=>{st.textContent=css;S.sky.art=no?()=>{}:art;R.row.x=3;R.focus();await nap(1100);let n=0,u=0,mx=0,s=performance.now(),l=s,i=0;const t=setInterval(()=>{key(i<5?39:37);if(++i>9)clearInterval(t)},330);
await new Promise(ok=>{const k=t=>{n++;const d=t-l;if(d>50)u++;if(d>mx)mx=d;l=t;t-s<3900?requestAnimationFrame(k):ok()};requestAnimationFrame(k)});o.push(ad.padEnd(26)+(n/3.9).toFixed(0)+' k/sn, takılma '+u+', en uzun '+mx.toFixed(0))};
for(const [a,c,no] of DENE)await tur(a,c,no);st.textContent='';S.sky.art=art;return o.join('\n')})()
