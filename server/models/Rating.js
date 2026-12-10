const mongoose = require('mongoose');

// One customer's rating (1–5 stars) of one product.
// The unique index makes "one rating per customer per product" impossible to break, even with two clicks at once.
const ratingSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    stars: { type: Number, required: true, min: 1, max: 5, validate: { validator: Number.isInteger, message: 'must be a whole number' } },
  },
  { timestamps: true }
);

ratingSchema.index({ product: 1, user: 1 }, { unique: true });

module.exports = mongoose.model('Rating', ratingSchema);
