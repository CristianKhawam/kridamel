const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const { buildCart, cartResponse } = require('../services/cart');
const { couponProblem } = require('../services/pricing');

const MAX_QUANTITY = 99;

// Whole number between 1 and 99, or an error message.
function quantityProblem(quantity) {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_QUANTITY
    ? null
    : `must be a whole number from 1 to ${MAX_QUANTITY}`;
}

// 409 message when the customer asks for more than the stock.
const stockMessage = (stock) => (stock === 0 ? 'This variant is out of stock' : `Only ${stock} left in stock`);

// The cart always belongs to the logged-in user (req.user): nobody can see or change someone else's cart.
async function sendCart(req, res, status = 200) {
  const method = req.query.method || 'pickup';
  res.status(status).json(cartResponse(await buildCart(req.user._id, method)));
}

// GET /api/cart?method=pickup|delivery
exports.getCart = async (req, res, next) => {
  try {
    if (req.query.method && !['pickup', 'delivery'].includes(req.query.method)) {
      return res.status(400).json({ error: 'Invalid query', details: [{ field: 'method', message: 'must be pickup or delivery' }] });
    }
    await sendCart(req, res);
  } catch (err) {
    next(err);
  }
};

// POST /api/cart/items   { productId, variantId, quantity }
// Only ids and a quantity are read from the body: a "price" sent by the browser is ignored.
exports.addItem = async (req, res, next) => {
  try {
    const { productId, variantId, quantity = 1 } = req.body || {};
    const details = [];
    if (!mongoose.isValidObjectId(productId)) details.push({ field: 'productId', message: 'must be a product id' });
    if (!mongoose.isValidObjectId(variantId)) details.push({ field: 'variantId', message: 'must be a variant id' });
    if (quantityProblem(quantity)) details.push({ field: 'quantity', message: quantityProblem(quantity) });
    if (details.length) return res.status(400).json({ error: 'Invalid cart item', details });

    const product = await Product.findOne({ _id: productId, isActive: true });
    const variant = product?.variants.id(variantId);
    if (!variant) return res.status(404).json({ error: 'Product not found' });

    const cart = (await Cart.findOne({ user: req.user._id })) || new Cart({ user: req.user._id, items: [] });
    const existing = cart.items.find((i) => i.product.equals(product._id) && i.variantId.equals(variant._id));
    const newQuantity = (existing ? existing.quantity : 0) + quantity;
    if (newQuantity > variant.stock) {
      return res.status(409).json({ error: stockMessage(variant.stock) });
    }

    if (existing) existing.quantity = newQuantity;
    else cart.items.push({ product: product._id, variantId: variant._id, quantity });
    await cart.save();
    await sendCart(req, res, 201);
  } catch (err) {
    next(err);
  }
};

// PATCH /api/cart/items/:itemId   { quantity }
exports.updateItem = async (req, res, next) => {
  try {
    const { quantity } = req.body || {};
    if (!mongoose.isValidObjectId(req.params.itemId)) return res.status(400).json({ error: 'Invalid item id' });
    if (quantityProblem(quantity)) {
      return res.status(400).json({ error: 'Invalid quantity', details: [{ field: 'quantity', message: quantityProblem(quantity) }] });
    }
    const cart = await Cart.findOne({ user: req.user._id });
    const item = cart?.items.id(req.params.itemId);
    if (!item) return res.status(404).json({ error: 'This item is not in your cart' });

    const product = await Product.findOne({ _id: item.product, isActive: true });
    const variant = product?.variants.id(item.variantId);
    if (!variant) return res.status(404).json({ error: 'Product not found' });
    if (quantity > variant.stock) return res.status(409).json({ error: stockMessage(variant.stock) });

    item.quantity = quantity;
    await cart.save();
    await sendCart(req, res);
  } catch (err) {
    next(err);
  }
};

// DELETE /api/cart/items/:itemId
exports.removeItem = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.itemId)) return res.status(400).json({ error: 'Invalid item id' });
    const cart = await Cart.findOne({ user: req.user._id });
    const item = cart?.items.id(req.params.itemId);
    if (!item) return res.status(404).json({ error: 'This item is not in your cart' });
    item.deleteOne(); // removes it from the cart's items array
    await cart.save();
    await sendCart(req, res);
  } catch (err) {
    next(err);
  }
};

// POST /api/cart/coupon   { code }
exports.applyCoupon = async (req, res, next) => {
  try {
    const { code } = req.body || {};
    if (typeof code !== 'string' || !code.trim()) {
      return res.status(400).json({ error: 'Invalid coupon', details: [{ field: 'code', message: 'is required' }] });
    }
    const coupon = await Coupon.findOne({ code: code.trim().toUpperCase() });
    const { cart, totals } = await buildCart(req.user._id);
    const problem = couponProblem(coupon, totals.subtotal);
    if (problem) return res.status(400).json({ error: problem, details: [{ field: 'code', message: problem }] });

    cart.couponCode = coupon.code;
    await cart.save();
    await sendCart(req, res);
  } catch (err) {
    next(err);
  }
};

// DELETE /api/cart/coupon
exports.removeCoupon = async (req, res, next) => {
  try {
    await Cart.updateOne({ user: req.user._id }, { $unset: { couponCode: 1 } });
    await sendCart(req, res);
  } catch (err) {
    next(err);
  }
};
