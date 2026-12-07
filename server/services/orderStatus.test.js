// Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const { allowedNextStatuses, CUSTOMER_CANCELLABLE } = require('./orderStatus');

const order = (status, method) => ({ status, fulfillment: { method } });

test('pickup orders can become Ready for pickup, delivery orders Out for delivery', () => {
  assert.deepStrictEqual(allowedNextStatuses(order('Processing', 'pickup')), ['ReadyForPickup', 'Cancelled']);
  assert.deepStrictEqual(allowedNextStatuses(order('Processing', 'delivery')), ['OutForDelivery', 'Cancelled']);
});

test('no jumps: Pending cannot go straight to Completed', () => {
  assert.ok(!allowedNextStatuses(order('Pending', 'pickup')).includes('Completed'));
});

test('Completed and Cancelled are final; delivered orders cannot be cancelled', () => {
  assert.deepStrictEqual(allowedNextStatuses(order('Completed', 'pickup')), []);
  assert.deepStrictEqual(allowedNextStatuses(order('Cancelled', 'pickup')), []);
  assert.deepStrictEqual(allowedNextStatuses(order('OutForDelivery', 'delivery')), ['Completed']);
});

test('customers can only cancel Pending or Confirmed orders', () => {
  assert.deepStrictEqual(CUSTOMER_CANCELLABLE, ['Pending', 'Confirmed']);
});
