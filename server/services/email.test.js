// Run with: npm test   (no email is sent: these only check the content)
const test = require('node:test');
const assert = require('node:assert');
const { escapeHtml, passwordResetEmail, orderConfirmationEmail, sendEmail } = require('./email');

test('emails to the demo @example.com accounts are skipped (they would bounce)', async () => {
  assert.strictEqual(await sendEmail({ to: 'spongebob@example.com', subject: 'Test', text: 'x', html: 'x' }), false);
});

test('names are escaped in the HTML, so they cannot inject markup', () => {
  assert.strictEqual(escapeHtml('<b>Ash & "Pikachu"</b>'), '&lt;b&gt;Ash &amp; &quot;Pikachu&quot;&lt;/b&gt;');
});

test('the reset email goes to the user and contains the link', () => {
  const link = 'http://localhost:3000/customer/reset-password.html?token=abc';
  const email = passwordResetEmail({ name: '<Naruto>', email: 'naruto@example.com' }, link);
  assert.strictEqual(email.to, 'naruto@example.com');
  assert.ok(email.text.includes(link));
  assert.ok(email.html.includes('&lt;Naruto&gt;'));
  assert.ok(!email.html.includes('<Naruto>'));
});

test('the order email has the number, items, totals and pickup details', () => {
  const order = {
    orderNumber: 'ORD-10001',
    items: [{ name: 'Wool Toque', variantLabel: 'Red', quantity: 2, lineTotal: 3998 }],
    subtotal: 3998, discount: 0, shipping: 0, tax: 200, total: 4198,
    fulfillment: { method: 'pickup', pickupLocation: 'KRIDAMEL Store, 123 Demo Ave SW, Calgary AB' },
    payment: { brand: 'Visa', last4: '4242' },
  };
  const email = orderConfirmationEmail(order, { name: 'Ash', email: 'ash@example.com' });
  assert.strictEqual(email.subject, 'Order ORD-10001 confirmed');
  for (const piece of ['ORD-10001', 'Wool Toque (Red) x 2: $39.98', 'Total: $41.98', 'Pickup at KRIDAMEL Store']) {
    assert.ok(email.text.includes(piece), piece);
  }
});
