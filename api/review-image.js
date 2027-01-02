'use strict';

const {
  HttpError,
  blobGet,
  createHandler,
  sendJson,
  sendBinary,
  validateReviewImagePath,
} = require('../lib/live/core');

module.exports = createHandler(async (req, res) => {
  if ((req.method || 'GET') !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const url = new URL(req.url || '/', 'https://sangenoor.local');
  const pathname = String(url.searchParams.get('path') || '');
  if (!validateReviewImagePath(pathname)) throw new HttpError(400, 'Invalid image path.');

  const found = await blobGet(pathname);
  if (!found) throw new HttpError(404, 'Image not found.');

  const contentType = /^image\/(jpeg|png|webp|avif)$/i.test(found.contentType)
    ? found.contentType
    : 'image/jpeg';
  // A short cache lifetime keeps review photos quick while still letting the
  // owner remove an unwanted photo without it lingering for a year at the edge.
  sendBinary(res, 200, found.buffer, contentType, 'public, max-age=300', {
    'Content-Disposition': 'inline',
    'Cross-Origin-Resource-Policy': 'cross-origin',
  });
});
