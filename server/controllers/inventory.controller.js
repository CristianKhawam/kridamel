// Admin inventory: stock per variant and manual adjustments. Admin-only (see routes/admin.routes.js).
const mongoose = require('mongoose');
const Product = require('../models/Product');
const InventoryAdjustment = require('../models/InventoryAdjustment');
const { REASONS } = require('../models/InventoryAdjustment');
const { variantLabel } = require('../services/cart');

// 'out' = no stock, 'low' = at or under its threshold, 'ok' = fine.
const stockState = (variant) => (variant.stock === 0 ? 'out' : variant.stock <= variant.lowStockThreshold ? 'low' : 'ok');

// GET /api/admin/inventory?show=all|low|out&q=
// One row per variant (a product with 6 variants gives 6 rows).
exports.listInventory = async (req, res, next) => {
  try {
    const show = req.query.show || 'all';
    if (!['all', 'low', 'out'].includes(show)) {
      return res.status(400).json({ error: 'Invalid query', details: [{ field: 'show', message: 'must be all, low or out' }] });
    }
    const q = String(req.query.q || '').trim().toLowerCase();

    const products = await Product.find().select('name slug isActive variants').sort({ name: 1 }).lean();
    const rows = [];
    for (const product of products) {
      for (const variant of product.variants) {
        const state = stockState(variant);
        if (show === 'out' && state !== 'out') continue;
        if (show === 'low' && state === 'ok') continue; // "low" includes out of stock
        if (q && !`${product.name} ${variant.sku}`.toLowerCase().includes(q)) continue;
        rows.push({
          productId: product._id,
          productName: product.name,
          productActive: product.isActive,
          variantId: variant._id,
          sku: variant.sku,
          variantLabel: variantLabel(variant),
          stock: variant.stock,
          lowStockThreshold: variant.lowStockThreshold,
          state,
        });
      }
    }
    res.json(rows);
  } catch (err) {
    next(err);
  }
};

// POST /api/admin/inventory/adjustments   { productId, variantId, change, reason, note? }
exports.adjustStock = async (req, res, next) => {
  try {
    const { productId, variantId, change, reason, note } = req.body || {};
    const details = [];
    if (!mongoose.isValidObjectId(productId)) details.push({ field: 'productId', message: 'must be a product id' });
    if (!mongoose.isValidObjectId(variantId)) details.push({ field: 'variantId', message: 'must be a variant id' });
    if (!Number.isInteger(change) || change === 0 || Math.abs(change) > 10000) {
      details.push({ field: 'change', message: 'must be a whole number, not 0 (e.g. 10 or -2)' });
    }
    if (!REASONS.includes(reason)) details.push({ field: 'reason', message: `must be one of: ${REASONS.join(', ')}` });
    if (note !== undefined && (typeof note !== 'string' || note.length > 200)) {
      details.push({ field: 'note', message: 'must be text of at most 200 characters' });
    }
    if (details.length) return res.status(400).json({ error: 'Invalid adjustment', details });

    // One atomic update. When removing stock, it only matches if there is enough,
    // so the stock can never go below 0 (not even with two admins at the same time).
    const variantMatch = change < 0 ? { _id: variantId, stock: { $gte: -change } } : { _id: variantId };
    const product = await Product.findOneAndUpdate(
      { _id: productId, variants: { $elemMatch: variantMatch } },
      { $inc: { 'variants.$.stock': change } },
      { returnDocument: 'after' }
    );

    if (!product) {
      const exists = await Product.exists({ _id: productId, 'variants._id': variantId });
      return exists
        ? res.status(409).json({ error: 'Stock cannot go below 0', details: [{ field: 'change', message: 'is more than the current stock' }] })
        : res.status(404).json({ error: 'Product or variant not found' });
    }

    const variant = product.variants.id(variantId);
    const adjustment = await InventoryAdjustment.create({
      product: product._id,
      variantId: variant._id,
      sku: variant.sku,
      change,
      stockAfter: variant.stock,
      reason,
      note: note ? note.trim() : undefined,
      adminUser: req.user._id,
    });
    res.status(201).json({ adjustment, stock: variant.stock, state: stockState(variant) });
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/inventory/adjustments   – the 50 most recent changes
exports.listAdjustments = async (req, res, next) => {
  try {
    const adjustments = await InventoryAdjustment.find()
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('product', 'name')
      .populate('adminUser', 'name')
      .lean();
    res.json(adjustments);
  } catch (err) {
    next(err);
  }
};
