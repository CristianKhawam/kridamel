// Run with: npm test
// Checks the demo catalog without a database: every photo the seed will point to exists,
// and every SKU is unique and passes the same rule the admin form uses.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const data = require('./data');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''); // same as seed.js

test('every colour of every product has its photos (jpg + webp)', () => {
  const missing = [];
  for (const [name, , , , , , , , , variants, photoCount] of data.products) {
    const colors = [...new Set(variants.map((v) => v.attributes.color || 'main'))];
    for (const color of colors) {
      for (let n = 1; n <= photoCount; n++) {
        for (const ext of ['jpg', 'webp']) {
          const file = path.join(PUBLIC, 'images', 'products', slugify(name), `${slugify(color)}-${n}.${ext}`);
          if (!fs.existsSync(file)) missing.push(path.relative(PUBLIC, file));
        }
      }
    }
  }
  assert.deepStrictEqual(missing, []);
});

test('SKUs are unique and valid', () => {
  const skus = data.products.flatMap((p) => p[9].map((v) => v.sku));
  assert.strictEqual(new Set(skus).size, skus.length);
  for (const sku of skus) assert.match(sku, /^[A-Z0-9][A-Z0-9-]{1,39}$/); // SKU_PATTERN in productInput.js
});
