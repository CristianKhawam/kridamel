// Money rules of the store. Everything is in cents (whole numbers).
// These are plain functions (no database, no req/res), so they are easy to test.

const GST_RATE = 0.05; // Alberta: 5% GST, applied to the subtotal after the discount
const DELIVERY_FEE = 999; // $9.99
const FREE_DELIVERY_FROM = 7500; // free delivery from $75.00 (after the discount)
const PICKUP_LOCATION = 'KRIDAMEL Store, 123 Demo Ave SW, Calgary AB';

const dollars = (cents) => `$${(cents / 100).toFixed(2)}`;

// Returns why a coupon cannot be used, or null if it can.
function couponProblem(coupon, subtotal, now = new Date()) {
  if (!coupon || !coupon.isActive) return 'This coupon does not exist';
  if (coupon.expiresAt && coupon.expiresAt < now) return 'This coupon has expired';
  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) return 'This coupon has reached its usage limit';
  if (subtotal < (coupon.minSubtotal || 0)) return `This coupon needs a subtotal of at least ${dollars(coupon.minSubtotal)}`;
  return null;
}

// percent: value 10 = 10% off. fixed: value 500 = $5.00 off (never more than the subtotal).
function discountFor(coupon, subtotal) {
  if (!coupon) return 0;
  if (coupon.type === 'percent') return Math.round((subtotal * coupon.value) / 100);
  return Math.min(coupon.value, subtotal);
}

// subtotal → discount → shipping (delivery only) → 5% GST → total
function calculateTotals({ subtotal, coupon = null, method = 'pickup' }) {
  const discount = discountFor(coupon, subtotal);
  const afterDiscount = subtotal - discount;
  const shipping = method === 'delivery' && afterDiscount > 0 && afterDiscount < FREE_DELIVERY_FROM ? DELIVERY_FEE : 0;
  const tax = Math.round(afterDiscount * GST_RATE);
  return { subtotal, discount, shipping, tax, total: afterDiscount + shipping + tax };
}

module.exports = { GST_RATE, DELIVERY_FEE, FREE_DELIVERY_FROM, PICKUP_LOCATION, couponProblem, discountFor, calculateTotals };
