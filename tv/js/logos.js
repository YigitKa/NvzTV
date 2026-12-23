'use strict';
/* Kanal logoları açık tv-logo/tv-logos arşivinden gelir. Dizin (dosya adları) ayda bir internetten alınır, pakette liste yoktur;
   ülke kodu dosya adının sonundan çıkar ("trt-1-tr.png" → TR). Görselin kendisi kanal ekrana gelince istenir. */
(function () {
  const TREE = 'https://api.github.com/repos/tv-logo/tv-logos/git/trees/main?recursive=1', FILES = 'https://cdn.jsdelivr.net/gh/tv-logo/tv-logos@main/countries/', MONTH = 30 * 864e5;

  /* Dizin 2,7 MB: ayrı bir iş parçacığında okunur, ülke başına "klasör, son ek, adlar" biçiminde 150 KB'a iner. Dışarıdaki hiçbir şeyi kullanamaz. */
  function pack(tree) {
    const dirs = {}, out = {}; tree.forEach(x => {
      const m = /^countries\/(.+)\/([a-z0-9-]+)\.png$/.exec(x.path); if (!m || /-hz-/.test(m[2]) || /(^|\/)(hd|custom|obsolete|screen-bug|other|local|us-local)(\/|$)/.test(m[1])) return; (dirs[m[1]] = dirs[m[1]] || []).push(m[2]);
    });
    Object.keys(dirs).sort((a, b) => dirs[b].length - dirs[a].length).forEach(d => {
      const n = {}; dirs[d].forEach(f => { const t = f.split('-').pop(); n[t] = (n[t] || 0) + 1; }); const end = Object.keys(n).sort((a, b) => n[b] - n[a])[0], code = end === 'uk' ? 'GB' : end.length === 2 ? end.toUpperCase() : 'XX';
      (out[code] = out[code] || []).push([d, end, dirs[d].map(f => (f.endsWith('-' + end) ? f.slice(0, -end.length - 1) : f + '!')).join(' ')]);
    });
    return out;
  }
  const plain = s => { const k = S.fold(s).replace(/[^a-z0-9]/g, ''), a = k.replace(/(hd|fhd|uhd|4k)$/, '') || k; return a.length > 4 ? a.replace(/tv$/, '') : a; };

  const L = S.logos = {
    pack, plain, index: null, kept: S.db.get('logos', null),
    use(d) {
      const m = this.index = new Map(); Object.keys(d).forEach(land => d[land].forEach(([dir, end, names]) => names.split(' ').sort((a, b) => /-hd\b/.test(a) - /-hd\b/.test(b)).forEach(n => {
        const bare = n.replace(/!$/, ''), k = plain(bare), at = m.get(k) || m.set(k, {}).get(k); if (!at[land]) at[land] = dir + '/' + (n === bare ? n + '-' + end : bare) + '.png';
      })));
    },
    async load() {
      if (this.kept && !this.index) this.use(this.kept.d); if (this.busy || (this.kept && Date.now() - this.kept.at < MONTH)) return; this.busy = true;
      try {
        const d = await new Promise((ok, no) => {
          const w = new Worker(URL.createObjectURL(new Blob(['var pack=' + pack + ';fetch(' + JSON.stringify(TREE) + ').then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(j){postMessage({d:pack(j.tree)})}).catch(function(e){postMessage({x:String(e)})})'], { type: 'text/javascript' })));
          w.onmessage = e => { w.terminate(); e.data.d ? ok(e.data.d) : no(new Error(e.data.x)); }; w.onerror = () => no(new Error('worker'));
        });
        if (Object.keys(d).length > 10) { this.kept = { at: Date.now(), d }; S.db.set('logos', this.kept); this.use(d); }
      } catch (e) { console.warn('Kanal logoları alınamadı', e); }
      this.busy = false;
    },
    /* Önce kanalın ülkesi, sonra uluslararası arşiv, sonra aynı dili konuşan ülkeler. Adı üç ayrı ülkede geçen kanal (Discovery, Eurosport) uluslararasıdır, hangisinde varsa oradan. */
    at(key, land) {
      const m = this.index.get(key); if (!m) return ''; if (m[land]) return m[land]; if (m.XX) return m.XX; const all = Object.keys(m), lang = S.tongue(land), near = all.find(x => S.tongue(x) === lang); if (near) return m[near];
      return all.length > 2 && key.length > 2 ? m[['GB', 'US'].find(x => m[x]) || all[0]] : '';
    }
  };
  /* "beIN SPORTS 1 Yedek" → beIN SPORTS 1 → beIN SPORTS. Bulunmazsa boş: sağlayıcının logosu ya da harf rozeti kalır. */
  S.tvLogo = function (name, land) {
    if (!L.index) return ''; let k = plain(name);
    for (let i = 0; i < 3 && k.length > 1; i++) {
      const hit = L.at(k, land || S.country); if (hit) return FILES + hit;
      const less = k.replace(/(yedek|auto|cep|plus|live|raw|event|backup)+\d*$/, '').replace(i ? /\d+$/ : /$^/, ''); if (less !== k) { k = less; continue; } if (i) break;
    }
    return '';
  };
})();
