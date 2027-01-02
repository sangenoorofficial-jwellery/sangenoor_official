'use strict';

/*
 * Picks the address start.bat should open.
 * 1. Prefer the clean local site name http://sangenoor4173. Port 80 may be
 *    answered by XAMPP Apache (proxying Node) or directly by Node's built-in
 *    clean-address listener; when port 80 is still free before startup, Node
 *    will claim it a moment later.
 * 2. If another program owns port 80, fall back to the direct Node.js server
 *    on port 4173.
 * If the Windows hosts entry for sangenoor4173 is missing, the Chrome/Edge
 * native name sangenoor4173.localhost is used instead (same server, same port).
 */

const dns = require('node:dns');
const http = require('node:http');

const DIRECT_PORT = 4173;

function resolves(host) {
  return new Promise((resolve) => {
    dns.lookup(host, (error) => resolve(!error));
  });
}

// Returns 'ours' (this site already answers on port 80), 'free' (nothing is
// listening yet, so Node can open port 80 itself) or 'other' (another service).
function probePort80State(host) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (state) => {
      if (settled) return;
      settled = true;
      resolve(state);
    };
    const req = http.get(
      {
        host: '127.0.0.1',
        port: 80,
        path: '/',
        headers: { Host: host },
        timeout: 1500,
      },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          if (body.length < 6000) body += chunk;
        });
        res.on('end', () => {
          // 502/503 means the proxy vhost exists but Node is not up yet.
          const ours =
            res.statusCode === 502 ||
            res.statusCode === 503 ||
            (res.statusCode === 200 && /Sang e Noor/i.test(body));
          done(ours ? 'ours' : 'other');
        });
      }
    );
    req.on('timeout', () => {
      req.destroy();
      done('other');
    });
    req.on('error', (error) => done(error && error.code === 'ECONNREFUSED' ? 'free' : 'other'));
  });
}

function probePort80(host) {
  return probePort80State(host).then((state) => state === 'ours');
}

async function pickSiteUrl() {
  const host = (await resolves('sangenoor4173')) ? 'sangenoor4173' : 'sangenoor4173.localhost';
  const port80 = await probePort80State(host);
  return port80 === 'ours' || port80 === 'free' ? `http://${host}` : `http://${host}:${DIRECT_PORT}`;
}

if (require.main === module) {
  pickSiteUrl()
    .then((url) => console.log(url))
    .catch(() => console.log(`http://sangenoor4173:${DIRECT_PORT}`));
}

module.exports = { pickSiteUrl, probePort80, probePort80State };
