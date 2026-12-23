'use strict';
/* TV'deki en eski Node ile (v4) servisin gerçekten çalıştığını gösterir: npx -y node@4 dev/node4-check.js */
setTimeout(function () { console.log('HATA: 20 saniyede bitmedi'); process.exit(1); }, 20000).unref();
var http = require('http'), fs = require('fs'), os = require('os'), path = require('path');
var svc = require('../tv/service/index.js');
var file = path.join(os.tmpdir(), 'superapp-node4-' + process.pid + '.json'), hits = [];
var tv = http.createServer(function (q, r) { var b = ''; q.on('data', function (c) { b += c; }); q.on('end', function () { hits.push(q.url + ' ' + b); r.writeHead(201); r.end(); }); });
tv.listen(0, '127.0.0.1', function () {
  var s = new svc.Service({ port: 0, bind: '127.0.0.1', file: file, dialPort: tv.address().port, apiPort: tv.address().port });
  s.start(function (e) {
    if (e) throw e;
    s.pairs.show(true); var kod = s.pairs.code.value, k = '';
    function req(method, p, body, done) {
      var r = http.request({ host: '127.0.0.1', port: s.port, path: p, method: method, headers: { 'content-type': 'application/json' } }, function (res) { var t = ''; res.setEncoding('utf8'); res.on('data', function (c) { t += c; }); res.on('end', function () { done(res.statusCode, t); }); });
      r.end(body);
    }
    req('GET', '/', '', function (c, page) {
     req('POST', '/pair', JSON.stringify({ code: kod, name: 'Deneme ş' }), function (c0, t0) {
      k = JSON.parse(t0).key;
      req('POST', '/send?k=' + k, JSON.stringify({ u: 'https://youtu.be/dQw4w9WgXcQ' }), function (c2, t2) {
        req('POST', '/api/playlist?k=' + k, JSON.stringify({ server: 's.com', user: 'ş', pass: 'b' }), function (c3, t3) {
          req('GET', '/send?k=hatali&u=x', '', function (c4) {
            var f = svc.frame(1, new Buffer('merhaba ş')), got = '';
            svc.readFrames(f, function (op, p) { got = p.toString(); });
            console.log(process.version, 'sayfa', c, page.length > 5000, '| eşleşme', c0, s.pairs.list()[0].name, fs.readFileSync(file, 'utf8').indexOf(k) < 0, '| youtube', t2, hits[0], '| liste', t3, JSON.parse(fs.readFileSync(file, 'utf8')).playlist.user, '| anahtarsız', c4, '| çerçeve', got);
            req('GET', '/ui/apps?k=' + s.store.data.ui, '', function (c5, t5) { console.log('uygulamalar', c5, t5.slice(0, 80)); fs.unlinkSync(file); s.stop(); tv.close(); process.exit(0); });
          });
        });
      });
     });
    });
  });
});
