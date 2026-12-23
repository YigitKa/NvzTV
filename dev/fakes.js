'use strict';
/* Testler için sahte TV (YouTube yayınlama + uygulama açma). Sahte IPTV yanıtları fake-iptv.js'tedir; o dosya tarayıcı demosuyla ortaktır. */
const http = require('http');
const fake = require('./fake-iptv.js');

exports.fakeTv = function () {
  const calls = [];
  const server = http.createServer((req, res) => {
    let body = ''; req.on('data', c => { body += c; });
    req.on('end', () => {
      if (req.method === 'GET') { res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end('{"code":404}'); }
      calls.push({ method: req.method, path: req.url, body }); res.writeHead(req.url.startsWith('/ws/apps/YouTube') ? 201 : 200); res.end(); });
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok({ calls, port: server.address().port, close: () => server.close() })));
};

exports.fakeIptv = fake.fakeIptv;
exports.svg = fake.svg;
