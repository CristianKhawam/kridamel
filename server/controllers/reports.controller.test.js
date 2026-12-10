// Run with: npm test
// Tests how the report dates are read (no database needed).
const test = require('node:test');
const assert = require('node:assert');
const { reportRange } = require('./reports.controller');

test('default: the last 30 days in Calgary, today included', () => {
  // 2026-12-01 05:00 UTC is still November 30 in Calgary.
  const r = reportRange({}, new Date('2026-12-01T05:00:00Z'));
  assert.deepStrictEqual(r, { details: [], from: '2026-11-01', to: '2026-11-30' });
});

test('dates from the form are used as they are', () => {
  assert.deepStrictEqual(reportRange({ from: '2026-11-01', to: '2026-11-15' }).details, []);
});

test('wrong dates are reported', () => {
  assert.deepStrictEqual(reportRange({ from: '01/11/2026', to: '2026-11-15' }).details, [{ field: 'from', message: 'must be a date (YYYY-MM-DD)' }]);
  assert.deepStrictEqual(reportRange({ from: '2026-11-20', to: '2026-11-15' }).details, [{ field: 'from', message: 'must be on or before the "to" date' }]);
});
