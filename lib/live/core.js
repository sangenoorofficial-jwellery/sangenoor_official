'use strict';

/*
 * Shared serverless helpers for the live Sang e Noor website.
 *
 * These functions run on Vercel only. They keep live order details, reviews
 * and custom-piece requests in a private Vercel Blob store and send the owner
 * a push notification (ntfy) when something new arrives.
 *
 * The local Node.js server (server.js) does not use this file; it keeps
 * using data/catalog.json and public/uploads/.
 */

const crypto = require('node:crypto');

const BLOB_API = 'https://vercel.com/api/blob';
const BLOB_API_VERSION = '13';
const BLOB_ACCESS = 'private';
const PUBLIC_SITE_URL = String(process.env.PUBLIC_SITE_URL || 'https://sangenoor-official.vercel.app').replace(/\/+$/, '');

const MAX_REVIEW_IMAGE_BYTES = 1500 * 1024;
const MAX_REQUEST_IMAGE_BYTES = 800 * 1024;
const MAX_JSON_BYTES = 4 * 1024 * 1024;
const MAX_REVIEWS = 1000;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

/* ------------------------------------------------------------------ */
/* Vercel Blob REST client (zero dependencies)                          */
/* ------------------------------------------------------------------ */

function blobAuth() {
  const readWrite = String(process.env.BLOB_READ_WRITE_TOKEN || '').trim();
  if (readWrite) {
    const storeId = readWrite.split('_')[3] || '';
    if (!storeId) throw new Error('BLOB_READ_WRITE_TOKEN is not in the expected format.');
    return { token: readWrite, storeId };
  }
  const oidc = String(process.env.VERCEL_OIDC_TOKEN || '').trim();
  const storeId = String(process.env.BLOB_STORE_ID || '').trim().replace(/^store_/, '');
  if (oidc && storeId) return { token: oidc, storeId };
  throw new Error('Live storage is not configured. Connect a Vercel Blob store to this project.');
}

function blobHeaders(auth, extra = {}) {
  return {
    authorization: `Bearer ${auth.token}`,
    'x-api-version': BLOB_API_VERSION,
    'x-vercel-blob-store-id': auth.storeId,
    ...extra,
  };
}

function blobUrlFor(pathname) {
  const auth = blobAuth();
  const encoded = String(pathname).split('/').map(encodeURIComponent).join('/');
  return `https://${auth.storeId}.${BLOB_ACCESS}.blob.vercel-storage.com/${encoded}`;
}

async function blobPut(pathname, body, options = {}) {
  const auth = blobAuth();
  const access = options.access || BLOB_ACCESS;
  const params = new URLSearchParams({ pathname });
  const response = await fetch(`${BLOB_API}/?${params.toString()}`, {
    method: 'PUT',
    headers: blobHeaders(auth, {
      'x-vercel-blob-access': access,
      'x-add-random-suffix': '0',
      'x-allow-overwrite': options.allowOverwrite === false ? '0' : '1',
      'x-content-type': options.contentType || 'application/octet-stream',
      'x-cache-control-max-age': access === 'private' ? '0' : '31536000',
    }),
    body,
  });
  if (!response.ok) {
    let detail = '';
    try {
      const data = await response.json();
      detail = data && data.error && data.error.message ? `: ${data.error.message}` : '';
    } catch {
      /* ignore response body errors */
    }
    throw new Error(`Blob upload failed (${response.status})${detail}`);
  }
  return response.json();
}

async function blobPutJson(pathname, value, options = {}) {
  return blobPut(pathname, JSON.stringify(value), {
    ...options,
    contentType: 'application/json; charset=utf-8',
  });
}

async function blobList(prefix, options = {}) {
  const auth = blobAuth();
  const limit = Math.min(Math.max(Number(options.limit) || 1000, 1), 1000);
  const found = [];
  let cursor = '';
  let pages = 0;

  do {
    const params = new URLSearchParams({ prefix, limit: String(limit) });
    if (cursor) params.set('cursor', cursor);
    const response = await fetch(`${BLOB_API}/?${params.toString()}`, {
      method: 'GET',
      headers: blobHeaders(auth),
    });
    if (!response.ok) throw new Error(`Blob list failed (${response.status})`);
    const data = await response.json();
    const blobs = Array.isArray(data.blobs) ? data.blobs : [];
    found.push(...blobs);
    cursor = data.hasMore && data.cursor ? String(data.cursor) : '';
    pages += 1;
  } while (cursor && pages < 10);

  return found;
}

async function blobGet(pathname) {
  const auth = blobAuth();
  const response = await fetch(blobUrlFor(pathname), {
    method: 'GET',
    headers: { authorization: `Bearer ${auth.token}` },
    cache: 'no-store',
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Blob download failed (${response.status})`);
  const buffer = Buffer.from(await response.arrayBuffer());
  return {
    buffer,
    contentType: response.headers.get('content-type') || 'application/octet-stream',
  };
}

async function blobGetJson(pathname) {
  const found = await blobGet(pathname);
  if (!found) return null;
  return JSON.parse(found.buffer.toString('utf8'));
}

async function blobDeleteUrls(urls) {
  const list = (Array.isArray(urls) ? urls : [urls]).filter(Boolean);
  if (!list.length) return;
  const auth = blobAuth();
  const response = await fetch(`${BLOB_API}/delete`, {
    method: 'POST',
    headers: blobHeaders(auth, { 'content-type': 'application/json' }),
    body: JSON.stringify({ urls: list }),
  });
  if (!response.ok) throw new Error(`Blob delete failed (${response.status})`);
}

async function blobDeletePaths(pathnames) {
  const list = (Array.isArray(pathnames) ? pathnames : [pathnames]).filter(Boolean);
  if (!list.length) return;
  await blobDeleteUrls(list.map((pathname) => blobUrlFor(pathname)));
}

/* ------------------------------------------------------------------ */
/* HTTP helpers                                                        */
/* ------------------------------------------------------------------ */

function setCommonHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Max-Age', '86400');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Length', Buffer.byteLength(body));
  for (const [key, value] of Object.entries(extraHeaders)) res.setHeader(key, value);
  res.end(body);
}

function sendBinary(res, status, buffer, contentType, cacheControl, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', contentType || 'application/octet-stream');
  res.setHeader('Content-Length', buffer.length);
  res.setHeader('Cache-Control', cacheControl || 'no-store');
  for (const [key, value] of Object.entries(extraHeaders)) res.setHeader(key, value);
  res.end(buffer);
}

function createHandler(fn) {
  return async function handler(req, res) {
    setCommonHeaders(res);
    if ((req.method || 'GET') === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }
    try {
      await fn(req, res);
    } catch (error) {
      if (error instanceof HttpError) {
        sendJson(res, error.status, { error: error.message });
        return;
      }
      console.error('[live-api]', error && error.message ? error.message : error);
      sendJson(res, 500, { error: 'Something went wrong. Please try again in a moment.' });
    }
  };
}

async function readJsonBody(req, limit = MAX_JSON_BYTES) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
      if (Buffer.byteLength(JSON.stringify(req.body)) > limit) throw new HttpError(413, 'The request is too large.');
      return req.body;
    }
    const rawFromBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(String(req.body), 'utf8');
    if (rawFromBody.length > limit) throw new HttpError(413, 'The request is too large.');
    if (!rawFromBody.length) return {};
    try {
      const parsed = JSON.parse(rawFromBody.toString('utf8'));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
      return parsed;
    } catch {
      throw new HttpError(400, 'Invalid request.');
    }
  }

  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > limit) throw new HttpError(413, 'The request is too large.');
    chunks.push(buffer);
  }
  if (!total) return {};
  let parsed;
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'Invalid request.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new HttpError(400, 'Invalid request.');
  return parsed;
}

function clientIp(req) {
  const forwarded = String((req.headers && req.headers['x-forwarded-for']) || '').split(',')[0].trim();
  return forwarded || String((req.headers && req.headers['x-real-ip']) || '') || (req.socket && req.socket.remoteAddress) || 'unknown';
}

const rateBuckets = new Map();
const RATE_WINDOW_MS = 10 * 60 * 1000;

function limitRequest(req, bucket, max) {
  const now = Date.now();
  const key = `${bucket}:${clientIp(req)}`;
  const recent = (rateBuckets.get(key) || []).filter((time) => now - time < RATE_WINDOW_MS);
  if (recent.length >= max) {
    throw new HttpError(429, 'Too many requests. Please wait a few minutes and try again.');
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  if (rateBuckets.size > 5000) {
    for (const [entryKey, times] of rateBuckets) {
      if (!times.length || now - times[times.length - 1] > RATE_WINDOW_MS) rateBuckets.delete(entryKey);
    }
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

function honeypotTripped(body) {
  return line(body && body.website, 200).length > 0;
}

function parseImageDataUrl(dataUrl, maxBytes) {
  if (typeof dataUrl !== 'string') throw new HttpError(400, 'Image data is missing.');
  const match = /^data:image\/(jpeg|png|webp|avif);base64,([A-Za-z0-9+/=\r\n]+)$/i.exec(dataUrl);
  if (!match) throw new HttpError(400, 'Only JPG, PNG, WebP or AVIF images can be uploaded.');
  const mime = match[1].toLowerCase();
  const buffer = Buffer.from(match[2].replace(/[\r\n]/g, ''), 'base64');
  if (buffer.length < 100) throw new HttpError(400, 'The image file is too small or corrupted.');
  if (buffer.length > maxBytes) throw new HttpError(413, 'The image is too large. Please choose a smaller photo.');

  let valid = false;
  if (mime === 'jpeg') valid = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  else if (mime === 'png') valid = buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  else if (mime === 'webp') valid = buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP';
  else if (mime === 'avif') valid = buffer.length > 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp' && /avif|avis|mif1/.test(buffer.subarray(8, 32).toString('ascii'));
  if (!valid) throw new HttpError(400, 'The uploaded file does not appear to be a valid image.');

  const ext = mime === 'jpeg' ? 'jpg' : mime;
  return { buffer, mime: `image/${mime}`, ext };
}

/* ------------------------------------------------------------------ */
/* Owner inbox authentication                                          */
/* ------------------------------------------------------------------ */

function ownerKeyConfigured() {
  return Boolean(String(process.env.OWNER_INBOX_KEY || '').trim());
}

function safeEqual(a, b) {
  const left = crypto.createHash('sha256').update(String(a)).digest();
  const right = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(left, right);
}

function requireOwner(req) {
  const expected = String(process.env.OWNER_INBOX_KEY || '').trim();
  if (!expected) throw new HttpError(503, 'Owner inbox is not configured yet.');
  limitRequest(req, 'inbox-auth', 300);
  const header = String((req.headers && req.headers.authorization) || '');
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const provided = match ? match[1].trim() : '';
  if (!provided || !safeEqual(provided, expected)) {
    throw new HttpError(401, 'That inbox access key was not accepted.');
  }
}

/* ------------------------------------------------------------------ */
/* Owner push notifications (ntfy)                                     */
/* ------------------------------------------------------------------ */

function truncate(value, max) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, Math.max(1, max - 1))}…` : text;
}

async function notifyOwner({ title, message, tags = [] }) {
  const topic = String(process.env.NOTIFY_NTFY_TOPIC || '').trim();
  if (!topic) return;
  const server = String(process.env.NOTIFY_NTFY_SERVER || 'https://ntfy.sh').replace(/\/+$/, '');
  try {
    const response = await fetch(server, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic,
        title: truncate(title, 90),
        message: truncate(message, 300),
        click: `${PUBLIC_SITE_URL}/inbox.html`,
        tags,
        priority: 3,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) console.warn('[notify] ntfy responded', response.status);
  } catch (error) {
    console.warn('[notify] could not send push notification:', error && error.message ? error.message : error);
  }
}

/* ------------------------------------------------------------------ */
/* Shared record helpers                                               */
/* ------------------------------------------------------------------ */

function isSafeId(id, prefix) {
  return new RegExp(`^${prefix}-[a-z0-9]+-[a-z0-9]+$`).test(String(id || ''));
}

function validateReviewImagePath(pathname) {
  return /^review-media\/rev-[a-z0-9]+-[a-z0-9]+\.[a-z0-9]{2,5}$/.test(String(pathname || ''));
}

function validateAdminMediaPath(pathname) {
  return /^(review-media|request-media)\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(String(pathname || ''));
}

function publicReview(record) {
  return {
    id: record.id,
    name: record.name,
    city: record.city || '',
    rating: record.rating,
    text: record.text,
    image: record.imagePath ? `/api/review-image?path=${encodeURIComponent(record.imagePath)}` : '',
    createdAt: record.createdAt,
  };
}

async function listJsonRecords(prefix) {
  const blobs = await blobList(prefix);
  const files = blobs.filter((blob) => blob.pathname && blob.pathname.endsWith('.json') && !blob.pathname.slice(prefix.length).includes('/'));
  const limited = files.slice(0, prefix === 'reviews/' ? MAX_REVIEWS : 500);
  const records = await Promise.all(
    limited.map(async (blob) => {
      try {
        return await blobGetJson(blob.pathname);
      } catch {
        return null;
      }
    })
  );
  return records.filter((record) => record && typeof record === 'object' && typeof record.id === 'string');
}

function sortNewest(list) {
  return [...list].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

module.exports = {
  BLOB_ACCESS,
  MAX_JSON_BYTES,
  MAX_REQUEST_IMAGE_BYTES,
  MAX_REVIEW_IMAGE_BYTES,
  PUBLIC_SITE_URL,
  HttpError,
  blobAuth,
  blobUrlFor,
  blobPut,
  blobPutJson,
  blobList,
  blobGet,
  blobGetJson,
  blobDeleteUrls,
  blobDeletePaths,
  createHandler,
  readJsonBody,
  sendJson,
  sendBinary,
  limitRequest,
  line,
  multiline,
  isEmail,
  honeypotTripped,
  parseImageDataUrl,
  requireOwner,
  notifyOwner,
  isSafeId,
  validateReviewImagePath,
  validateAdminMediaPath,
  publicReview,
  listJsonRecords,
  sortNewest,
  truncate,
};
