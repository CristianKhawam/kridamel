const mongoose = require('mongoose');

// Allowed statuses. The allowed CHANGES between them are in services/orderStatus.js.
const STATUSES = ['Pending', 'Confirmed', 'Processing', 'ReadyForPickup', 'OutForDelivery', 'Completed', 'Cancelled'];

// A COPY of what was bought, at the price paid. If the product changes later, the order does not.
const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    variantId: { type: mongoose.Schema.Types.ObjectId, required: true },
    sku: String,
    name: { type: String, required: true },
    variantLabel: String,
    image: String,
    unitPrice: { type: Number, required: true }, // cents
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true }, // cents
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true }, // e.g. ORD-10001
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    items: { type: [orderItemSchema], validate: (list) => list.length > 0 },
    fulfillment: {
      method: { type: String, enum: ['pickup', 'delivery'], required: true },
      pickupLocation: String,
      address: { line1: String, city: String, province: String, postalCode: String },
    },
    // All in cents, calculated by the server.
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    shipping: { type: Number, default: 0 },
    tax: { type: Number, required: true },
    total: { type: Number, required: true },
    couponCode: String,
    payment: { brand: String, last4: String }, // never the full card number or the CVV
    status: { type: String, enum: STATUSES, default: 'Pending', index: true },
    statusHistory: [
      {
        status: { type: String, enum: STATUSES, required: true },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        note: String,
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Order', orderSchema);
module.exports.STATUSES = STATUSES;
