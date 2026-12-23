'use strict';
/* Altyazılar: telefondan gelen .srt / .vtt, MKV iz adları ve MP4 içindeki yazılar */
(function () {
  const stamp = t => { const m = t.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})/); return m ? ((+(m[1] || 0)) * 3600 + +m[2] * 60 + +m[3]) * 1000 + +m[4].padEnd(3, '0') : null; };

  S.cleanSub = t => String(t || '').replace(/[\0\r]/g, '').replace(/<br\s*\/?>/gi, '\n').replace(/\{\\[^}]*\}/g, '').replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '’').replace(/&amp;/g, '&').trim();

  /* TV, MKV içindeki altyazıların dilini söylemiyor (hepsi "Altyazı 1, 2…" olur). Adları dosyanın başındaki iz tablosundan okuruz.
     Tablo henüz tam gelmediyse null, MKV değilse ya da tablo yoksa boş liste döner. */
  S.mkvTracks = function (b) {
    const none = { subs: [], audios: [] };
    const num = (p, id) => { const f = b[p]; let n = 1, m = 128; while (n < 9 && !(f & m)) { n++; m >>= 1; } if (n > 8 || p + n > b.length) return null; let v = id ? f : f & (m - 1); for (let i = 1; i < n; i++) v = v * 256 + b[p + i]; return { v, n }; };
    const head = p => { const i = num(p, true), s = i && num(p + i.n); return s && { id: i.v, at: p + i.n + s.n, end: p + i.n + s.n + s.v }; };
    const each = (from, to, f) => { for (let p = from; p < to;) { const h = head(p); if (!h || h.end > to) return; f(h); p = h.end; } };
    const txt = h => new TextDecoder().decode(b.subarray(h.at, h.end)).replace(/\0/g, '');
    if (b.length < 4) return null; if (b[0] !== 0x1A || b[1] !== 0x45 || b[2] !== 0xDF || b[3] !== 0xA3) return none;
    for (let p = 0; p < b.length;) {
      const h = head(p); if (!h) return null;
      if (h.id === 0x18538067) { p = h.at; continue; }
      if (h.id === 0x1F43B675) return none;
      if (h.id === 0x1654AE6B) {
        if (h.end > b.length) return null; const out = { subs: [], audios: [] };
        each(h.at, h.end, e => {
          if (e.id !== 0xAE) return; const t = { lang: 'eng', name: '', forced: false, codec: '' }; let type = 0, ietf = '';
          each(e.at, e.end, x => { if (x.id === 0x83) type = b[x.at]; else if (x.id === 0x22B59C) t.lang = txt(x); else if (x.id === 0x22B59D) ietf = txt(x); else if (x.id === 0x536E) t.name = txt(x); else if (x.id === 0x86) t.codec = txt(x); else if (x.id === 0x55AA) t.forced = b[x.end - 1] === 1; });
          t.lang = ietf || t.lang; if (/forced|zorunlu/i.test(t.name)) t.forced = true;
          if (type === 17) out.subs.push(t); if (type === 2) out.audios.push(t);
        });
        return out;
      }
      p = h.end;
    }
    return null;
  };
  /* Yayın açılmadan önce okunup bağlantı kapatılır: çoğu IPTV hesabı aynı anda tek bağlantıya izin verir. */
  S.mkvPeek = async function (url) {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 2500);
    try {
      const r = await fetch(url, { headers: { Range: 'bytes=0-1048575' }, signal: stop.signal }); if (!r.ok) return null;
      const rd = r.body.getReader(); let all = new Uint8Array(0);
      while (all.length < 1048576) {
        const { done, value } = await rd.read(); if (done) return null;
        const n = new Uint8Array(all.length + value.length); n.set(all); n.set(value, all.length); all = n;
        const got = S.mkvTracks(all); if (got) return got;
      }
    } catch (e) { /* adlar olmadan da oynar */ } finally { clearTimeout(t); stop.abort(); }
    return null;
  };

  /* TV, MP4 içindeki altyazıları listeliyor ama yazısını da dilini de vermiyor (gerçek filmde ölçüldü). Dosyanın iz tablosunu okuyup
     yazıları kendimiz çekeriz: her satır dosyada birkaç yüz baytlık bir parçadır, oynayan yerin biraz ilerisi hazır tutulur. */
  const u16 = (b, p) => b[p] * 256 + b[p + 1], u32 = (b, p) => u16(b, p) * 65536 + u16(b, p + 2), u64 = (b, p) => u32(b, p) * 4294967296 + u32(b, p + 4);
  const four = (b, p) => String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3]);
  const boxes = (b, from, to) => { const out = []; for (let p = from; p + 8 <= to;) { let n = u32(b, p), h = 8; if (n === 1) { n = u64(b, p + 8); h = 16; } else if (!n) n = to - p; if (n < h || p + n > to) break; out.push({ t: four(b, p + 4), at: p + h, end: p + n }); p += n; } return out; };
  const inside = (b, x, names) => names.reduce((a, t) => a && boxes(b, a.at, a.end).find(k => k.t === t), x);

  /* b: bir izin (trak) içeriği. Yazı izi değilse null. */
  S.mp4Track = function (b, scale) {
    const all = { at: 0, end: b.length }, h = inside(b, all, ['mdia', 'hdlr']), st = inside(b, all, ['mdia', 'minf', 'stbl', 'stsd']), md = inside(b, all, ['mdia', 'mdhd']), sz = inside(b, all, ['mdia', 'minf', 'stbl', 'stsz']);
    if (!h || !st || !md || !sz || !/^(text|sbtl|subt)$/.test(four(b, h.at + 8)) || four(b, st.at + 12) !== 'tx3g') return null;
    const v = b[md.at], code = u16(b, md.at + (v ? 32 : 20)), nm = inside(b, all, ['udta', 'name']), one = u32(b, sz.at + 4);
    const lang = code >= 0x400 ? [10, 5, 0].map(s => String.fromCharCode(96 + ((code >> s) & 31))).join('') : '';
    let lines = 0; for (let i = 0, n = u32(b, sz.at + 8); i < n; i++) if ((one || u32(b, sz.at + 12 + i * 4)) > 2) lines++;
    return { lang: lang === 'und' ? '' : lang, name: nm ? new TextDecoder().decode(b.subarray(nm.at, nm.end)).replace(/\0/g, '').trim() : '', forced: b[st.at + 24] >= 128, lines, b, scale: scale || 1000, ts: u32(b, md.at + (v ? 20 : 12)) || 1000 };
  };
  /* Aynı dilde çok az satırı olan iz, yalnızca filmdeki yabancı konuşmaların çevirisidir. */
  S.mp4Rank = list => { list.forEach(t => { const most = Math.max(...list.filter(o => o.lang === t.lang).map(o => o.lines)); if (/forced|zorunlu/i.test(t.name) || t.lines < most * 0.35) t.forced = true; }); return list; };
  /* Bir izin bütün satırlarının zamanı ve dosyadaki yeri. */
  S.mp4Lines = function (t) {
    const b = t.b, all = { at: 0, end: b.length }, tab = n => inside(b, all, ['mdia', 'minf', 'stbl', n]), out = [];
    const sz = tab('stsz'), tt = tab('stts'), sc = tab('stsc'), co = tab('stco'), c64 = co ? null : tab('co64'), ch = co || c64; if (!sz || !tt || !sc || !ch) return out;
    let shift = 0; const el = inside(b, all, ['edts', 'elst']);
    if (el) { const v = b[el.at]; for (let i = 0, p = el.at + 8, n = u32(b, el.at + 4); i < n && p < el.end; i++, p += v ? 20 : 12) { const dur = v ? u64(b, p) : u32(b, p), hi = u32(b, p + (v ? 8 : 4)); if (hi === 4294967295) { shift += dur / t.scale * 1000; continue; } shift -= (v ? u64(b, p + 8) : hi) / t.ts * 1000; break; } }
    const count = u32(b, sz.at + 8), one = u32(b, sz.at + 4), chunks = u32(b, ch.at + 4), runs = u32(b, sc.at + 4); let run = 0, ti = 0, left = 0, step = 0, time = 0, s = 0;
    for (let c = 0; c < chunks && s < count; c++) {
      while (run + 1 < runs && u32(b, sc.at + 8 + (run + 1) * 12) <= c + 1) run++;
      let at = co ? u32(b, ch.at + 8 + c * 4) : u64(b, ch.at + 8 + c * 8);
      for (let k = u32(b, sc.at + 12 + run * 12); k > 0 && s < count; k--, s++) {
        while (!left && tt.at + 8 + ti * 8 < tt.end) { left = u32(b, tt.at + 8 + ti * 8); step = u32(b, tt.at + 12 + ti * 8); ti++; }
        const n = one || u32(b, sz.at + 12 + s * 4); if (n > 2) out.push({ a: time / t.ts * 1000 + shift, b: (time + step) / t.ts * 1000 + shift, at, n });
        at += n; time += step; left--;
      }
    }
    return out;
  };
  S.mp4Text = b => { const n = Math.min(u16(b, 0), b.length - 2), t = b.subarray(2, 2 + n), wide = n > 1 && ((t[0] === 0xFE && t[1] === 0xFF) || (t[0] === 0xFF && t[1] === 0xFE)); return S.cleanSub(new TextDecoder(wide ? (t[0] === 0xFE ? 'utf-16be' : 'utf-16le') : 'utf-8').decode(t).replace(/^\uFEFF/, '')); };

  /* Görüntünün anahtar kareleri, ms. Oynatıcı yalnızca bunlardan başlayabiliyor (bkz. player.js goal). */
  S.mp4Keys = function (md, tt, ss) {
    const ts = u32(md, md[0] ? 20 : 12) || 1000, runs = u32(tt, 4), out = []; let i = 0, first = 1, time = 0;
    for (let k = 0, n = u32(ss, 4); k < n; k++) {
      const s = u32(ss, 8 + k * 4); let c;
      while (i < runs && s >= first + (c = u32(tt, 8 + i * 8))) { time += c * u32(tt, 12 + i * 8); first += c; i++; }
      if (i < runs) out.push(Math.round((time + (s - first) * u32(tt, 12 + i * 8)) / ts * 1000));
    }
    return out;
  };
  /* Basılan yöndeki, istenen yere en yakın anahtar kare. Yarım adımdan (en çok 3 sn) yakındakiler sayılmaz: tuş her zaman gözle görülür bir yere götürür. */
  S.keyNear = function (keys, from, to) {
    const back = to < from, step = Math.min(3000, Math.abs(to - from) / 2); let best = null;
    for (const k of keys || []) if ((back ? k <= from - step : k >= from + step) && (best === null || Math.abs(k - to) < Math.abs(best - to))) best = k;
    return best === null ? to : best;
  };

  /* Kaldığı yerden devam için: o andaki ya da hemen önceki anahtar kare. */
  S.keyBefore = (keys, at) => { let k = null; for (const x of keys || []) if (x <= at) k = x; return k; };

  S.Mp4Subs = class {
    constructor(url) { this.url = this.from = url.split('#')[0]; this.tracks = []; this.lines = []; this.cues = []; this.run = 0; this.miss = 0; this.rest = 0; this.off = false; this.known = new Promise(r => { this.tell = r; }); }
    async bytes(at, n, ms) {
      const stop = this.stopper = new AbortController(), t = setTimeout(() => stop.abort(), ms || 9000);
      try {
        const r = await fetch(this.url, { headers: { Range: 'bytes=' + at + '-' + (at + n - 1) }, signal: stop.signal, cache: 'no-store' });
        if (r.status !== 206) { stop.abort(); throw new Error('parça yok ' + r.status); }
        this.size = +(r.headers.get('content-range') || '').split('/')[1] || this.size || Infinity; if (r.url) this.url = r.url;
        return new Uint8Array(await r.arrayBuffer());
      } catch (e) { this.url = this.from; throw e; } finally { clearTimeout(t); }
    }
    /* Dosyanın [at, at+n) aralığı; eldeki parçada yoksa en az 'min' bayt okunur. Tek seferde 8 MB istemek TV'de bağlantıyı kopartıyor. */
    async part(at, n, min) {
      const w = this.win; if (w && at >= w.at && at + n <= w.at + w.b.length) return w.b.subarray(at - w.at, at - w.at + n);
      if (at + n > this.size) throw new Error('dosya kısa');
      const b = await this.bytes(at, Math.max(n, min || 0), 15000); this.win = { at, b }; return b.subarray(0, n);
    }
    /* Görüntü izinden yalnızca üç küçük tablo okunur; kare boyları (birkaç MB) atlanır. */
    async sync(x, read) {
      const got = {}, walk = async (p, end) => {
        while (p + 16 < end && !this.off && !(got.mdhd && got.stts && got.stss)) {
          const k = await read(p), n = k.end - k.at; p = k.end;
          if (/^(mdia|minf|stbl)$/.test(k.t)) await walk(k.at, k.end); else if (/^(mdhd|stts|stss)$/.test(k.t) && n < 1e6) got[k.t] = (await this.part(k.at, n, 4096)).slice();
        }
      };
      await walk(x.at, x.end); return got.mdhd && got.stts && got.stss ? S.mp4Keys(got.mdhd, got.stts, got.stss) : null;
    }
    /* Ses tabloları atlanır; yazı izleri bütün, görüntü izi yalnızca anahtar kareleri için okunur. */
    async open() { try { return await this.scan(); } finally { this.tell(); } } // known: anahtar kareler okundu ya da okunamayacağı belli oldu
    async scan() {
      const out = [], read = async p => { const h = await this.part(p, 16, 4096); let n = u32(h, 0), k = 8; if (n === 1) { n = u64(h, 8); k = 16; } else if (!n) n = this.size - p; if (n < k) throw new Error('bozuk'); return { t: four(h, 4), at: p + k, end: p + n }; };
      this.size = Infinity; if (four(await this.part(0, 16, 65536), 4) !== 'ftyp') return [];
      let moov = null; for (let p = 0, i = 0; i < 20 && p + 16 < this.size && !this.off && !moov; i++) { const x = await read(p); if (x.t === 'moov') moov = x; p = x.end; }
      let scale = 1000;
      for (let p = moov ? moov.at : 0; moov && p + 16 < moov.end && !this.off;) {
        const x = await read(p), n = x.end - x.at; p = x.end;
        if (x.t === 'mvhd') { const b = await this.part(x.at, Math.min(n, 32), 4096); scale = u32(b, b[0] ? 20 : 12); }
        if (x.t !== 'trak' || n < 64) continue;
        const top = await this.part(x.at, Math.min(n, 2048), 4096), i = top.findIndex((c, j) => c === 104 && four(top, j) === 'hdlr');
        if (i >= 0 && !this.keys && four(top, i + 12) === 'vide') { this.keys = await this.sync(x, read).catch(() => null); this.tell(); }
        if (i < 0 || !/^(text|sbtl|subt)$/.test(four(top, i + 12)) || n > 2e6) continue;
        const t = S.mp4Track((await this.part(x.at, n, Math.min(1048576, moov.end - x.at))).slice(), scale); if (t) out.push(t);
      }
      this.win = null; return (this.tracks = S.mp4Rank(out));
    }
    pick(i) { this.run++; this.cues = []; this.miss = 0; this.rest = 0; this.lines = i === null || !this.tracks[i] ? [] : S.mp4Lines(this.tracks[i]); }
    /* Önce ekranda olması gereken satır, sonra ileriye doğru bir buçuk dakika. */
    async need(ms) {
      if (this.busy || this.off || Date.now() < this.rest) return;
      const first = this.lines.findIndex(l => !l.ok && l.b > ms), f = this.lines[first]; if (!f || f.a > ms + 90000) return;
      const set = [f]; for (let i = first + 1, l; (l = this.lines[i]) && !l.ok && l.a < ms + 90000 && l.at >= f.at && l.at + l.n - f.at < 65536; i++) set.push(l);
      const run = this.run, end = set[set.length - 1]; this.busy = true;
      try {
        const b = await this.bytes(f.at, end.at + end.n - f.at); if (run !== this.run) return; this.miss = 0;
        set.forEach(l => { l.ok = true; const text = S.mp4Text(b.subarray(l.at - f.at, l.at - f.at + l.n)); if (text) this.cues.push({ a: l.a, b: l.b, text }); }); this.cues.sort((x, y) => x.a - y.a);
      } catch (e) { if (run === this.run && ++this.miss > 2) { f.ok = true; this.miss = 0; this.rest = Date.now() + 4000; } } finally { this.busy = false; }
    }
    stop() { this.off = true; this.run++; this.lines = []; if (this.stopper) this.stopper.abort(); }
  };

  S.parseSubs = function (text) {
    const cues = [];
    for (const block of text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split(/\n{2,}/)) {
      const lines = block.split('\n');
      const i = lines.findIndex(l => l.includes('-->'));
      if (i < 0) continue;
      const [a, b] = lines[i].split('-->').map(stamp);
      const body = S.cleanSub(lines.slice(i + 1).join('\n'));
      if (a !== null && b !== null && body) cues.push({ a, b, text: body });
    }
    return cues.sort((x, y) => x.a - y.a);
  };

  /* Türkçe altyazıların çoğu hâlâ Windows-1254 ile kayıtlı; UTF-8 değilse öyle oku. */
  S.decodeSubs = function (bytes) {
    if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(bytes);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { return new TextDecoder('windows-1254').decode(bytes); }
  };

  S.cueAt = function (cues, ms) {
    let lo = 0, hi = cues.length - 1, at = -1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (cues[mid].a <= ms) { at = mid; lo = mid + 1; } else hi = mid - 1; }
    const out = [];
    for (let i = at; i >= 0 && i > at - 4; i--) if (cues[i].b > ms) out.unshift(cues[i].text);
    return out.join('\n');
  };
})();
