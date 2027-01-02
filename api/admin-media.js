'use strict';

const {
  HttpError,
  blobGet,
  createHandler,
  sendJson,
  sendBinary,
  requireOwner,
  validateAdminMediaPath,
} = require('../lib/live/core');

module.exports = createHandler(async (req, res) => {
  requireOwner(req);
  if ((req.method || 'GET') !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const url = new URL(req.url || '/', 'https://sangenoor.local');
  const pathname = String(url.searchParams.get('path') || '');
  if (!validateAdminMediaPath(pathname)) throw new HttpError(400, 'Invalid media path.');

  const found = await blobGet(pathname);
  if (!found) throw new HttpError(404, 'Media not found.');

  const contentType = /^image\/(jpeg|png|webp|avif)$/i.test(found.contentType)
    ? found.contentType
    : 'application/octet-stream';
  sendBinary(res, 200, found.buffer, contentType, 'private, no-store', {
    'Content-Disposition': 'inline',
  });
});
