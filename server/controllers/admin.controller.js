const Product = require('../models/Product');
const User = require('../models/User');

// GET /api/admin/stats   (admin only)
// Small summary for the admin dashboard.
exports.getStats = async (req, res, next) => {
  try {
    const [products, customers, lowStock] = await Promise.all([
      Product.countDocuments({ isActive: true }),
      User.countDocuments({ role: 'customer' }),
      // Variants with stock at or below their low-stock threshold (0 included).
      Product.aggregate([
        { $unwind: '$variants' },
        { $match: { $expr: { $lte: ['$variants.stock', '$variants.lowStockThreshold'] } } },
        { $count: 'count' },
      ]),
    ]);
    res.json({ products, customers, lowStockVariants: lowStock[0] ? lowStock[0].count : 0 });
  } catch (err) {
    next(err);
  }
};
