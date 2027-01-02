'use strict';

const crypto = require('node:crypto');
const {
  HttpError,
  blobPutJson,
  createHandler,
  readJsonBody,
  sendJson,
  limitRequest,
  line,
  multiline,
  isEmail,
  honeypotTripped,
  notifyOwner,
} = require('../lib/live/core');

module.exports = createHandler(async (req, res) => {
  if ((req.method || 'GET') !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  limitRequest(req, 'contact', 20);
  const body = await readJsonBody(req, 64 * 1024);

  if (honeypotTripped(body)) {
    sendJson(res, 201, { ok: true, message: 'Thank you — your note is with our studio.' });
    return;
  }

  const name = line(body.name, 80);
  const phone = line(body.phone, 30);
  const email = line(body.email, 120).toLowerCase();
  const message = multiline(body.message, 1500);
  const interest = line(body.interest, 80) || 'General enquiry';
  const productId = line(body.productId, 60);
  const productName = line(body.productName, 120);
  const productSku = line(body.productSku, 60);
  const quantity = Math.min(99, Math.max(0, Math.round(Number(body.quantity) || 0)));
  const unitPrice = Math.max(0, Math.round(Number(body.unitPrice) || 0));
  const totalPrice = Math.max(0, Math.round(Number(body.totalPrice) || 0));
  const errors = [];

  if (name.length < 2) errors.push('Please enter your full name.');
  if (!phone && !email) errors.push('Please add a phone number or email so we can reply.');
  if (phone && !/^[+0-9()\s-]{7,30}$/.test(phone)) errors.push('Please enter a valid phone number.');
  if (email && !isEmail(email)) errors.push('Please enter a valid email address.');
  if (message.length < 5) errors.push('Please tell us a little more about your enquiry.');
  if (errors.length) throw new HttpError(400, errors.join(' '));

  const id = `inq-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
  const inquiry = {
    id,
    name,
    phone,
    email,
    interest,
    message,
    productId,
    productName,
    productSku,
    quantity,
    unitPrice,
    totalPrice,
    status: 'new',
    createdAt: new Date().toISOString(),
  };

  await blobPutJson(`orders/${id}.json`, inquiry);

  const isOrder = Boolean(productName) || /order/i.test(interest);
  await notifyOwner({
    title: isOrder ? 'New order details — Sang e Noor' : 'New client enquiry — Sang e Noor',
    message: productName
      ? `${name} wants to order ${productName}${quantity ? ` × ${quantity}` : ''}${totalPrice ? ` (PKR ${totalPrice.toLocaleString('en-PK')})` : ''}. Open the Owner Inbox for phone, email and message.`
      : `${name} sent an enquiry (${interest}). Open the Owner Inbox to read and reply.`,
    tags: [isOrder ? 'shopping_bags' : 'email'],
  });

  sendJson(res, 201, { ok: true, message: 'Thank you — your note is with our studio.', id });
});
