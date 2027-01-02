'use strict';

const {
  HttpError,
  PUBLIC_SITE_URL,
  blobGetJson,
  blobPutJson,
  blobDeletePaths,
  createHandler,
  readJsonBody,
  sendJson,
  requireOwner,
  validateAdminMediaPath,
  isSafeId,
  listJsonRecords,
  sortNewest,
} = require('../lib/live/core');

const TYPES = {
  order: { folder: 'orders', prefix: 'inq' },
  review: { folder: 'reviews', prefix: 'rev' },
  request: { folder: 'requests', prefix: 'req' },
};

function recordPath(type, id) {
  const meta = TYPES[type];
  if (!meta) throw new HttpError(400, 'Unknown inbox item type.');
  if (!isSafeId(id, meta.prefix)) throw new HttpError(400, 'Invalid inbox item id.');
  return `${meta.folder}/${id}.json`;
}

function normalizeRecord(record, type) {
  return {
    ...record,
    status: record.status === 'handled' ? 'handled' : 'new',
    type,
  };
}

module.exports = createHandler(async (req, res) => {
  requireOwner(req);
  const method = req.method || 'GET';

  if (method === 'GET') {
    const [orders, reviews, requests] = await Promise.all([
      listJsonRecords('orders/'),
      listJsonRecords('reviews/'),
      listJsonRecords('requests/'),
    ]);

    const sortedOrders = sortNewest(orders.map((item) => normalizeRecord(item, 'order')));
    const sortedReviews = sortNewest(reviews.map((item) => normalizeRecord(item, 'review')));
    const sortedRequests = sortNewest(requests.map((item) => normalizeRecord(item, 'request')));

    const count = (list) => ({
      total: list.length,
      new: list.filter((item) => item.status !== 'handled').length,
    });

    sendJson(res, 200, {
      ok: true,
      orders: sortedOrders,
      reviews: sortedReviews,
      requests: sortedRequests,
      counts: {
        orders: count(sortedOrders),
        reviews: count(sortedReviews),
        requests: count(sortedRequests),
      },
      siteUrl: PUBLIC_SITE_URL,
      serverTime: new Date().toISOString(),
    });
    return;
  }

  if (method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const body = await readJsonBody(req, 16 * 1024);
  const action = String(body.action || '');
  const type = String(body.type || '');
  const id = String(body.id || '');
  const pathname = recordPath(type, id);
  const record = await blobGetJson(pathname).catch(() => null);
  if (!record) throw new HttpError(404, 'That inbox item no longer exists.');

  if (action === 'set-status') {
    const status = body.status === 'handled' ? 'handled' : body.status === 'new' ? 'new' : '';
    if (!status) throw new HttpError(400, 'Status must be new or handled.');
    record.status = status;
    record.updatedAt = new Date().toISOString();
    await blobPutJson(pathname, record, { allowOverwrite: true });
    sendJson(res, 200, { ok: true, item: normalizeRecord(record, type) });
    return;
  }

  if (action === 'delete') {
    const mediaPaths = [];
    if (type === 'review' && typeof record.imagePath === 'string' && validateAdminMediaPath(record.imagePath)) {
      mediaPaths.push(record.imagePath);
    }
    if (type === 'request' && Array.isArray(record.images)) {
      for (const imagePath of record.images) {
        if (typeof imagePath === 'string' && validateAdminMediaPath(imagePath)) mediaPaths.push(imagePath);
      }
    }
    await blobDeletePaths([pathname, ...mediaPaths]);
    sendJson(res, 200, { ok: true });
    return;
  }

  throw new HttpError(400, 'Unknown inbox action.');
});
