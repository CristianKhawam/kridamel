// Run with: npm test
// Tests the product form checks (no database needed).
const test = require('node:test');
const assert = require('node:assert');
const { productInput } = require('./productInput');

const ID = '64b7f0c2a1b2c3d4e5f60718'; // any valid id
const valid = () => ({
  name: 'Trail Socks',
  category: ID,
  brand: ID,
  price: 1999,
  images: ['/images/products/sports.jpg'],
  variants: [{ sku: 'tsk-m', size: 'M', stock: 10 }, { sku: 'TSK-L', size: 'L' }],
});

test('a valid product: slug made from the name, SKUs in capitals, defaults filled', () => {
  const { details, data } = productInput(valid());
  assert.deepStrictEqual(details, []);
  assert.strictEqual(data.slug, 'trail-socks');
  assert.deepStrictEqual(data.variants.map((v) => v.sku), ['TSK-M', 'TSK-L']);
  assert.strictEqual(data.variants[1].stock, 0);
  assert.strictEqual(data.variants[1].lowStockThreshold, 5);
  assert.strictEqual(data.isActive, true);
});

test('the sale price must be lower than the price', () => {
  const { details } = productInput({ ...valid(), salePrice: 1999 });
  assert.deepStrictEqual(details, [{ field: 'salePrice', message: 'must be lower than the regular price' }]);
});

test('a SKU cannot be repeated inside the product', () => {
  const { details } = productInput({ ...valid(), variants: [{ sku: 'A-1' }, { sku: 'a-1' }] });
  assert.deepStrictEqual(details, [{ field: 'variants.1.sku', message: 'is repeated in this product' }]);
});

test('missing or unsafe values are reported, not ignored', () => {
  const { details } = productInput({ name: '', price: 0, images: ['javascript:alert(1)'], variants: [] });
  const fields = details.map((d) => d.field).sort();
  assert.deepStrictEqual(fields, ['brand', 'category', 'images', 'name', 'price', 'slug', 'variants']);
});
