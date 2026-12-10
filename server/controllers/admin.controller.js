const Product = require('../models/Product');
const User = require('../models/User');
const Order = require('../models/Order');
const { reportRange, salesInRange } = require('./reports.controller');

// Orders the store still has to work on.
const OPEN_STATUSES = ['Pending', 'Confirmed', 'Processing', 'ReadyForPickup', 'OutForDelivery'];

// GET /api/admin/stats   (admin only)
// Small summary for the admin dashboard.
exports.getStats = async (req, res, next) => {
  try {
    const { from, to } = reportRange({}); // last 30 days, like the reports page
    const [products, customers, lowStock, openOrders, sales] = await Promise.all([
      Product.countDocuments({ isActive: true }),
      User.countDocuments({ role: 'customer' }),
      // Variants with stock at or below their low-stock threshold (0 included).
      Product.aggregate([
        { $unwind: '$variants' },
        { $match: { $expr: { $lte: ['$variants.stock', '$variants.lowStockThreshold'] } } },
        { $count: 'count' },
      ]),
      Order.countDocuments({ status: { $in: OPEN_STATUSES } }),
      Order.aggregate([...salesInRange(from, to), { $group: { _id: null, revenue: { $sum: '$total' }, orders: { $sum: 1 } } }]),
    ]);
    res.json({
      products,
      customers,
      lowStockVariants: lowStock[0] ? lowStock[0].count : 0,
      openOrders,
      revenueLast30Days: sales[0] ? sales[0].revenue : 0,
      ordersLast30Days: sales[0] ? sales[0].orders : 0,
    });
  } catch (err) {
    next(err);
  }
};
