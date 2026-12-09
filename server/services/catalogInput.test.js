// Run with: npm test
// Tests the category, brand, tag and coupon checks (no database needed).
const test = require('node:test');
const assert = require('node:assert');
const { categoryInput, brandInput, tagInput, couponInput } = require('./catalogInput');

test('category: slug from the name, colour in lowercase, no parent = top-level', () => {
  const { details, data } = categoryInput({ name: 'Winter Sale', themeColor: '#1F6FEB', bannerImageUrl: '/images/sports.svg' });
  assert.deepStrictEqual(details, []);
  assert.strictEqual(data.slug, 'winter-sale');
  assert.strictEqual(data.themeColor, '#1f6feb');
  assert.strictEqual(data.parent, null);
  assert.strictEqual(data.isActive, true);
});

test('category: bad colour, bad parent and unsafe image are reported', () => {
  const { details } = categoryInput({ name: 'X', themeColor: 'blue', parent: 'abc', cardImageUrl: 'javascript:alert(1)' });
  assert.deepStrictEqual(details.map((d) => d.field).sort(), ['cardImageUrl', 'parent', 'themeColor']);
});

test('brand and tag need a name', () => {
  assert.deepStrictEqual(brandInput({ name: ' ' }).details.map((d) => d.field), ['name']);
  assert.strictEqual(tagInput({ name: 'Back to School' }).data.slug, 'back-to-school');
});

test('coupon: code in capitals, percent between 1 and 100, end of the last day', () => {
  const { details, data } = couponInput({ code: 'winter25', type: 'percent', value: 25, expiresAt: '2026-12-31' });
  assert.deepStrictEqual(details, []);
  assert.strictEqual(data.code, 'WINTER25');
  assert.strictEqual(data.expiresAt.toISOString(), '2027-01-01T06:59:59.999Z'); // Dec 31, 23:59 in Calgary
  assert.deepStrictEqual(couponInput({ code: 'BIG', type: 'percent', value: 150 }).details.map((d) => d.field), ['value']);
});
