// Admin sales reports. Every route here is already admin-only (see routes/admin.routes.js).
// All the numbers are calculated by MongoDB from the orders saved in the database (aggregation pipelines).
// Cancelled orders are not sales, so they are left out. Days are counted in Calgary time.
const Order = require('../models/Order');
const Product = require('../models/Product');

const TIME_ZONE = 'America/Edmonton'; // Calgary
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/; // what <input type="date"> sends
const dayInCalgary = (date) => date.toLocaleDateString('en-CA', { timeZone: TIME_ZONE }); // "2026-12-01"

// Reads ?from=YYYY-MM-DD&to=YYYY-MM-DD. Default: the last 30 days, today included.
// Returns { details } with the problems, or { from, to }. No database, so it is tested on its own.
function reportRange(query, now = new Date()) {
  const details = [];
  const to = query.to || dayInCalgary(now);
  const from = query.from || dayInCalgary(new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000));
  for (const [field, value] of [['from', from], ['to', to]]) {
    if (!DATE_PATTERN.test(value) || Number.isNaN(Date.parse(value))) details.push({ field, message: 'must be a date (YYYY-MM-DD)' });
  }
  if (!details.length && from > to) details.push({ field: 'from', message: 'must be on or before the "to" date' });
  return { details, from, to };
}

// First steps of every sales pipeline: orders that are not cancelled, inside the dates (Calgary days).
// Comparing "YYYY-MM-DD" texts works because they sort like dates.
const salesInRange = (from, to) => [
  { $match: { status: { $ne: 'Cancelled' } } },
  { $addFields: { day: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: TIME_ZONE } } } },
  { $match: { day: { $gte: from, $lte: to } } },
];

// GET /api/admin/reports?from=&to=
exports.getReports = async (req, res, next) => {
  try {
    const { details, from, to } = reportRange(req.query);
    if (details.length) return res.status(400).json({ error: 'Invalid dates', details });
    const sales = salesInRange(from, to);

    const [summary, byDay, bestSellers, byCategory, inventory] = await Promise.all([
      // Totals of the period.
      Order.aggregate([
        ...sales,
        {
          $group: {
            _id: null,
            orders: { $sum: 1 },
            revenue: { $sum: '$total' },
            subtotal: { $sum: '$subtotal' },
            discount: { $sum: '$discount' },
            shipping: { $sum: '$shipping' },
            tax: { $sum: '$tax' },
          },
        },
      ]),
      // One row per day that had sales.
      Order.aggregate([...sales, { $group: { _id: '$day', orders: { $sum: 1 }, revenue: { $sum: '$total' } } }, { $sort: { _id: 1 } }]),
      // Top 10 products by units sold (price paid, before discounts and tax).
      Order.aggregate([
        ...sales,
        { $unwind: '$items' },
        { $group: { _id: '$items.product', name: { $first: '$items.name' }, units: { $sum: '$items.quantity' }, revenue: { $sum: '$items.lineTotal' } } },
        { $sort: { units: -1, revenue: -1 } },
        { $limit: 10 },
      ]),
      // Sales per top-level category (Clothing, Electronics, Sports).
      Order.aggregate([
        ...sales,
        { $unwind: '$items' },
        { $lookup: { from: 'products', localField: 'items.product', foreignField: '_id', as: 'product' } },
        { $lookup: { from: 'categories', localField: 'product.category', foreignField: '_id', as: 'category' } },
        { $lookup: { from: 'categories', localField: 'category.parent', foreignField: '_id', as: 'parent' } },
        { $lookup: { from: 'categories', localField: 'parent.parent', foreignField: '_id', as: 'grandparent' } },
        // Every product counts for its top-level category (Clothing › Women › Dresses counts for Clothing).
        { $addFields: { categoryName: { $ifNull: [{ $first: '$grandparent.name' }, { $first: '$parent.name' }, { $first: '$category.name' }, 'Deleted product'] } } },
        { $group: { _id: '$categoryName', units: { $sum: '$items.quantity' }, revenue: { $sum: '$items.lineTotal' } } },
        { $sort: { revenue: -1 } },
      ]),
      // Inventory today (not limited by the dates): all variants of all products.
      Product.aggregate([
        { $unwind: '$variants' },
        {
          $group: {
            _id: null,
            variants: { $sum: 1 },
            units: { $sum: '$variants.stock' },
            outOfStock: { $sum: { $cond: [{ $eq: ['$variants.stock', 0] }, 1, 0] } },
            lowStock: { $sum: { $cond: [{ $and: [{ $gt: ['$variants.stock', 0] }, { $lte: ['$variants.stock', '$variants.lowStockThreshold'] }] }, 1, 0] } },
            stockValue: { $sum: { $multiply: ['$variants.stock', '$currentPrice'] } }, // at today's selling price
          },
        },
      ]),
    ]);

    const totals = summary[0] || { orders: 0, revenue: 0, subtotal: 0, discount: 0, shipping: 0, tax: 0 };
    delete totals._id;
    totals.averageOrder = totals.orders ? Math.round(totals.revenue / totals.orders) : 0;
    const stock = inventory[0] || { variants: 0, units: 0, outOfStock: 0, lowStock: 0, stockValue: 0 };
    delete stock._id;

    res.json({
      from,
      to,
      totals,
      byDay: byDay.map((d) => ({ day: d._id, orders: d.orders, revenue: d.revenue })),
      bestSellers: bestSellers.map((p) => ({ name: p.name, units: p.units, revenue: p.revenue })),
      byCategory: byCategory.map((c) => ({ category: c._id, units: c.units, revenue: c.revenue })),
      inventory: stock,
    });
  } catch (err) {
    next(err);
  }
};

exports.reportRange = reportRange; // exported for the tests
exports.salesInRange = salesInRange; // used by the dashboard (admin.controller.js)
exports.dayInCalgary = dayInCalgary;
