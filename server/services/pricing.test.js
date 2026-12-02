// Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const { couponProblem, discountFor, calculateTotals } = require('./pricing');

const welcome10 = { code: 'WELCOME10', type: 'percent', value: 10, minSubtotal: 0, isActive: true, usedCount: 0 };
const save5 = { code: 'SAVE5', type: 'fixed', value: 500, minSubtotal: 5000, isActive: true, usedCount: 0 };

test('pickup: subtotal + 5% GST, no shipping', () => {
  assert.deepStrictEqual(calculateTotals({ subtotal: 10000 }), { subtotal: 10000, discount: 0, shipping: 0, tax: 500, total: 10500 });
});

test('percent coupon is applied before GST', () => {
  // $100.00 - 10% = $90.00; GST 5% of $90.00 = $4.50
  assert.deepStrictEqual(calculateTotals({ subtotal: 10000, coupon: welcome10 }), { subtotal: 10000, discount: 1000, shipping: 0, tax: 450, total: 9450 });
});

test('delivery costs $9.99 under $75 and is free from $75', () => {
  assert.strictEqual(calculateTotals({ subtotal: 5000, method: 'delivery' }).shipping, 999);
  assert.strictEqual(calculateTotals({ subtotal: 7500, method: 'delivery' }).shipping, 0);
});

test('fixed coupon never discounts more than the subtotal', () => {
  assert.strictEqual(discountFor(save5, 300), 300);
  assert.strictEqual(discountFor(save5, 6000), 500);
});

test('coupon rules: minimum, expiry, usage limit, inactive', () => {
  assert.strictEqual(couponProblem(save5, 6000), null);
  assert.match(couponProblem(save5, 4999), /at least \$50\.00/);
  assert.match(couponProblem({ ...welcome10, expiresAt: new Date('2020-01-01') }, 1000), /expired/);
  assert.match(couponProblem({ ...welcome10, maxUses: 5, usedCount: 5 }, 1000), /usage limit/);
  assert.match(couponProblem({ ...welcome10, isActive: false }, 1000), /does not exist/);
  assert.match(couponProblem(null, 1000), /does not exist/);
});
