'use strict';

const crypto = require('node:crypto');
const {
  HttpError,
  MAX_JSON_BYTES,
  MAX_REQUEST_IMAGE_BYTES,
  blobPut,
  blobPutJson,
  blobDeleteUrls,
  createHandler,
  readJsonBody,
  sendJson,
  limitRequest,
  line,
  multiline,
  isEmail,
  honeypotTripped,
  parseImageDataUrl,
  notifyOwner,
} = require('../lib/live/core');

const MAX_CUSTOM_IMAGES = 6;

module.exports = createHandler(async (req, res) => {
  if ((req.method || 'GET') !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  limitRequest(req, 'requests', 10);
  const body = await readJsonBody(req, MAX_JSON_BYTES);

  if (honeypotTripped(body)) {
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

  // Validate every photo before saving any of them.
  const photos = rawImages.map((raw) => parseImageDataUrl(raw, MAX_REQUEST_IMAGE_BYTES));

  const id = `req-${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}`;
  const createdAt = new Date().toISOString();
  const uploaded = [];
  const imagePaths = [];

  try {
    for (let index = 0; index < photos.length; index += 1) {
      const photo = photos[index];
      const pathname = `request-media/${id}-${index + 1}.${photo.ext}`;
      const result = await blobPut(pathname, photo.buffer, { contentType: photo.mime });
      uploaded.push(result);
      imagePaths.push(pathname);
    }

    const request = {
      id,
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
      images: imagePaths,
      status: 'new',
      createdAt,
    };
    await blobPutJson(`requests/${id}.json`, request);
  } catch (error) {
    const urls = uploaded.map((item) => item && item.url).filter(Boolean);
    if (urls.length) {
      try {
        await blobDeleteUrls(urls);
      } catch {
        /* ignore cleanup failure */
      }
    }
    throw error;
  }

  await notifyOwner({
    title: 'New custom piece request — Sang e Noor',
    message: `${name} asked for a custom ${pieceType}${style ? ` (${style})` : ''} with ${photos.length} reference ${photos.length === 1 ? 'photo' : 'photos'}. Open the Owner Inbox to view it.`,
    tags: ['gem'],
  });

  sendJson(res, 201, {
    ok: true,
    message: 'Thank you — your custom piece request has been received. Our studio will get back to you shortly.',
    request: { id, createdAt },
  });
});
