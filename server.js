'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const store = require('./lib/store');
const auth = require('./lib/auth');

const PORT = Number(process.env.PORT) || 4173;
const HOST = process.env.HOST || '127.0.0.1';
// When port 80 is free, the same site also answers on the clean address
// http://sangenoor4173 without needing XAMPP Apache. If Apache (or anything
// else) already owns port 80, this optional listener silently steps aside.
const CLEAN_PORT = process.env.CLEAN_PORT === 'off' ? 0 : Number(process.env.CLEAN_PORT) || 80;
const PUBLIC_DIR = store.PUBLIC_DIR;
const UPLOADS_DIR = store.UPLOADS_DIR;

const MAX_JSON_BYTES = 1024 * 1024;
const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_PUBLIC_IMAGE_BYTES = 6 * 1024 * 1024;
const MAX_PUBLIC_UPLOAD_BYTES = 9 * 1024 * 1024;
const MAX_CUSTOM_REQUEST_BYTES = 40 * 1024 * 1024;
const MAX_CUSTOM_IMAGES = 6;
const MAX_REVIEWS = 500;
const MAX_CUSTOM_REQUESTS = 500;
const ALLOWED_BADGES = ['', 'New', 'Bestseller', 'Bridal', 'Limited'];
const ALLOWED_STATUSES = ['in-stock', 'made-to-order', 'sold-out'];

/* Only these file types are ever served from public/. Anything else is a 404. */
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const HTML_CSP =
  "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'";

class HttpError extends Error {
  constructor(status, message, headers = {}) {
    super(message);
    this.status = status;
    this.headers = headers;
  }
}

/* ------------------------------------------------------------------ */
/* Validation helpers                                                  */
/* ------------------------------------------------------------------ */

function line(value, max) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function multiline(value, max) {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]+/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function slugish(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isSafeImagePath(url) {
  if (typeof url !== 'string') return false;
  if (!/^\/(uploads|images)\/[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(url)) return false;
  if (url.includes('..') || url.includes('//')) return false;
  const resolved = path.resolve(PUBLIC_DIR, '.' + url);
  if (!resolved.startsWith(PUBLIC_DIR + path.sep)) return false;
  try {
    return fs.statSync(resolved).isFile();
  } catch {
    return false;
  }
}

/**
 * Validate an image data URL (JPG/PNG/WebP/AVIF), enforce a byte limit and
 * save it into public/uploads. Returns the public URL path.
 * options.validateContent = false skips the magic-byte check (Security toggle).
 */
function saveImageDataUrl(dataUrl, prefix, maxBytes = MAX_IMAGE_BYTES, options = {}) {
  const validateContent = options.validateContent !== false;
  if (typeof dataUrl !== 'string') throw new HttpError(400, 'Image data is missing.');
  const match = /^data:image\/(jpeg|png|webp|avif);base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(dataUrl);
  if (!match) throw new HttpError(400, 'Only JPG, PNG, WebP or AVIF images can be uploaded.');
  const mime = match[1].toLowerCase();
  const buffer = Buffer.from(match[2].replace(/[\r\n]/g, ''), 'base64');
  if (buffer.length < 100) throw new HttpError(400, 'The image file is too small or corrupted.');
  if (buffer.length > maxBytes) throw new HttpError(413, `The image must not be larger than ${Math.round(maxBytes / (1024 * 1024))} MB.`);

  if (validateContent) {
    let valid = false;
    if (mime === 'jpeg') valid = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    else if (mime === 'png') valid = buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    else if (mime === 'webp') valid = buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    else if (mime === 'avif') valid = buffer.length > 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp' && /avif|avis|mif1/.test(buffer.subarray(8, 32).toString('ascii'));
    if (!valid) throw new HttpError(400, 'The uploaded file does not appear to be a valid image.');
  }

  const ext = mime === 'jpeg' ? 'jpg' : mime;
  const filename = `${prefix}-${Date.now().toString(36)}-${crypto.randomBytes(5).toString('hex')}.${ext}`;
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
  return `/uploads/${filename}`;
}

/* ------------------------------------------------------------------ */
/* Security switches (Owner Studio -> Settings -> Security)            */
/* ------------------------------------------------------------------ */

function getSecuritySnapshot() {
  try {
    return store.normalizeSecurity(store.readCatalog().settings.security);
  } catch {
    return { ...store.DEFAULT_SECURITY };
  }
}

function securityOf(req) {
  return (req && req.security) || { ...store.DEFAULT_SECURITY };
}

/** When the switch is missing the protection is ON (fail closed). */
function protectionOn(req, key) {
  return securityOf(req)[key] !== false;
}

const ATTACK_PATTERNS = [
  /(^|[\\/\s])\.\.([\\/]|$)/,
  /%2e{2}/i,
  /%00|\u0000/,
  /<\s*\/?\s*script/i,
  /javascript\s*:/i,
  /\bon(?:error|load|click|mouseover|focus|submit)\s*=/i,
  /\bunion(?:\s|\+|%20)+select\b/i,
  /\b(?:drop|truncate)\s+table\b/i,
  /\bor\s+1\s*=\s*1\b/i,
  /\b(?:sleep|benchmark)\s*\(/i,
  /\/etc\/passwd/i,
  /\bxp_cmdshell\b/i,
  /data:text\/html/i,
];

function isSuspiciousRequest(req, rawUrl) {
  let decoded = rawUrl || '';
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    /* keep the raw value when it is not valid percent-encoding */
  }
  const headerText = [
    String(req.headers['user-agent'] || ''),
    String(req.headers.referer || ''),
    String(req.headers['x-forwarded-for'] || ''),
  ].join(' ');
  const haystack = `${rawUrl || ''}\n${decoded}\n${headerText}`;
  return ATTACK_PATTERNS.some((pattern) => pattern.test(haystack));
}

function honeypotTripped(req, body) {
  if (!protectionOn(req, 'honeypot')) return false;
  return line(body && body.website, 200).length > 0;
}

/* ------------------------------------------------------------------ */
/* HTTP helpers                                                        */
/* ------------------------------------------------------------------ */

function isHttps(req) {
  return Boolean(req && req.socket && req.socket.encrypted) || (req && req.headers && req.headers['x-forwarded-proto'] === 'https');
}

function commonHeaders(req, res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Origin-Agent-Cluster', '?1');
  if (isHttps(req)) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
}

function headersEnabled(res) {
  return !res.security || res.security.securityHeaders !== false;
}

/*
 * DNS-rebinding guard: a browser tricked into treating a hacker's domain as
 * this server sends that foreign domain in the Host header. Only the local
 * site names, loopback names, the configured HOST and anything listed in
 * ALLOWED_HOSTS are accepted.
 */
const LOCAL_SITE_HOSTNAMES = new Set(['sangenoor4173', 'sangenoor4173.localhost']);
const EXTRA_ALLOWED_HOSTS = new Set();
(function configureAllowedHosts() {
  const add = (value) => {
    const host = String(value || '').trim().toLowerCase().replace(/\.$/, '');
    if (!host) return;
    const name = host.startsWith('[') ? host.slice(0, host.indexOf(']') + 1) : host.split(':')[0];
    if (!name || name === '0.0.0.0' || name === '::' || name === '[::]') return;
    EXTRA_ALLOWED_HOSTS.add(name);
    EXTRA_ALLOWED_HOSTS.add(host);
  };
  add(process.env.HOST);
  for (const item of String(process.env.ALLOWED_HOSTS || '').split(',')) add(item);
})();

function isAllowedHost(req) {
  const raw = String((req.headers && req.headers.host) || '').trim().toLowerCase().replace(/\.$/, '');
  if (!raw) return false;
  const name = raw.startsWith('[') ? raw.slice(0, raw.indexOf(']') + 1) : raw.split(':')[0];
  if (!name) return false;
  if (
    name === 'localhost' ||
    LOCAL_SITE_HOSTNAMES.has(name) ||
    name === '[::1]' ||
    name === '::1' ||
    /^127(?:\.\d{1,3}){3}$/.test(name)
  ) {
    return true;
  }
  return EXTRA_ALLOWED_HOSTS.has(name) || EXTRA_ALLOWED_HOSTS.has(raw);
}

function sendJson(res, status, data, extraHeaders = {}) {
  if (res.writableEnded) return;
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
    ...(headersEnabled(res) ? { 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", 'X-Robots-Tag': 'noindex, nofollow' } : {}),
    ...extraHeaders,
  });
  res.end(body);
}

function sendHtml(res, status, html) {
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': Buffer.byteLength(html),
    'Cache-Control': 'no-cache',
    ...(headersEnabled(res) ? { 'Content-Security-Policy': HTML_CSP } : {}),
  });
  res.end(html);
}

function readJsonBody(req, limit) {
  return new Promise((resolve, reject) => {
    const contentType = String(req.headers['content-type'] || '').toLowerCase();
    if (!contentType.startsWith('application/json')) {
      reject(new HttpError(415, 'Content-Type must be application/json.'));
      req.resume();
      return;
    }
    const declared = Number(req.headers['content-length'] || 0);
    if (declared > limit) {
      reject(new HttpError(413, 'The data is too large.'));
      req.resume();
      return;
    }
    const chunks = [];
    let size = 0;
    let settled = false;
    req.on('data', (chunk) => {
      if (settled) return;
      size += chunk.length;
      if (size > limit) {
        settled = true;
        reject(new HttpError(413, 'The data is too large.'));
        req.resume();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
          reject(new HttpError(400, 'Invalid JSON data.'));
          return;
        }
        resolve(parsed);
      } catch {
        reject(new HttpError(400, 'Invalid JSON data.'));
      }
    });
    req.on('error', () => {
      if (!settled) {
        settled = true;
        reject(new HttpError(400, 'The request could not be completed.'));
      }
    });
    req.on('close', () => {
      if (!settled) {
        settled = true;
        reject(new HttpError(400, 'The request could not be completed.'));
      }
    });
  });
}

function checkOrigin(req) {
  if (!protectionOn(req, 'strictOrigin')) return;
  const origin = req.headers.origin;
  const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (fetchSite === 'cross-site') throw new HttpError(403, 'Cross-site requests are not allowed.');
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const host = String(req.headers.host || '').toLowerCase();
      if (!originHost || originHost !== host) throw new HttpError(403, 'Origin verification failed.');
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(403, 'Origin verification failed.');
    }
  }
}

function requireAdmin(req) {
  if (!auth.isAuthenticated(req)) throw new HttpError(401, 'Your session has expired. Please sign in again.');
}

function clientIp(req) {
  return (req.socket && req.socket.remoteAddress) || 'unknown';
}

/* Owner Studio is for this computer only unless the owner opts in explicitly. */
function isLoopbackIp(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return false;
  if (raw === '::1' || raw === '0:0:0:0:0:0:0:1') return true;
  const v4 = raw.startsWith('::ffff:') ? raw.slice(7) : raw;
  return /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v4);
}

function ownerAccessAllowed(req) {
  if (process.env.ALLOW_REMOTE_ADMIN === '1') return true;
  return isLoopbackIp(clientIp(req));
}

function isOwnerOnlyPath(pathname) {
  return (
    pathname === '/admin' ||
    pathname === '/admin.html' ||
    pathname === '/js/admin.js' ||
    pathname === '/css/admin.css' ||
    pathname === '/api/auth/login' ||
    pathname === '/api/auth/logout' ||
    pathname === '/api/auth/status' ||
    pathname.startsWith('/api/admin/')
  );
}

/* A short pause on every wrong password slows guessing down. */
const LOGIN_FAILURE_DELAY_MS = 350;
function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* Simple in-memory limiter for public submissions, bucketed by form type. */
const publicHits = new Map();
const PUBLIC_WINDOW_MS = 10 * 60 * 1000;
function limitPublic(req, bucket, ip, max = 12) {
  if (!protectionOn(req, 'publicRateLimit')) return;
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  let times = (publicHits.get(key) || []).filter((t) => now - t < PUBLIC_WINDOW_MS);
  if (times.length >= max) {
    publicHits.set(key, times);
    const retryAfter = Math.max(1, Math.ceil((times[0] + PUBLIC_WINDOW_MS - now) / 1000));
    throw new HttpError(429, 'Too many requests. Please try again in a little while.', { 'Retry-After': String(retryAfter) });
  }
  times.push(now);
  publicHits.set(key, times);
  if (publicHits.size > 2000) {
    // Drop only stale entries, so flooding the server cannot reset other limits.
    for (const [entryKey, entryTimes] of publicHits) {
      if (!entryTimes.some((t) => now - t < PUBLIC_WINDOW_MS)) publicHits.delete(entryKey);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Serializers                                                         */
/* ------------------------------------------------------------------ */

function sortCategories(categories) {
  return [...categories].sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.name.localeCompare(b.name));
}

function categoryCounts(products) {
  const map = new Map();
  for (const product of products) {
    if (!product.published) continue;
    map.set(product.category, (map.get(product.category) || 0) + 1);
  }
  return map;
}

function publicReviews(catalog) {
  return [...(catalog.reviews || [])]
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .map((review) => ({
      id: review.id,
      name: review.name,
      city: review.city || '',
      rating: review.rating,
      text: review.text,
      image: review.image || '',
      createdAt: review.createdAt,
    }));
}

function sortNewest(list) {
  return [...list].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

function publicCatalog(catalog) {
  const products = catalog.products
    .filter((product) => product.published)
    .sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || String(b.createdAt).localeCompare(String(a.createdAt)))
    .map((product) => ({
      id: product.id,
      name: product.name,
      category: product.category,
      price: product.price,
      compareAtPrice: product.compareAtPrice ?? null,
      badge: product.badge || '',
      status: product.status,
      featured: Boolean(product.featured),
      sku: product.sku || '',
      images: product.images || [],
      description: product.description || '',
      details: product.details || '',
    }));

  const counts = categoryCounts(catalog.products);
  const categories = sortCategories(catalog.categories)
    .map((category) => ({
      id: category.id,
      name: category.name,
      description: category.description || '',
      count: counts.get(category.name) || 0,
    }))
    .filter((category) => category.count > 0);

  // Security switches are for the Owner Studio only — never expose them publicly.
  const { security, ...publicSettings } = catalog.settings;

  return {
    products,
    categories,
    reviews: publicReviews(catalog),
    settings: publicSettings,
    updatedAt: catalog.meta?.updatedAt || null,
  };
}

function adminOverview(catalog) {
  const counts = categoryCounts(catalog.products);
  const categories = sortCategories(catalog.categories).map((category) => ({
    ...category,
    count: catalog.products.filter((product) => product.category === category.name).length,
    publishedCount: counts.get(category.name) || 0,
  }));
  const products = [...catalog.products].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const inquiries = sortNewest(catalog.inquiries);
  const reviews = sortNewest(catalog.reviews || []);
  const customRequests = sortNewest(catalog.customRequests || []);
  return {
    products,
    categories,
    settings: catalog.settings,
    inquiries,
    reviews,
    requests: customRequests,
    stats: {
      total: catalog.products.length,
      published: catalog.products.filter((product) => product.published).length,
      drafts: catalog.products.filter((product) => !product.published).length,
      featured: catalog.products.filter((product) => product.featured).length,
      demo: catalog.products.filter((product) => product.isDemo).length,
      categories: catalog.categories.length,
      newInquiries: inquiries.filter((inquiry) => inquiry.status === 'new').length,
      totalInquiries: inquiries.length,
      totalReviews: reviews.length,
      newRequests: customRequests.filter((request) => request.status === 'new').length,
      totalRequests: customRequests.length,
    },
    isDefaultPassword: auth.isDefaultPassword(),
  };
}

/* ------------------------------------------------------------------ */
/* Product + category + settings mutations                             */
/* ------------------------------------------------------------------ */

function normalizeImages(body, name, catalog) {
  const rawImages = Array.isArray(body.images) ? body.images : [];
  if (rawImages.length === 0) throw new HttpError(400, 'Please add at least one photo.');
  if (rawImages.length > 8) throw new HttpError(400, 'A piece can have up to 8 photos.');

  const seen = new Set();
  const images = [];
  for (let i = 0; i < rawImages.length; i += 1) {
    const item = rawImages[i];
    const url = typeof item === 'string' ? item : item && item.url;
    const altRaw = typeof item === 'object' && item ? item.alt : '';
    if (!isSafeImagePath(url)) throw new HttpError(400, `The image path for photo #${i + 1} is not valid.`);
    if (seen.has(url)) continue;
    seen.add(url);
    images.push({
      url,
      alt: line(altRaw, 180) || `${name} — jewellery photograph ${images.length + 1}`,
    });
  }
  if (images.length === 0) throw new HttpError(400, 'Please add at least one photo.');
  void catalog;
  return images;
}

function normalizeProduct(body, catalog, existing = null) {
  const name = line(body.name, 90);
  if (name.length < 2) throw new HttpError(400, 'Please enter a piece name of at least 2 characters.');

  const category = line(body.category, 60);
  if (!category) throw new HttpError(400, 'Please select a category.');
  if (!catalog.categories.some((cat) => cat.name === category)) {
    throw new HttpError(400, 'The selected category does not exist. Please add the category again.');
  }

  const price = Number(body.price);
  if (!Number.isFinite(price) || !Number.isInteger(price) || price <= 0 || price > 999999999) {
    throw new HttpError(400, 'Enter the price in whole numbers (for example, 18500).');
  }

  let compareAtPrice = null;
  if (body.compareAtPrice !== null && body.compareAtPrice !== undefined && body.compareAtPrice !== '') {
    const compare = Number(body.compareAtPrice);
    if (!Number.isFinite(compare) || !Number.isInteger(compare) || compare <= 0) {
      throw new HttpError(400, 'The compare-at price is not valid.');
    }
    if (compare <= price) throw new HttpError(400, 'The compare-at price must be higher than the regular price.');
    compareAtPrice = compare;
  }

  const description = multiline(body.description, 1600);
  if (description.length < 10) throw new HttpError(400, 'Please enter a description of at least 10 characters.');

  const details = multiline(body.details, 1000);

  const badge = line(body.badge, 20);
  if (!ALLOWED_BADGES.includes(badge)) throw new HttpError(400, 'The badge is not valid.');

  const status = ALLOWED_STATUSES.includes(body.status) ? body.status : 'in-stock';

  let sku = line(body.sku, 30).toUpperCase();
  if (!sku) {
    let attempts = 0;
    do {
      sku = `ZN-${crypto.randomInt(10000, 99999)}`;
      attempts += 1;
    } while (attempts < 30 && catalog.products.some((product) => product.sku === sku && (!existing || product.id !== existing.id)));
  }
  if (!/^[A-Z0-9][A-Z0-9._-]{1,29}$/.test(sku)) {
    throw new HttpError(400, 'Use only English letters, numbers, dashes or dots in the SKU.');
  }
  if (catalog.products.some((product) => product.sku === sku && (!existing || product.id !== existing.id))) {
    throw new HttpError(400, `SKU "${sku}" is already used by another piece.`);
  }

  const images = normalizeImages(body, name, catalog);
  const now = new Date().toISOString();

  return {
    id: existing ? existing.id : `p-${crypto.randomBytes(5).toString('hex')}`,
    name,
    category,
    price,
    compareAtPrice,
    badge,
    status,
    featured: Boolean(body.featured),
    published: body.published === undefined ? true : Boolean(body.published),
    sku,
    images,
    description,
    details,
    isDemo: false,
    createdAt: existing ? existing.createdAt : now,
    updatedAt: now,
  };
}

/** Accept only secure links to the expected social platform (empty clears the link). */
function socialUrl(value, hosts, label) {
  const raw = line(value, 300);
  if (!raw) return '';
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new HttpError(400, `${label} must be a full link starting with https://.`);
  }
  const hostname = parsed.hostname.toLowerCase();
  const allowed = hosts.some((host) => hostname === host || hostname.endsWith(`.${host}`));
  if (parsed.protocol !== 'https:' || !allowed) {
    throw new HttpError(400, `${label} must be a secure https:// link to ${hosts[0]}.`);
  }
  return parsed.href;
}

function normalizeSettings(body, current, catalog) {
  const next = {
    ...current,
    security: store.normalizeSecurity(null, current.security),
  };
  const text = (key, max) => {
    if (body[key] !== undefined) next[key] = line(body[key], max);
  };

  text('brandName', 40);
  text('tagline', 40);
  text('announcement', 160);
  text('heroEyebrow', 60);
  text('heroTitle', 50);
  text('heroTitleItalic', 60);
  text('address', 120);
  text('hours', 80);
  text('phone', 30);
  text('email', 120);
  text('instagram', 40);

  if (body.whatsappGroup !== undefined) {
    next.whatsappGroup = socialUrl(body.whatsappGroup, ['chat.whatsapp.com'], 'The WhatsApp group link');
  }
  if (body.facebook !== undefined) {
    next.facebook = socialUrl(body.facebook, ['facebook.com'], 'The Facebook page link');
  }
  if (body.tiktok !== undefined) {
    next.tiktok = socialUrl(body.tiktok, ['tiktok.com'], 'The TikTok profile link');
  }

  if (body.heroText !== undefined) next.heroText = line(body.heroText, 320);

  if (next.brandName.length < 2) throw new HttpError(400, 'The brand name must be at least 2 characters.');
  if (next.heroTitle.length < 2) throw new HttpError(400, 'Please enter a hero heading.');
  if (next.heroText.length < 20) throw new HttpError(400, 'Please enter a hero paragraph of at least 20 characters.');
  if (next.email && !isEmail(next.email)) throw new HttpError(400, 'The email address is not valid.');

  if (body.heroImage !== undefined) next.heroImage = line(body.heroImage, 200);
  if (body.bridalImage !== undefined) next.bridalImage = line(body.bridalImage, 200);
  if (body.storyImage !== undefined) next.storyImage = line(body.storyImage, 200);
  for (const key of ['heroImage', 'bridalImage', 'storyImage']) {
    if (!isSafeImagePath(next[key])) throw new HttpError(400, `Please choose a valid image for ${key}.`);
  }

  if (next.instagram) {
    next.instagram = next.instagram.replace(/^@+/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/+$/, '');
    if (!/^[A-Za-z0-9._]{1,40}$/.test(next.instagram)) throw new HttpError(400, 'The Instagram username is not valid.');
  }

  if (next.whatsapp === undefined || next.whatsapp === '') {
    next.whatsapp = '';
  }
  if (body.whatsapp !== undefined) {
    const raw = line(body.whatsapp, 24);
    if (raw && !/^\+?[0-9\s-]{7,22}$/.test(raw)) throw new HttpError(400, 'Enter the WhatsApp number using only digits, spaces, + or -.');
    next.whatsapp = raw ? raw.replace(/[^0-9]/g, '') : '';
  }
  if (next.phone && !/^[+0-9()\s-]{7,30}$/.test(next.phone)) {
    throw new HttpError(400, 'Enter the phone number using only digits, spaces, +, - or brackets.');
  }

  if (body.security !== undefined) {
    if (!body.security || typeof body.security !== 'object' || Array.isArray(body.security)) {
      throw new HttpError(400, 'The security settings are not valid.');
    }
    const nextSecurity = { ...next.security };
    for (const key of Object.keys(store.DEFAULT_SECURITY)) {
      const value = body.security[key];
      if (value === undefined) continue;
      if (typeof value !== 'boolean') throw new HttpError(400, 'Each security switch must be on or off.');
      nextSecurity[key] = value;
    }
    next.security = nextSecurity;
  }

  void catalog;
  return next;
}

/* ------------------------------------------------------------------ */
/* API handlers                                                        */
/* ------------------------------------------------------------------ */

async function handleApi(req, res, pathname, ip) {
  const method = req.method || 'GET';

  if (pathname === '/api/catalog' && method === 'GET') {
    const catalog = store.readCatalog();
    sendJson(res, 200, publicCatalog(catalog));
    return;
  }

  if (pathname === '/api/auth/status' && method === 'GET') {
    sendJson(res, 200, { authenticated: auth.isAuthenticated(req), defaultPassword: auth.isDefaultPassword() });
    return;
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    checkOrigin(req);
    if (protectionOn(req, 'loginThrottle')) {
      const throttle = auth.loginThrottle(ip);
      if (throttle.blocked) {
        sendJson(res, 429, { error: `Too many incorrect attempts. Please try again in ${Math.ceil(throttle.retryAfter / 60)} minute(s).` }, { 'Retry-After': String(throttle.retryAfter) });
        return;
      }
    }
    const body = await readJsonBody(req, 16 * 1024);
    if (!auth.verifyPassword(body.password)) {
      let left = 0;
      let lockMinutes = 0;
      if (protectionOn(req, 'loginThrottle')) {
        auth.recordFailedLogin(ip);
        const after = auth.loginThrottle(ip);
        left = after.blocked ? 0 : after.remaining;
        if (after.blocked) {
          lockMinutes = Math.max(1, Math.ceil(after.retryAfter / 60));
          console.warn(`[security] Owner login paused for ${lockMinutes} minute(s) after repeated wrong passwords.`);
        }
      }
      await wait(LOGIN_FAILURE_DELAY_MS);
      const message =
        left > 0
          ? `The password is incorrect. ${left} attempt${left === 1 ? '' : 's'} left before a short lock.`
          : lockMinutes > 0
            ? `The password is incorrect. Sign-in is paused for ${lockMinutes} minute(s).`
            : 'The password is incorrect.';
      throw new HttpError(401, message);
    }
    auth.clearFailedLogins(ip);
    const token = auth.createSessionToken();
    sendJson(res, 200, { ok: true }, { 'Set-Cookie': auth.sessionCookie(req, token) });
    return;
  }

  if (pathname === '/api/auth/logout' && method === 'POST') {
    checkOrigin(req);
    // Remove the session on the server too, so a copied cookie dies immediately.
    auth.revokeSessionFromRequest(req);
    sendJson(res, 200, { ok: true }, { 'Set-Cookie': auth.clearSessionCookie(req) });
    return;
  }

  if (pathname === '/api/contact' && method === 'POST') {
    checkOrigin(req);
    limitPublic(req, 'contact', ip, 12);
    const body = await readJsonBody(req, 24 * 1024);
    const catalog = store.readCatalog();
    if (honeypotTripped(req, body)) {
      sendJson(res, 201, { ok: true, message: 'Thank you — your enquiry has been received.' });
      return;
    }

    const name = line(body.name, 80);
    const phone = line(body.phone, 30);
    const email = line(body.email, 120).toLowerCase();
    const message = multiline(body.message, 1500);
    const interest = line(body.interest, 80) || 'General enquiry';
    const errors = [];

    if (name.length < 2) errors.push('Please enter your full name.');
    if (!phone && !email) errors.push('Please add a phone number or email so we can reply.');
    if (phone && !/^[+0-9()\s-]{7,30}$/.test(phone)) errors.push('Please enter a valid phone number.');
    if (email && !isEmail(email)) errors.push('Please enter a valid email address.');
    if (message.length < 5) errors.push('Please tell us a little more about your enquiry.');
    if (errors.length) throw new HttpError(400, errors.join(' '));

    let productId = line(body.productId, 60);
    let productName = '';
    if (productId) {
      const product = catalog.products.find((item) => item.id === productId);
      if (product) productName = product.name;
      else productId = '';
    }

    const inquiry = {
      id: `inq-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`,
      name,
      phone,
      email,
      interest,
      message,
      productId,
      productName,
      status: 'new',
      createdAt: new Date().toISOString(),
    };
    catalog.inquiries.unshift(inquiry);
    if (catalog.inquiries.length > 2000) catalog.inquiries.length = 2000;
    store.writeCatalog(catalog);
    sendJson(res, 201, { ok: true, message: 'Thank you — your enquiry has been received.' });
    return;
  }

  if (pathname === '/api/reviews' && method === 'POST') {
    checkOrigin(req);
    limitPublic(req, 'reviews', ip, 8);
    const body = await readJsonBody(req, MAX_PUBLIC_UPLOAD_BYTES);
    const catalog = store.readCatalog();
    if (honeypotTripped(req, body)) {
      sendJson(res, 201, { ok: true, message: 'Thank you — your review has been posted.' });
      return;
    }

    const name = line(body.name, 60);
    const city = line(body.city, 60);
    const text = multiline(body.text, 1000);
    const rating = Number(body.rating);
    const errors = [];

    if (name.length < 2) errors.push('Please enter your name (at least 2 characters).');
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.push('Please choose a rating from 1 to 5 stars.');
    if (text.length < 10) errors.push('Please write a review of at least 10 characters.');
    if (errors.length) throw new HttpError(400, errors.join(' '));

    let image = '';
    if (body.image !== undefined && body.image !== null && body.image !== '') {
      image = saveImageDataUrl(body.image, 'rv', MAX_PUBLIC_IMAGE_BYTES, { validateContent: protectionOn(req, 'uploadValidation') });
    }

    const review = {
      id: `rev-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`,
      name,
      city,
      rating,
      text,
      image,
      isDemo: false,
      createdAt: new Date().toISOString(),
    };
    catalog.reviews.unshift(review);
    const trimmed = catalog.reviews.length > MAX_REVIEWS;
    if (trimmed) catalog.reviews.length = MAX_REVIEWS;
    store.writeCatalog(catalog);
    if (trimmed) store.cleanupUnusedUploads(catalog);
    sendJson(res, 201, { ok: true, message: 'Thank you — your review has been posted.', review: publicReviews(catalog).find((item) => item.id === review.id) });
    return;
  }

  if (pathname === '/api/custom-requests' && method === 'POST') {
    checkOrigin(req);
    limitPublic(req, 'requests', ip, 8);
    const body = await readJsonBody(req, MAX_CUSTOM_REQUEST_BYTES);
    const catalog = store.readCatalog();
    if (honeypotTripped(req, body)) {
      sendJson(res, 201, {
        ok: true,
        message: 'Thank you — your custom piece request has been received. Our studio will get back to you shortly.',
        request: null,
      });
      return;
    }

    const name = line(body.name, 80);
    const phone = line(body.phone, 30);
    const email = line(body.email, 120).toLowerCase();
    const rawType = line(body.pieceType, 60);
    const rawStyle = line(body.style, 60);
    const rawOccasion = line(body.occasion, 100);
    const isOther = (value, choices) => choices.some((choice) => choice.toLowerCase() === value.toLowerCase());
    const typeIsOther = isOther(rawType, ['Something else', 'Other']);
    const styleIsOther = isOther(rawStyle, ['Other']);
    const occasionIsOther = isOther(rawOccasion, ['Other']);
    const pieceType = typeIsOther ? line(body.pieceTypeOther, 60) : rawType;
    const style = styleIsOther ? line(body.styleOther, 60) : rawStyle;
    const occasion = occasionIsOther ? line(body.occasionOther, 100) : rawOccasion;
    const neededBy = line(body.neededBy, 100);
    const size = line(body.size, 120);
    const engraving = line(body.engraving, 120);
    const details = multiline(body.details, 1500);
    // Accept one or more photos as `images`; keep the old single `image` field working too.
    let rawImages = [];
    if (Array.isArray(body.images)) {
      rawImages = body.images.filter((item) => typeof item === 'string' && item.trim() !== '');
    } else if (typeof body.image === 'string' && body.image.trim() !== '') {
      rawImages = [body.image];
    }
    const errors = [];

    if (name.length < 2) errors.push('Please enter your full name.');
    if (!phone && !email) errors.push('Please add a phone number or email so we can reply.');
    if (phone && !/^[+0-9()\s-]{7,30}$/.test(phone)) errors.push('Please enter a valid phone number.');
    if (email && !isEmail(email)) errors.push('Please enter a valid email address.');
    if (!rawType) errors.push('Please choose the type of jewellery you want made.');
    else if (typeIsOther && pieceType.length < 2) errors.push('Please type the jewellery type you want (at least 2 characters).');
    else if (pieceType.length < 2) errors.push('Please choose the type of jewellery you want made.');
    if (styleIsOther && style.length < 2) errors.push('Please type the design style you want (at least 2 characters).');
    if (occasionIsOther && occasion.length < 2) errors.push('Please type the occasion you have in mind (at least 2 characters).');
    if (details.length < 10) errors.push('Please describe the piece you have in mind (at least 10 characters).');
    if (!rawImages.length) errors.push('Please upload a photo of the jewellery you have in mind.');
    else if (rawImages.length > MAX_CUSTOM_IMAGES) errors.push(`Please upload up to ${MAX_CUSTOM_IMAGES} photos.`);
    if (errors.length) throw new HttpError(400, errors.join(' '));

    // Save every photo; if one fails, remove the ones already written so nothing is left orphaned.
    const images = [];
    try {
      for (const rawImage of rawImages) {
        images.push(saveImageDataUrl(rawImage, 'cr', MAX_PUBLIC_IMAGE_BYTES, { validateContent: protectionOn(req, 'uploadValidation') }));
      }
    } catch (error) {
      for (const url of images) {
        try {
          fs.unlinkSync(path.join(UPLOADS_DIR, path.basename(url)));
        } catch {
          /* ignore cleanup failure */
        }
      }
      throw error;
    }

    const request = {
      id: `req-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`,
      name,
      phone,
      email,
      pieceType,
      style,
      occasion,
      neededBy,
      size,
      engraving,
      details,
      images,
      image: images[0],
      status: 'new',
      createdAt: new Date().toISOString(),
    };
    catalog.customRequests.unshift(request);
    const trimmed = catalog.customRequests.length > MAX_CUSTOM_REQUESTS;
    if (trimmed) catalog.customRequests.length = MAX_CUSTOM_REQUESTS;
    store.writeCatalog(catalog);
    if (trimmed) store.cleanupUnusedUploads(catalog);
    sendJson(res, 201, {
      ok: true,
      message: 'Thank you — your custom piece request has been received. Our studio will get back to you shortly.',
      request: { id: request.id, createdAt: request.createdAt },
    });
    return;
  }

  /* ------------------------- Admin endpoints ------------------------ */

  if (pathname === '/api/admin/overview' && method === 'GET') {
    requireAdmin(req);
    sendJson(res, 200, adminOverview(store.readCatalog()));
    return;
  }

  if (pathname === '/api/admin/password' && method === 'POST') {
    requireAdmin(req);
    checkOrigin(req);
    const body = await readJsonBody(req, 16 * 1024);
    const result = auth.changePassword(body.currentPassword, body.newPassword, {
      requireStrong: protectionOn(req, 'strongPasswords'),
      revokeOthers: protectionOn(req, 'revokeSessionsOnPasswordChange'),
    });
    if (!result.ok) throw new HttpError(400, result.error);
    const token = auth.createSessionToken();
    sendJson(res, 200, { ok: true }, { 'Set-Cookie': auth.sessionCookie(req, token) });
    return;
  }

  if (pathname === '/api/admin/upload' && method === 'POST') {
    requireAdmin(req);
    checkOrigin(req);
    const body = await readJsonBody(req, MAX_UPLOAD_BYTES);
    const url = saveImageDataUrl(body.dataUrl, 'up', MAX_IMAGE_BYTES, { validateContent: protectionOn(req, 'uploadValidation') });
    sendJson(res, 201, { ok: true, url, bytes: fs.statSync(path.join(UPLOADS_DIR, path.basename(url))).size });
    return;
  }

  if (pathname === '/api/admin/demo-clear' && method === 'POST') {
    requireAdmin(req);
    checkOrigin(req);
    const catalog = store.readCatalog();
    const before = catalog.products.length;
    catalog.products = catalog.products.filter((product) => !product.isDemo);
    const removed = before - catalog.products.length;
    const used = new Set(catalog.products.map((product) => product.category));
    catalog.categories = catalog.categories
      .filter((category) => !category.isDemo || used.has(category.name))
      .map((category) => (used.has(category.name) ? { ...category, isDemo: false } : category));
    store.writeCatalog(catalog);
    store.cleanupUnusedUploads(catalog);
    sendJson(res, 200, { ok: true, removed, ...adminOverview(catalog) });
    return;
  }

  if (pathname === '/api/admin/settings' && method === 'PUT') {
    requireAdmin(req);
    checkOrigin(req);
    const body = await readJsonBody(req, 64 * 1024);
    const catalog = store.readCatalog();
    catalog.settings = normalizeSettings(body, catalog.settings, catalog);
    store.writeCatalog(catalog);
    store.cleanupUnusedUploads(catalog);
    sendJson(res, 200, { ok: true, settings: catalog.settings });
    return;
  }

  /* Categories */
  if (pathname === '/api/admin/categories' && method === 'POST') {
    requireAdmin(req);
    checkOrigin(req);
    const body = await readJsonBody(req, 16 * 1024);
    const catalog = store.readCatalog();
    const name = line(body.name, 40);
    const description = line(body.description, 120);
    if (name.length < 2) throw new HttpError(400, 'Please enter a category name of at least 2 characters.');
    if (catalog.categories.some((cat) => cat.name.toLowerCase() === name.toLowerCase())) {
      throw new HttpError(409, 'This category already exists.');
    }
    const category = {
      id: `cat-${slugish(name) || crypto.randomBytes(3).toString('hex')}-${crypto.randomBytes(2).toString('hex')}`,
      name,
      description,
      isDemo: false,
      order: catalog.categories.reduce((max, cat) => Math.max(max, cat.order ?? 0), -1) + 1,
    };
    catalog.categories.push(category);
    store.writeCatalog(catalog);
    sendJson(res, 201, { ok: true, category, ...adminOverview(catalog) });
    return;
  }

  const categoryMatch = /^\/api\/admin\/categories\/([A-Za-z0-9_-]+)$/.exec(pathname);
  if (categoryMatch) {
    requireAdmin(req);
    checkOrigin(req);
    const catalog = store.readCatalog();
    const category = catalog.categories.find((cat) => cat.id === categoryMatch[1]);
    if (!category) throw new HttpError(404, 'Category not found.');

    if (method === 'PUT') {
      const body = await readJsonBody(req, 16 * 1024);
      const name = line(body.name, 40);
      const description = body.description === undefined ? category.description || '' : line(body.description, 120);
      if (name.length < 2) throw new HttpError(400, 'Please enter a category name of at least 2 characters.');
      if (catalog.categories.some((cat) => cat.id !== category.id && cat.name.toLowerCase() === name.toLowerCase())) {
        throw new HttpError(409, 'A category with this name already exists.');
      }
      const oldName = category.name;
      category.name = name;
      category.description = description;
      category.isDemo = false;
      if (oldName !== name) {
        for (const product of catalog.products) {
          if (product.category === oldName) {
            product.category = name;
            product.updatedAt = new Date().toISOString();
          }
        }
      }
      store.writeCatalog(catalog);
      sendJson(res, 200, { ok: true, category, ...adminOverview(catalog) });
      return;
    }

    if (method === 'DELETE') {
      const used = catalog.products.filter((product) => product.category === category.name).length;
      if (used > 0) {
        throw new HttpError(409, `This category still has ${used} piece${used > 1 ? 's' : ''}. Move them to another category or delete them first.`);
      }
      catalog.categories = catalog.categories.filter((cat) => cat.id !== category.id);
      store.writeCatalog(catalog);
      sendJson(res, 200, { ok: true, ...adminOverview(catalog) });
      return;
    }
  }

  /* Products */
  if (pathname === '/api/admin/products' && method === 'POST') {
    requireAdmin(req);
    checkOrigin(req);
    const body = await readJsonBody(req, 64 * 1024);
    const catalog = store.readCatalog();
    const product = normalizeProduct(body, catalog, null);
    catalog.products.push(product);
    store.writeCatalog(catalog);
    sendJson(res, 201, { ok: true, product, ...adminOverview(catalog) });
    return;
  }

  const productMatch = /^\/api\/admin\/products\/([A-Za-z0-9_-]+)$/.exec(pathname);
  if (productMatch) {
    requireAdmin(req);
    checkOrigin(req);
    const catalog = store.readCatalog();
    const index = catalog.products.findIndex((product) => product.id === productMatch[1]);
    if (index === -1) throw new HttpError(404, 'This piece no longer exists. It may have been deleted.');

    if (method === 'PUT') {
      const body = await readJsonBody(req, 64 * 1024);
      const updated = normalizeProduct(body, catalog, catalog.products[index]);
      catalog.products[index] = updated;
      store.writeCatalog(catalog);
      store.cleanupUnusedUploads(catalog);
      sendJson(res, 200, { ok: true, product: updated, ...adminOverview(catalog) });
      return;
    }

    if (method === 'DELETE') {
      const [removed] = catalog.products.splice(index, 1);
      store.writeCatalog(catalog);
      store.cleanupUnusedUploads(catalog);
      sendJson(res, 200, { ok: true, removedId: removed.id, ...adminOverview(catalog) });
      return;
    }
  }

  /* Inquiries */
  const inquiryMatch = /^\/api\/admin\/inquiries\/([A-Za-z0-9_-]+)$/.exec(pathname);
  if (inquiryMatch) {
    requireAdmin(req);
    checkOrigin(req);
    const catalog = store.readCatalog();
    const index = catalog.inquiries.findIndex((inquiry) => inquiry.id === inquiryMatch[1]);
    if (index === -1) throw new HttpError(404, 'Inquiry not found.');

    if (method === 'PATCH') {
      const body = await readJsonBody(req, 8 * 1024);
      if (!['new', 'handled'].includes(body.status)) throw new HttpError(400, 'The status is not valid.');
      catalog.inquiries[index].status = body.status;
      catalog.inquiries[index].updatedAt = new Date().toISOString();
      store.writeCatalog(catalog);
      sendJson(res, 200, { ok: true, inquiry: catalog.inquiries[index], ...adminOverview(catalog) });
      return;
    }

    if (method === 'DELETE') {
      catalog.inquiries.splice(index, 1);
      store.writeCatalog(catalog);
      sendJson(res, 200, { ok: true, ...adminOverview(catalog) });
      return;
    }
  }

  /* Reviews */
  const reviewMatch = /^\/api\/admin\/reviews\/([A-Za-z0-9_-]+)$/.exec(pathname);
  if (reviewMatch && method === 'DELETE') {
    requireAdmin(req);
    checkOrigin(req);
    const catalog = store.readCatalog();
    const index = catalog.reviews.findIndex((review) => review.id === reviewMatch[1]);
    if (index === -1) throw new HttpError(404, 'Review not found.');
    catalog.reviews.splice(index, 1);
    store.writeCatalog(catalog);
    store.cleanupUnusedUploads(catalog);
    sendJson(res, 200, { ok: true, ...adminOverview(catalog) });
    return;
  }

  /* Custom requests */
  const requestMatch = /^\/api\/admin\/requests\/([A-Za-z0-9_-]+)$/.exec(pathname);
  if (requestMatch) {
    requireAdmin(req);
    checkOrigin(req);
    const catalog = store.readCatalog();
    const index = catalog.customRequests.findIndex((request) => request.id === requestMatch[1]);
    if (index === -1) throw new HttpError(404, 'Custom request not found.');

    if (method === 'PATCH') {
      const body = await readJsonBody(req, 8 * 1024);
      if (!['new', 'handled'].includes(body.status)) throw new HttpError(400, 'The status is not valid.');
      catalog.customRequests[index].status = body.status;
      catalog.customRequests[index].updatedAt = new Date().toISOString();
      store.writeCatalog(catalog);
      sendJson(res, 200, { ok: true, request: catalog.customRequests[index], ...adminOverview(catalog) });
      return;
    }

    if (method === 'DELETE') {
      catalog.customRequests.splice(index, 1);
      store.writeCatalog(catalog);
      store.cleanupUnusedUploads(catalog);
      sendJson(res, 200, { ok: true, ...adminOverview(catalog) });
      return;
    }
  }

  throw new HttpError(404, 'API endpoint not found.');
}

/* ------------------------------------------------------------------ */
/* Static files                                                        */
/* ------------------------------------------------------------------ */

const UPLOAD_EXT_RE = /\.(png|jpe?g|webp|avif)$/i;

function sendNotFoundPage(res) {
  // Unknown page path -> friendly 404 page.
  try {
    const html = fs.readFileSync(path.join(PUBLIC_DIR, '404.html'), 'utf8');
    sendHtml(res, 404, html);
  } catch {
    sendJson(res, 404, { error: 'Not found.' });
  }
}

function serveStatic(req, res, pathname) {
  if (!['GET', 'HEAD'].includes(req.method || 'GET')) {
    res.setHeader('Allow', 'GET, HEAD');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  let rel = pathname;
  if (rel === '/') rel = '/index.html';
  if (rel === '/admin' || rel === '/admin/') rel = '/admin.html';

  let decoded;
  try {
    decoded = decodeURIComponent(rel);
  } catch {
    sendJson(res, 400, { error: 'Bad request.' });
    return;
  }
  if (decoded.includes('\0') || decoded.includes('\\')) {
    sendJson(res, 400, { error: 'Bad request.' });
    return;
  }

  // Never expose dotfiles (.env, .gitkeep, .git, editor files...) or traversal attempts.
  if (decoded.split('/').some((segment) => segment.startsWith('.'))) {
    sendJson(res, 404, { error: 'Not found.' });
    return;
  }

  const resolved = path.resolve(PUBLIC_DIR, '.' + decoded);
  if (resolved !== PUBLIC_DIR && !resolved.startsWith(PUBLIC_DIR + path.sep)) {
    sendJson(res, 403, { error: 'Forbidden.' });
    return;
  }

  let stat;
  try {
    stat = fs.statSync(resolved);
    if (!stat.isFile()) throw new Error('not a file');
    // A symlink inside public/ must never lead outside it.
    const real = fs.realpathSync(resolved);
    const publicReal = fs.realpathSync(PUBLIC_DIR);
    if (real !== publicReal && !real.startsWith(publicReal + path.sep)) {
      sendJson(res, 403, { error: 'Forbidden.' });
      return;
    }
  } catch {
    if (path.extname(decoded) === '') sendNotFoundPage(res);
    else sendJson(res, 404, { error: 'Not found.' });
    return;
  }

  const ext = path.extname(resolved).toLowerCase();
  const isHtml = ext === '.html';
  const isUpload = decoded.startsWith('/uploads/');
  const isPrivateUpload = isUpload && path.basename(decoded).toLowerCase().startsWith('cr-');
  const isAdminPage = decoded === '/admin.html';

  // Whitelist only: source files, data dumps, backups or unknown types are never served.
  if (!Object.prototype.hasOwnProperty.call(MIME_TYPES, ext)) {
    if (ext === '') sendNotFoundPage(res);
    else sendJson(res, 404, { error: 'Not found.' });
    return;
  }
  // Uploads must be real image types, and custom piece reference photos stay owner-only.
  if (isUpload && !UPLOAD_EXT_RE.test(ext)) {
    sendJson(res, 404, { error: 'Not found.' });
    return;
  }
  if (isPrivateUpload && !auth.isAuthenticated(req)) {
    sendJson(res, 404, { error: 'Not found.' });
    return;
  }

  const contentType = MIME_TYPES[ext];
  const cacheControl =
    isAdminPage || isPrivateUpload
      ? 'no-store'
      : isHtml || ext === '.css' || ext === '.js'
        ? 'no-cache'
        : isUpload
          ? 'public, max-age=2592000, immutable'
          : 'public, max-age=604800';
  const headersEnabledNow = headersEnabled(res);
  const extraHeaders = headersEnabledNow
    ? {
        ...(isHtml ? { 'Content-Security-Policy': HTML_CSP } : {}),
        ...(isAdminPage || isPrivateUpload ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}),
      }
    : {};

  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': stat.size,
    'Cache-Control': cacheControl,
    ...extraHeaders,
  });
  if (req.method === 'HEAD') {
    res.end();
    return;
  }
  const stream = fs.createReadStream(resolved);
  stream.on('error', () => {
    if (!res.headersSent) sendJson(res, 500, { error: 'File read error.' });
    else res.destroy();
  });
  stream.pipe(res);
}

/* ------------------------------------------------------------------ */
/* Server                                                              */
/* ------------------------------------------------------------------ */

async function handleRequest(req, res) {
  const started = Date.now();
  const security = getSecuritySnapshot();
  req.security = security;
  res.security = security;
  if (security.securityHeaders) commonHeaders(req, res);
  if (!isAllowedHost(req)) {
    sendJson(res, 403, { error: 'This server only accepts requests addressed to its own address.' });
    return;
  }
  const rawUrl = req.url || '/';
  if (security.blockAttackPatterns && isSuspiciousRequest(req, rawUrl)) {
    sendJson(res, 400, { error: 'Bad request.' });
    return;
  }
  let parsed;
  try {
    parsed = new URL(rawUrl, 'http://localhost');
  } catch {
    sendJson(res, 400, { error: 'Bad request.' });
    return;
  }
  let pathname = parsed.pathname;
  if (pathname.length > 1 && pathname.endsWith('/')) pathname = pathname.slice(0, -1);

  res.on('finish', () => {
    const ms = Date.now() - started;
    if (pathname.startsWith('/api/') || res.statusCode >= 400 || pathname === '/' || pathname === '/admin') {
      console.log(`[${new Date().toLocaleTimeString('en-GB', { hour12: false })}] ${req.method} ${pathname} ${res.statusCode} ${ms}ms`);
    }
  });

  // Owner Studio and every owner API are locked to this computer by default.
  // Visitors on the same Wi-Fi/LAN still see the storefront, never the login.
  if (isOwnerOnlyPath(pathname) && !ownerAccessAllowed(req)) {
    sendJson(res, 403, { error: 'Owner Studio can only be opened on this computer.' });
    return;
  }

  try {
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      await handleApi(req, res, pathname, clientIp(req));
      return;
    }
    serveStatic(req, res, pathname);
  } catch (error) {
    if (res.headersSent) {
      try {
        res.end();
      } catch {
        /* ignore */
      }
      return;
    }
    if (error instanceof HttpError) {
      sendJson(res, error.status, { error: error.message }, error.headers || {});
      return;
    }
    console.error('Unexpected server error:', error);
    sendJson(res, 500, { error: 'Something went wrong on the server. Please try again in a little while.' });
  }
}

function createSiteServer() {
  const server = http.createServer((req, res) => {
    handleRequest(req, res).catch((error) => {
      console.error('Unhandled request error:', error);
      if (!res.headersSent) sendJson(res, 500, { error: 'Server error.' });
      else res.destroy();
    });
  });

  // Sensible timeouts so slow or broken connections cannot hold the server open.
  server.headersTimeout = 20 * 1000;
  server.requestTimeout = 120 * 1000;
  server.keepAliveTimeout = 5 * 1000;
  server.maxHeadersCount = 100;
  server.on('clientError', (error, socket) => {
    if (!socket.writable || error.code === 'ECONNRESET') {
      socket.destroy();
      return;
    }
    socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
  });
  return server;
}

function startCleanAddress() {
  if (PORT !== 4173 || HOST !== '127.0.0.1' || !CLEAN_PORT) return;
  const clean = createSiteServer();
  clean.on('error', (error) => {
    // Port 80 is usually owned by XAMPP Apache (which proxies this site), or
    // another service. The direct port 4173 address keeps working either way.
    if (error.code !== 'EADDRINUSE' && error.code !== 'EACCES') {
      console.error('Clean address listener skipped:', error.message);
    }
  });
  clean.listen(CLEAN_PORT, HOST, () => {
    const cleanUrl = CLEAN_PORT === 80 ? 'http://sangenoor4173' : `http://sangenoor4173:${CLEAN_PORT}`;
    console.log(`  Clean   : ${cleanUrl} (also ready in Chrome and Edge)\n`);
  });
}

function start() {
  store.ensureCatalog();
  auth.initAuth();
  // Clean up uploads left behind by an interrupted request or an old trimmed entry.
  try {
    store.cleanupUnusedUploads(store.readCatalog());
  } catch (error) {
    console.error('Startup cleanup skipped:', error.message);
  }

  const server = createSiteServer();

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`\nPort ${PORT} is already in use. Try another port, for example:\n  set PORT=4174 && node server.js\n`);
      process.exit(1);
    }
    console.error('Server error:', error);
    process.exit(1);
  });

  server.listen(PORT, HOST, () => {
    const siteUrl = PORT === 80 ? 'http://sangenoor4173' : `http://sangenoor4173:${PORT}`;
    console.log('\n  Sang e Noor — Fine Jewellery');
    console.log(`  Website : ${siteUrl}`);
    console.log(`  Admin   : ${siteUrl}/admin\n`);
    startCleanAddress();
  });
}

if (require.main === module) {
  start();
}

module.exports = { start, publicCatalog, normalizeProduct, normalizeSettings, isSafeImagePath, isAllowedHost, isLoopbackIp, ownerAccessAllowed, isOwnerOnlyPath, LOCAL_SITE_HOSTNAMES };
