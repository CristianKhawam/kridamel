const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Cart = require('../models/Cart');
const Coupon = require('../models/Coupon');
const Transaction = require('../models/Transaction');
const { nextOrderNumber } = require('../models/Counter');
const { buildCart } = require('../services/cart');
const { validateCard, simulatePayment } = require('../services/payment');
const { addressProblems, cleanAddress } = require('../services/validation');
const { PICKUP_LOCATION } = require('../services/pricing');
const { CUSTOMER_CANCELLABLE, cancelOrder } = require('../services/orderStatus');
const { isOwnerOrAdmin } = require('../middleware/requireRole');
const { sendEmailInBackground, orderConfirmationEmail } = require('../services/email');

// An error with an HTTP status: the central error handler sends its message with that status.
const httpError = (status, message) => Object.assign(new Error(message), { status });

// POST /api/orders   { fulfillmentMethod: 'pickup'|'delivery', address?, payment: { cardNumber, expiry, cvv } }
// The order is built from the customer's cart in the DATABASE: the browser only chooses
// pickup/delivery and sends the card. Prices, totals and the customer come from the server.
exports.placeOrder = async (req, res, next) => {
  try {
    const { fulfillmentMethod, address, payment } = req.body || {};

    // 1. Validate the request.
    const details = [];
    if (!['pickup', 'delivery'].includes(fulfillmentMethod)) {
      details.push({ field: 'fulfillmentMethod', message: 'must be pickup or delivery' });
    }
    if (fulfillmentMethod === 'delivery') details.push(...addressProblems(address));
    details.push(...validateCard(payment));
    if (details.length) return res.status(400).json({ error: 'Invalid order', details });

    // 2. Read the cart with today's prices and stock.
    // (A coupon that stopped being valid is removed by buildCart, so the totals are always right.)
    const { lines, coupon, totals } = await buildCart(req.user._id, fulfillmentMethod);
    if (lines.length === 0) return res.status(400).json({ error: 'Your cart is empty' });
    const short = lines.find((line) => line.quantity > line.stock);
    if (short) {
      return res.status(409).json({ error: `${short.name} (${short.variantLabel}): only ${short.stock} left in stock` });
    }

    // 3. Simulated payment. A declined card is recorded and nothing else happens.
    const card = simulatePayment(payment.cardNumber);
    const transactionData = { user: req.user._id, amount: totals.total, cardBrand: card.brand, cardLast4: card.last4 };
    if (!card.approved) {
      await Transaction.create({ ...transactionData, result: 'declined' });
      return res.status(402).json({ error: 'Payment declined. Please try another card.' });
    }

    // 4. Save everything TOGETHER in one MongoDB transaction: if any step fails, nothing is saved.
    const session = await mongoose.startSession();
    let order;
    try {
      await session.withTransaction(async () => {
        // Take the stock only if there is still enough. The check and the update are ONE atomic
        // operation, so two customers can never both buy the last unit.
        for (const line of lines) {
          const result = await Product.updateOne(
            { _id: line.productId, variants: { $elemMatch: { _id: line.variantId, stock: { $gte: line.quantity } } } },
            { $inc: { 'variants.$.stock': -line.quantity, soldCount: line.quantity } },
            { session }
          );
          if (result.modifiedCount === 0) {
            throw httpError(409, `${line.name} (${line.variantLabel}) just sold out. Please update your cart.`);
          }
        }

        [order] = await Order.create(
          [{
            orderNumber: await nextOrderNumber(session),
            user: req.user._id, // from the login cookie, never from the request body
            items: lines.map((line) => ({
              product: line.productId,
              variantId: line.variantId,
              sku: line.sku,
              name: line.name,
              variantLabel: line.variantLabel,
              image: line.image,
              unitPrice: line.unitPrice,
              quantity: line.quantity,
              lineTotal: line.lineTotal,
            })),
            fulfillment:
              fulfillmentMethod === 'pickup'
                ? { method: 'pickup', pickupLocation: PICKUP_LOCATION }
                : { method: 'delivery', address: cleanAddress(address) },
            ...totals,
            couponCode: coupon ? coupon.code : undefined,
            payment: { brand: card.brand, last4: card.last4 },
            status: 'Confirmed',
            statusHistory: [
              { status: 'Pending', changedBy: req.user._id, note: 'Order placed' },
              { status: 'Confirmed', changedBy: req.user._id, note: 'Payment approved' },
            ],
          }],
          { session }
        );

        await Transaction.create([{ ...transactionData, order: order._id, result: 'approved' }], { session });
        if (coupon) await Coupon.updateOne({ _id: coupon._id }, { $inc: { usedCount: 1 } }, { session });
        await Cart.updateOne({ user: req.user._id }, { $set: { items: [] }, $unset: { couponCode: 1 } }, { session });
      });
    } finally {
      await session.endSession();
    }

    // 5. The order is saved. Only now send the email: if it fails, the order is kept and the error is logged.
    sendEmailInBackground(orderConfirmationEmail(order, req.user));

    res.status(201).json({ order });
  } catch (err) {
    next(err); // includes the 409 "just sold out" thrown inside the transaction
  }
};

// GET /api/orders/mine   – the logged-in customer's orders, newest first
exports.listMine = async (req, res, next) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .select('orderNumber status total createdAt fulfillment.method items.quantity')
      .lean();
    res.json(orders);
  } catch (err) {
    next(err);
  }
};

// Loads an order by id and checks who may see it: its owner or an admin (403 for anyone else).
async function findOrderFor(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ error: 'Invalid order id' });
    return null;
  }
  const order = await Order.findById(req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return null;
  }
  if (!isOwnerOrAdmin(req.user, order.user)) {
    res.status(403).json({ error: 'This order belongs to another customer' });
    return null;
  }
  return order;
}

// GET /api/orders/:id
exports.getOrder = async (req, res, next) => {
  try {
    const order = await findOrderFor(req, res);
    if (order) res.json(order);
  } catch (err) {
    next(err);
  }
};

// POST /api/orders/:id/cancel   – only while Pending or Confirmed; the stock is put back
exports.cancelMine = async (req, res, next) => {
  try {
    const order = await findOrderFor(req, res);
    if (!order) return;
    if (!CUSTOMER_CANCELLABLE.includes(order.status)) {
      return res.status(409).json({ error: 'Orders can only be cancelled while Pending or Confirmed' });
    }
    res.json(await cancelOrder(order, req.user._id, 'Cancelled by the customer'));
  } catch (err) {
    next(err);
  }
};
