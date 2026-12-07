// Run with: npm test   (no email is sent: these only check the content)
const test = require('node:test');
const assert = require('node:assert');
const { escapeHtml, passwordResetEmail, sendEmail } = require('./email');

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
