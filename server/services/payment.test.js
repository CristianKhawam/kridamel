// Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const { validateCard, simulatePayment, luhnValid } = require('./payment');

const now = new Date('2026-11-20');
const good = { cardNumber: '4242 4242 4242 4242', expiry: '12/28', cvv: '123' };

test('the test cards pass the Luhn checksum, a typo does not', () => {
  assert.strictEqual(luhnValid('4242424242424242'), true);
  assert.strictEqual(luhnValid('4000000000000002'), true);
  assert.strictEqual(luhnValid('4242424242424241'), false);
});

test('a well-formed card has no errors', () => {
  assert.deepStrictEqual(validateCard(good, now), []);
});

test('bad number, expired date and bad CVV are all reported', () => {
  const fields = validateCard({ cardNumber: '1234', expiry: '10/26', cvv: '12' }, now).map((d) => d.field);
  assert.deepStrictEqual(fields, ['payment.cardNumber', 'payment.expiry', 'payment.cvv']);
  assert.strictEqual(validateCard({ ...good, expiry: '13/28' }, now)[0].message, 'must look like MM/YY');
});

test('4242… is approved, 4000 0000 0000 0002 is declined; only brand and last 4 are returned', () => {
  assert.deepStrictEqual(simulatePayment('4242 4242 4242 4242'), { approved: true, brand: 'Visa', last4: '4242' });
  assert.deepStrictEqual(simulatePayment('4000-0000-0000-0002'), { approved: false, brand: 'Visa', last4: '0002' });
});
