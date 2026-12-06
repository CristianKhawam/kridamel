const mongoose = require('mongoose');

// One record per (simulated) payment attempt, approved or declined.
// Only the card brand and the last 4 digits are stored: never the full number or the CVV.
const transactionSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' }, // empty when the payment was declined
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true }, // cents
    result: { type: String, enum: ['approved', 'declined'], required: true },
    cardBrand: String,
    cardLast4: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Transaction', transactionSchema);
