// Order status rules, shared by the customer cancel and the admin status changes.
const mongoose = require('mongoose');
const Product = require('../models/Product');

// Which status can follow which. Anything not listed is refused (409).
const TRANSITIONS = {
  Pending: ['Confirmed', 'Cancelled'],
  Confirmed: ['Processing', 'Cancelled'],
  Processing: ['ReadyForPickup', 'OutForDelivery', 'Cancelled'],
  ReadyForPickup: ['Completed', 'Cancelled'],
  OutForDelivery: ['Completed'],
  Completed: [],
  Cancelled: [],
};

// Customers can cancel only before the store starts preparing the order.
const CUSTOMER_CANCELLABLE = ['Pending', 'Confirmed'];

// Next statuses for this order. "Ready for pickup" only for pickup orders, "Out for delivery" only for delivery.
function allowedNextStatuses(order) {
  return TRANSITIONS[order.status].filter((status) => {
    if (status === 'ReadyForPickup') return order.fulfillment.method === 'pickup';
    if (status === 'OutForDelivery') return order.fulfillment.method === 'delivery';
    return true;
  });
}

// Cancels an order and puts its items back in stock, all in one transaction.
async function cancelOrder(order, userId, note) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      for (const item of order.items) {
        await Product.updateOne(
          { _id: item.product, 'variants._id': item.variantId },
          { $inc: { 'variants.$.stock': item.quantity, soldCount: -item.quantity } },
          { session }
        );
      }
      order.status = 'Cancelled';
      order.statusHistory.push({ status: 'Cancelled', changedBy: userId, note });
      await order.save({ session });
    });
  } finally {
    await session.endSession();
  }
  return order;
}

module.exports = { TRANSITIONS, CUSTOMER_CANCELLABLE, allowedNextStatuses, cancelOrder };
