// Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const errorHandler = require('./errorHandler');

// Minimal stand-in for Express's res object that records what was sent.
function fakeRes() {
  return {
    headersSent: false,
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; },
  };
}

test('unexpected error returns 500 without leaking details', (t) => {
  t.mock.method(console, 'error', () => {}); // keep test output clean
  const res = fakeRes();
  errorHandler(new Error('secret database password in message'), {}, res, () => {});
  assert.strictEqual(res.statusCode, 500);
  assert.deepStrictEqual(res.body, { error: 'Internal server error' });
});

test('invalid JSON body returns 400', () => {
  const res = fakeRes();
  errorHandler(Object.assign(new SyntaxError('Unexpected token'), { type: 'entity.parse.failed', status: 400 }), {}, res, () => {});
  assert.strictEqual(res.statusCode, 400);
  assert.deepStrictEqual(res.body, { error: 'Invalid JSON in request body' });
});

test('Mongoose validation errors become 400 with details per field', () => {
  const res = fakeRes();
  const err = { name: 'ValidationError', errors: { price: { path: 'price', message: 'must be a whole number' } } };
  errorHandler(err, {}, res, () => {});
  assert.strictEqual(res.statusCode, 400);
  assert.deepStrictEqual(res.body.details, [{ field: 'price', message: 'must be a whole number' }]);
});

test('a bad id becomes 400 and a duplicate becomes 409', () => {
  const castRes = fakeRes();
  errorHandler({ name: 'CastError', path: '_id' }, {}, castRes, () => {});
  assert.strictEqual(castRes.statusCode, 400);

  const dupRes = fakeRes();
  errorHandler({ code: 11000, keyValue: { email: 'ash@example.com' } }, {}, dupRes, () => {});
  assert.strictEqual(dupRes.statusCode, 409);
  assert.strictEqual(dupRes.body.error, 'This email already exists');
});

test('expected error keeps its status and message', () => {
  const res = fakeRes();
  errorHandler(Object.assign(new Error('Product not found'), { status: 404 }), {}, res, () => {});
  assert.strictEqual(res.statusCode, 404);
  assert.deepStrictEqual(res.body, { error: 'Product not found' });
});
