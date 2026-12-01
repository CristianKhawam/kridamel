// Run with: npm test
const test = require('node:test');
const assert = require('node:assert');
const { requireRole, isOwnerOrAdmin } = require('./requireRole');

function run(user) {
  const req = { user };
  const res = { statusCode: 200, status(code) { this.statusCode = code; return this; }, json() { return this; } };
  let passed = false;
  requireRole('admin')(req, res, () => { passed = true; });
  return { passed, status: res.statusCode };
}

test('admin passes, customer gets 403', () => {
  assert.deepStrictEqual(run({ role: 'admin' }), { passed: true, status: 200 });
  assert.deepStrictEqual(run({ role: 'customer' }), { passed: false, status: 403 });
});

test('no user at all gets 403 (requireAuth normally answers 401 before this)', () => {
  assert.strictEqual(run(undefined).status, 403);
});

test('owner or admin can access a record, another customer cannot', () => {
  const owner = { _id: 'u1', role: 'customer' };
  assert.strictEqual(isOwnerOrAdmin(owner, 'u1'), true);
  assert.strictEqual(isOwnerOrAdmin({ _id: 'u2', role: 'customer' }, 'u1'), false);
  assert.strictEqual(isOwnerOrAdmin({ _id: 'a1', role: 'admin' }, 'u1'), true);
});
