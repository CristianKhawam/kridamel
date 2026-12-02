const mongoose = require('mongoose');

// One cart per customer. It only stores WHAT and HOW MANY: prices are never saved here,
// the server reads them from the products every time the cart is shown (so they are always current).
const cartItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  variantId: { type: mongoose.Schema.Types.ObjectId, required: true },
  quantity: {
    type: Number,
    required: true,
    min: 1,
    validate: { validator: Number.isInteger, message: 'must be a whole number' },
  },
});

const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: [cartItemSchema],
    couponCode: { type: String, uppercase: true, trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Cart', cartSchema);
