// Admin order management. Every route here is already admin-only (see routes/admin.routes.js).
const mongoose = require('mongoose');
const Order = require('../models/Order');
const User = require('../models/User');
const { STATUSES } = require('../models/Order');
const { allowedNextStatuses, cancelOrder } = require('../services/orderStatus');
const { sendEmailInBackground, readyForPickupEmail } = require('../services/email');

const PAGE_SIZE = 20;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/; // YYYY-MM-DD, what <input type="date"> sends
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/admin/orders?status=&from=&to=&q=&page=
exports.listOrders = async (req, res, next) => {
  try {
    const { status, from, to, q } = req.query;
    const page = Number(req.query.page || 1);
    const details = [];
    if (status && !STATUSES.includes(status)) details.push({ field: 'status', message: `must be one of: ${STATUSES.join(', ')}` });
    if (from && !DATE_PATTERN.test(from)) details.push({ field: 'from', message: 'must be a date (YYYY-MM-DD)' });
    if (to && !DATE_PATTERN.test(to)) details.push({ field: 'to', message: 'must be a date (YYYY-MM-DD)' });
    if (!Number.isInteger(page) || page < 1) details.push({ field: 'page', message: 'must be a whole number of at least 1' });
    if (details.length) return res.status(400).json({ error: 'Invalid query', details });

    const filter = {};
    if (status) filter.status = status;
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(`${from}T00:00:00`);
      if (to) filter.createdAt.$lte = new Date(`${to}T23:59:59.999`);
    }
    // Search by order number ("10004", "ORD-10004") or by customer email.
    if (q && String(q).trim()) {
      const text = escapeRegex(String(q).trim());
      const customers = await User.find({ email: { $regex: text, $options: 'i' } }).distinct('_id');
      filter.$or = [{ orderNumber: { $regex: text, $options: 'i' } }, { user: { $in: customers } }];
    }

    const [items, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * PAGE_SIZE)
        .limit(PAGE_SIZE)
        .populate('user', 'name email')
        .select('orderNumber user status total createdAt fulfillment.method')
        .lean(),
      Order.countDocuments(filter),
    ]);
    res.json({ items, page, totalPages: Math.ceil(total / PAGE_SIZE), total });
  } catch (err) {
    next(err);
  }
};

// Loads an order with its customer, or answers 400/404.
async function findOrder(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ error: 'Invalid order id' });
    return null;
  }
  const order = await Order.findById(req.params.id)
    .populate('user', 'name email phone')
    .populate('statusHistory.changedBy', 'name role');
  if (!order) res.status(404).json({ error: 'Order not found' });
  return order;
}

// The order plus the statuses it can move to next (the page shows only those).
const withNextStatuses = (order) => ({ ...order.toJSON(), allowedNext: allowedNextStatuses(order) });

// GET /api/admin/orders/:id
exports.getOrder = async (req, res, next) => {
  try {
    const order = await findOrder(req, res);
    if (order) res.json(withNextStatuses(order));
  } catch (err) {
    next(err);
  }
};

// PATCH /api/admin/orders/:id/status   { status, note? }
exports.updateStatus = async (req, res, next) => {
  try {
    const { status, note } = req.body || {};
    const details = [];
    if (!STATUSES.includes(status)) details.push({ field: 'status', message: `must be one of: ${STATUSES.join(', ')}` });
    if (note !== undefined && (typeof note !== 'string' || note.length > 200)) details.push({ field: 'note', message: 'must be text of at most 200 characters' });
    if (details.length) return res.status(400).json({ error: 'Invalid status change', details });

    const order = await findOrder(req, res);
    if (!order) return;

    // Only the changes listed in services/orderStatus.js are allowed (e.g. no Pending → Completed).
    if (!allowedNextStatuses(order).includes(status)) {
      return res.status(409).json({ error: `An order that is ${order.status} cannot change to ${status}` });
    }

    const cleanNote = note ? note.trim() : undefined;
    if (status === 'Cancelled') {
      await cancelOrder(order, req.user._id, cleanNote || 'Cancelled by the store'); // also restores the stock
    } else {
      order.status = status;
      order.statusHistory.push({ status, changedBy: req.user._id, note: cleanNote }); // who and when
      await order.save();
    }

    if (status === 'ReadyForPickup') {
      sendEmailInBackground(readyForPickupEmail(order, order.user));
    }

    await order.populate('statusHistory.changedBy', 'name role');
    res.json(withNextStatuses(order));
  } catch (err) {
    next(err);
  }
};
