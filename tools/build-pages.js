'use strict';

/*
 * Builds the static GitHub Pages edition of Sang e Noor.
 *
 *   node tools/build-pages.js
 *       Refreshes the ready-to-publish files at the project root:
 *       index.html, 404.html, admin.html, inbox.html, catalog.js,
 *       catalog.json, uploads/.
 *
 *   node tools/build-pages.js --out dist
 *       Assembles a clean deployment folder from the committed Pages files,
 *       the public website assets and the serverless inbox API (no local
 *       server, data/ or private uploads).
 *
 * The storefront on GitHub Pages and Vercel is static. Order details, reviews
 * and custom-piece requests are sent to the live inbox API on Vercel
 * (https://sangenoor-official.vercel.app), which saves them privately in
 * Vercel Blob and notifies the owner. Owner Studio (adding pieces, photos and
 * settings) still runs on the local Node.js server.
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const PAGE_FILES = ['index.html', '404.html', 'admin.html', 'inbox.html', 'catalog.js', 'catalog.json', '.nojekyll'];
// Public address of the live inbox API (also the Vercel production site).
const LIVE_API_BASE = 'https://sangenoor-official.vercel.app';

function fail(message) {
  console.error(`Pages build failed: ${message}`);
  process.exit(1);
}

function readUtf8(file) {
  return fs.readFileSync(file, 'utf8');
}

function writeUtf8(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

function copyDir(src, dest, skipNames = new Set()) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (skipNames.has(entry.name)) continue;
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDir(from, to, new Set());
    else if (entry.isFile()) fs.copyFileSync(from, to);
  }
}

function staticIndexHtml() {
  let html = readUtf8(path.join(PUBLIC_DIR, 'index.html'));

  html = html.replace(
    '<html lang="en">',
    `<html lang="en" data-zn-mode="static" data-zn-asset-base="public/images/" data-zn-upload-base="uploads/" data-zn-api-base="${LIVE_API_BASE}">`
  );
  if (!html.includes('data-zn-mode="static"')) fail('could not mark public/index.html as static');

  // Bundled images, styles and scripts stay in public/ and work under any
  // GitHub Pages sub-path (https://name.github.io/repo/) as well as from disk.
  html = html.replace(/(href|src)="\/(images\/[^"]*)"/g, '$1="public/$2"');
  html = html.replace('href="/favicon.png"', 'href="public/favicon.png"');
  html = html.replace('href="/apple-touch-icon.png"', 'href="public/apple-touch-icon.png"');
  html = html.replaceAll('href="/css/', 'href="public/css/');
  html = html.replace('src="/js/app.js"', 'src="public/js/app.js"');
  html = html.replace('href="/admin"', 'href="admin.html"');

  const appTag = '  <script src="public/js/app.js" defer></script>';
  if (!html.includes(appTag)) fail('could not find the app.js script tag in public/index.html');
  html = html.replace(appTag, '  <script src="catalog.js" defer></script>\n  <script src="public/js/app.js" defer></script>');

  const leftover = html.match(/(?:href|src)="\/[^"]*"/);
  if (leftover) fail(`static index.html still has a root-only link: ${leftover[0]}`);
  return html;
}

function staticNotFoundHtml() {
  let html = readUtf8(path.join(PUBLIC_DIR, '404.html'));
  html = html.replace(/(href|src)="\/(images\/[^"]*)"/g, '$1="public/$2"');
  html = html.replace('href="/favicon.png"', 'href="public/favicon.png"');
  html = html.replace('href="/css/fonts.css"', 'href="public/css/fonts.css"');
  html = html.replace('href="/#shop"', 'href="./#shop"');
  html = html.replace('href="/"', 'href="./"');

  const leftover = html.match(/(?:href|src)="\/[^"]*"/);
  if (leftover) fail(`static 404.html still has a root-only link: ${leftover[0]}`);
  return html;
}

function staticInboxHtml() {
  const templatePath = path.join(ROOT, 'tools', 'inbox-template.html');
  if (!fs.existsSync(templatePath)) fail('tools/inbox-template.html was not found.');
  let html = readUtf8(templatePath);
  if (!html.includes('__API_BASE__')) fail('inbox-template.html is missing the __API_BASE__ placeholder');
  html = html.replaceAll('__API_BASE__', LIVE_API_BASE);
  return html;
}

function staticAdminHtml() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Owner Studio &mdash; Sang e Noor</title>
  <meta name="robots" content="noindex">
  <link rel="icon" href="public/favicon.png" type="image/png">
  <link rel="stylesheet" href="public/css/fonts.css">
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
      padding: 32px 20px; font-family: 'Jost', 'Segoe UI', Arial, sans-serif; color: #1d1712;
      background: radial-gradient(700px 480px at 82% 12%, rgba(216, 185, 141, 0.42), transparent 64%), linear-gradient(135deg, #f9f4eb 0%, #efe5d6 100%);
    }
    main { width: min(600px, 100%); text-align: center; }
    .mark { width: 72px; height: 72px; margin: 0 auto 22px; display: block; border-radius: 18px; object-fit: cover; object-position: center; background: #080808; box-shadow: 0 12px 28px rgba(29, 23, 18, 0.2); }
    .eyebrow { margin: 0 0 14px; color: #8e6537; font-size: 0.68rem; font-weight: 500; letter-spacing: 0.26em; text-transform: uppercase; }
    h1 { margin: 0 0 16px; font-family: 'Cormorant Garamond', Georgia, serif; font-size: clamp(2.6rem, 9vw, 4.2rem); font-weight: 500; line-height: 1; letter-spacing: -0.01em; }
    h1 em { color: #8e6537; font-style: italic; }
    p { max-width: 490px; margin: 0 auto 16px; color: #78695b; font-size: 0.96rem; line-height: 1.8; }
    code { padding: 2px 6px; border-radius: 6px; background: rgba(29, 23, 18, 0.07); color: #1d1712; font-size: 0.86em; }
    .actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin-top: 28px; }
    a { display: inline-flex; align-items: center; gap: 8px; padding: 14px 26px; border-radius: 999px; text-decoration: none; font-size: 0.72rem; font-weight: 500; letter-spacing: 0.15em; text-transform: uppercase; transition: transform 0.25s, background 0.25s, color 0.25s, border-color 0.25s; }
    a.primary { background: #1d1712; color: #fcf9f4; border: 1px solid #1d1712; }
    a.primary:hover { background: #8e6537; border-color: #8e6537; transform: translateY(-2px); }
    a.secondary { border: 1px solid rgba(29, 23, 18, 0.26); color: #1d1712; }
    a.secondary:hover { background: #1d1712; color: #fcf9f4; transform: translateY(-2px); }
  </style>
</head>
<body>
  <main>
    <img class="mark" src="public/images/brand/logo.png" alt="" width="713" height="619">
    <p class="eyebrow">Owner Studio &middot; Local access</p>
    <h1>Owner Studio lives<br><em>on your computer.</em></h1>
    <p>This public showcase is hosted on GitHub Pages, which can only serve the storefront. Adding pieces, uploading photos and changing settings need the private local studio server.</p>
    <p>Orders, reviews and custom-piece requests sent from the live website are waiting in the <a href="inbox.html" style="display:inline;padding:0;border:0;border-radius:0;background:none;color:#8e6537;font-size:inherit;letter-spacing:0;text-transform:none;text-decoration:underline">Owner Inbox</a>.</p>
    <p>On the studio computer, open <code>start.bat</code>, then visit <code>http://sangenoor4173/admin</code>.</p>
    <div class="actions">
      <a class="primary" href="./">Back to the Boutique</a>
      <a class="secondary" href="inbox.html">Open Owner Inbox</a>
    </div>
  </main>
</body>
</html>
`;
}

function collectStrings(value, prefix, found) {
  if (typeof value === 'string') {
    if (value.startsWith(prefix)) found.add(value);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => collectStrings(item, prefix, found));
    return;
  }
  if (value && typeof value === 'object') {
    Object.values(value).forEach((item) => collectStrings(item, prefix, found));
  }
}

function buildRootSnapshot() {
  const { publicCatalog } = require('../server');
  const catalogPath = path.join(ROOT, 'data', 'catalog.json');
  if (!fs.existsSync(catalogPath)) {
    fail('data/catalog.json was not found. Start the local site once, add your pieces, then run this command again.');
  }

  let catalog;
  try {
    catalog = JSON.parse(readUtf8(catalogPath));
  } catch (error) {
    fail(`data/catalog.json could not be read (${error.message}).`);
  }

  const snapshot = publicCatalog(catalog);
  // Safety check: the public snapshot must never carry private studio data.
  for (const key of ['inquiries', 'customRequests', 'security', 'auth']) {
    if (Object.prototype.hasOwnProperty.call(snapshot, key)) fail(`public snapshot unexpectedly contains ${key}`);
  }

  writeUtf8(path.join(ROOT, 'catalog.json'), `${JSON.stringify(snapshot, null, 2)}\n`);
  writeUtf8(
    path.join(ROOT, 'catalog.js'),
    `/* Generated by tools/build-pages.js - public snapshot for GitHub Pages. */\nwindow.ZN_STATIC_CATALOG = ${JSON.stringify(snapshot)};\n`
  );

  const uploadUrls = new Set();
  collectStrings(snapshot, '/uploads/', uploadUrls);
  const uploadDir = path.join(ROOT, 'uploads');
  fs.mkdirSync(uploadDir, { recursive: true });
  const keep = new Set();
  for (const url of uploadUrls) {
    const name = path.basename(url);
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) fail(`unexpected upload path in public catalog: ${url}`);
    if (/^cr-/i.test(name)) fail(`a private custom-request photo (${name}) must not be published`);
    const source = path.join(PUBLIC_DIR, 'uploads', name);
    if (!fs.existsSync(source)) fail(`public image ${url} is listed in the catalog but missing from public/uploads`);
    fs.copyFileSync(source, path.join(uploadDir, name));
    keep.add(name);
  }
  for (const name of fs.readdirSync(uploadDir)) {
    if (!keep.has(name)) fs.rmSync(path.join(uploadDir, name), { recursive: true, force: true });
  }

  writeUtf8(path.join(ROOT, 'index.html'), staticIndexHtml());
  writeUtf8(path.join(ROOT, '404.html'), staticNotFoundHtml());
  writeUtf8(path.join(ROOT, 'admin.html'), staticAdminHtml());
  writeUtf8(path.join(ROOT, 'inbox.html'), staticInboxHtml());
  writeUtf8(path.join(ROOT, '.nojekyll'), '');

  const stats = {
    products: snapshot.products.length,
    categories: snapshot.categories.length,
    reviews: (snapshot.reviews || []).length,
    publicUploads: keep.size,
  };
  console.log(`Pages snapshot ready at ${ROOT}`);
  console.log(`  Pieces: ${stats.products} | Categories: ${stats.categories} | Reviews: ${stats.reviews} | Public uploads copied: ${stats.publicUploads}`);
  console.log('  Files: index.html, 404.html, admin.html, inbox.html, catalog.js, catalog.json, uploads/, .nojekyll');
}

function buildArtifact(outDir) {
  const target = path.resolve(ROOT, outDir);
  if (target === ROOT || target === path.dirname(ROOT)) fail('--out must point to a separate folder such as dist');
  for (const file of PAGE_FILES) {
    if (!fs.existsSync(path.join(ROOT, file))) {
      fail(`${file} is missing. Run "node tools/build-pages.js" first to create the root Pages files.`);
    }
  }

  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target, { recursive: true });

  for (const file of PAGE_FILES) {
    fs.copyFileSync(path.join(ROOT, file), path.join(target, file));
  }

  const uploadDir = path.join(ROOT, 'uploads');
  if (fs.existsSync(uploadDir)) copyDir(uploadDir, path.join(target, 'uploads'));

  // Only public storefront assets are published. Studio pages, admin scripts,
  // raw public/uploads (which may contain private cr-* reference photos),
  // data/, local server code and backups are deliberately left out.
  copyDir(path.join(PUBLIC_DIR, 'css'), path.join(target, 'public', 'css'), new Set(['admin.css']));
  copyDir(path.join(PUBLIC_DIR, 'js'), path.join(target, 'public', 'js'), new Set(['admin.js']));
  copyDir(path.join(PUBLIC_DIR, 'fonts'), path.join(target, 'public', 'fonts'));
  copyDir(path.join(PUBLIC_DIR, 'images'), path.join(target, 'public', 'images'));
  for (const file of ['favicon.png', 'apple-touch-icon.png']) {
    fs.copyFileSync(path.join(PUBLIC_DIR, file), path.join(target, 'public', file));
  }

  // Vercel serverless inbox API: the functions in api/ and their shared helper
  // in lib/live/ are copied so a dist deployment has the same /api routes as
  // the GitHub-connected project. They hold no secrets (env vars only).
  copyDir(path.join(ROOT, 'api'), path.join(target, 'api'));
  copyDir(path.join(ROOT, 'lib', 'live'), path.join(target, 'lib', 'live'));

  console.log(`GitHub Pages artifact ready at ${target}`);
}

const outIndex = process.argv.indexOf('--out');
if (outIndex !== -1) {
  const outDir = process.argv[outIndex + 1];
  if (!outDir) fail('please provide a folder after --out, for example: node tools/build-pages.js --out dist');
  buildArtifact(outDir);
} else {
  buildRootSnapshot();
}
