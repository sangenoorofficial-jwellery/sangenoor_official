'use strict';

const crypto = require('node:crypto');
const {
  HttpError,
  MAX_REVIEW_IMAGE_BYTES,
  blobPut,
  blobPutJson,
  blobDeleteUrls,
  createHandler,
  readJsonBody,
  sendJson,
  limitRequest,
  line,
  multiline,
  honeypotTripped,
  parseImageDataUrl,
  notifyOwner,
  publicReview,
  listJsonRecords,
  sortNewest,
} = require('../lib/live/core');

module.exports = createHandler(async (req, res) => {
  const method = req.method || 'GET';

  if (method === 'GET') {
    const records = await listJsonRecords('reviews/');
    const reviews = sortNewest(
      records
        .filter((review) => typeof review.name === 'string' && typeof review.text === 'string')
        .map(publicReview)
    );
    sendJson(res, 200, { ok: true, reviews });
    return;
  }

  if (method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  limitRequest(req, 'reviews', 10);
  const body = await readJsonBody(req, 3 * 1024 * 1024);

  if (honeypotTripped(body)) {
    sendJson(res, 201, { ok: true, message: 'Thank you — your review has been posted.', review: null });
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

  const id = `rev-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
  const createdAt = new Date().toISOString();
  let imagePath = '';
  let uploadedImage = null;

  if (body.image !== undefined && body.image !== null && body.image !== '') {
    const image = parseImageDataUrl(body.image, MAX_REVIEW_IMAGE_BYTES);
    imagePath = `review-media/${id}.${image.ext}`;
    uploadedImage = await blobPut(imagePath, image.buffer, { contentType: image.mime });
  }

  const record = { id, name, city, rating, text, imagePath, status: 'new', createdAt };
  try {
    await blobPutJson(`reviews/${id}.json`, record);
  } catch (error) {
    if (uploadedImage && uploadedImage.url) {
      try {
        await blobDeleteUrls([uploadedImage.url]);
      } catch {
        /* ignore cleanup failure */
      }
    }
    throw error;
  }

  const review = publicReview(record);
  await notifyOwner({
    title: 'New client review — Sang e Noor',
    message: `${name} left a ${rating}-star review: ${text}`,
    tags: ['star'],
  });

  sendJson(res, 201, { ok: true, message: 'Thank you — your review has been posted.', review });
});
