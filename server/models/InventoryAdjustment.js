const mongoose = require('mongoose');

const REASONS = ['restock', 'return', 'damaged', 'correction'];

// A log line for every manual stock change: what changed, by how much, why, and who did it.
const inventoryAdjustmentSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, required: true },
    sku: String,
    change: { type: Number, required: true }, // +10 = 10 more units, -2 = 2 fewer
    stockAfter: { type: Number, required: true },
    reason: { type: String, enum: REASONS, required: true },
    note: String,
    adminUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('InventoryAdjustment', inventoryAdjustmentSchema);
module.exports.REASONS = REASONS;
