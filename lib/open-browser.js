'use strict';

/*
 * Used by start.bat: waits until the local website answers, then opens it in
 * Google Chrome. Falls back to the Windows default browser if Chrome is gone.
 * The readiness probe always connects to 127.0.0.1 with the real Host header,
 * so it works for the local site name even before DNS/hosts has caught up.
 */

const fs = require('node:fs');
const http = require('node:http');
const { spawn } = require('node:child_process');

function defaultLaunch(browser, url) {
  let child;
  if (browser && fs.existsSync(browser)) {
    child = spawn(browser, [url], { detached: true, stdio: 'ignore' });
  } else {
    child = spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true });
  }
  child.on('error', () => {});
  child.unref();
}

function openWhenReady(browser, url, options = {}) {
  const launch = options.launch || defaultLaunch;
  const retryMs = options.retryMs || 250;
  const maxAttempts = options.maxAttempts || 80; // about 20 seconds
  let attempts = 0;

  const tryOpen = () => {
    let target;
    try {
      target = new URL(url);
    } catch {
      if (options.onDone) options.onDone(false);
      return;
    }
    const port = target.port ? Number(target.port) : target.protocol === 'https:' ? 443 : 80;
    const req = http.get(
      {
        host: '127.0.0.1',
        port,
        path: `${target.pathname || '/'}${target.search || ''}`,
        headers: { Host: target.host },
        timeout: 1500,
      },
      (res) => {
        res.resume();
        launch(browser, url);
        if (options.onDone) options.onDone(true);
      }
    );
    req.on('timeout', () => req.destroy());
    req.on('error', () => {
      attempts += 1;
      if (attempts < maxAttempts) {
        setTimeout(tryOpen, retryMs);
        return;
      }
      // Server did not answer in time; open the page anyway so the browser can retry.
      launch(browser, url);
      if (options.onDone) options.onDone(false);
    });
  };
  tryOpen();
}

if (require.main === module) {
  // An empty browser argument means "use the Windows default browser".
  const [browser, url] = process.argv.slice(2);
  if (url === undefined) process.exit(1);
  openWhenReady(browser, url);
}

module.exports = { openWhenReady };
