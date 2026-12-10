// Run with: npm test
// Tests the photo checks that need no database.
const test = require('node:test');
const assert = require('node:assert');
const { imageType, listProjectImages } = require('./photos.controller');

const padded = (start) => Buffer.concat([Buffer.from(start), Buffer.alloc(12)]);

test('the image type comes from the first bytes, not from the file name', () => {
  assert.strictEqual(imageType(padded([0xff, 0xd8, 0xff, 0xe0])), 'image/jpeg');
  assert.strictEqual(imageType(padded([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'image/png');
  assert.strictEqual(imageType(Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1')), 'image/webp');
});

test('anything else is refused: text, HTML, SVG, an empty or missing body', () => {
  assert.strictEqual(imageType(Buffer.from('<svg onload="alert(1)"></svg>')), null);
  assert.strictEqual(imageType(Buffer.from('hello, this is not an image')), null);
  assert.strictEqual(imageType(Buffer.alloc(0)), null);
  assert.strictEqual(imageType({}), null); // what express.raw() leaves when the body is not an image
});

test('the library lists the project images with web paths and no WebP copies', () => {
  const images = listProjectImages();
  assert.ok(images.includes('/images/logo.png'));
  assert.ok(images.some((url) => /^\/images\/products\/[a-z0-9-]+\/[a-z0-9-]+-1\.jpg$/.test(url)));
  assert.ok(images.every((url) => !url.endsWith('.webp') && !url.includes('\\')));
});
