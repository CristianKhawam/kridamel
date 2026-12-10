// Product ratings: a customer rates (1–5) a product from one of their COMPLETED orders, once.
const mongoose = require('mongoose');
const Rating = require('../models/Rating');
const Product = require('../models/Product');
const Order = require('../models/Order');

// POST /api/products/:id/rating   { stars: 1..5 }   (logged in)
exports.rateProduct = async (req, res, next) => {
  try {
    const { stars } = req.body || {};
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid product id' });
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
      return res.status(400).json({ error: 'Invalid rating', details: [{ field: 'stars', message: 'must be a whole number from 1 to 5' }] });
    }

    // Only customers who received the product can rate it.
    const bought = await Order.exists({ user: req.user._id, status: 'Completed', 'items.product': req.params.id });
    if (!bought) return res.status(403).json({ error: 'You can only rate products from your completed orders' });

    try {
      await Rating.create({ product: req.params.id, user: req.user._id, stars });
    } catch (err) {
      if (err.code === 11000) return res.status(409).json({ error: 'You already rated this product' });
      throw err;
    }

    // New average = (old average × old count + new stars) / (old count + 1), in ONE update.
    // Both $set values use the OLD values of the document, so two ratings at once cannot get mixed up.
    // (It starts from the current numbers, so the demo ratings of the seed are kept.)
    const product = await Product.findOneAndUpdate(
      { _id: req.params.id },
      [{
        $set: {
          ratingAvg: { $divide: [{ $add: [{ $multiply: ['$ratingAvg', '$ratingCount'] }, stars] }, { $add: ['$ratingCount', 1] }] },
          ratingCount: { $add: ['$ratingCount', 1] },
        },
      }],
      { returnDocument: 'after', updatePipeline: true }
    ).select('ratingAvg ratingCount');
    res.status(201).json({ stars, ratingAvg: product.ratingAvg, ratingCount: product.ratingCount });
  } catch (err) {
    next(err);
  }
};

// GET /api/products/ratings/mine   – the products this customer already rated: [{ product, stars }]
exports.myRatings = async (req, res, next) => {
  try {
    res.json(await Rating.find({ user: req.user._id }).select('product stars -_id').lean());
  } catch (err) {
    next(err);
  }
};
