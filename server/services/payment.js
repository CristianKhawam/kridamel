// SIMULATED payment. No money moves and no card data leaves the server.
// Test cards: 4242 4242 4242 4242 → approved, 4000 0000 0000 0002 → declined.
// Any other well-formed card number (valid Luhn checksum) is approved.

const DECLINED_TEST_CARD = '4000000000000002';

const digitsOnly = (value) => String(value ?? '').replace(/[\s-]/g, '');

// The Luhn checksum that real card numbers pass (catches most typos).
function luhnValid(number) {
  let sum = 0;
  for (let i = 0; i < number.length; i++) {
    let digit = Number(number[number.length - 1 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

function cardBrand(number) {
  if (/^4/.test(number)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(number)) return 'Mastercard';
  if (/^3[47]/.test(number)) return 'American Express';
  return 'Card';
}

// Checks the form fields. Returns a list of { field, message } (empty = valid).
function validateCard({ cardNumber, expiry, cvv } = {}, now = new Date()) {
  const details = [];
  const number = digitsOnly(cardNumber);
  if (!/^\d{13,19}$/.test(number) || !luhnValid(number)) {
    details.push({ field: 'payment.cardNumber', message: 'is not a valid card number' });
  }
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(String(expiry ?? '').trim());
  if (!match) {
    details.push({ field: 'payment.expiry', message: 'must look like MM/YY' });
  } else {
    const endOfMonth = new Date(2000 + Number(match[2]), Number(match[1]), 1); // first day of the NEXT month
    if (endOfMonth <= now) details.push({ field: 'payment.expiry', message: 'this card has expired' });
  }
  if (!/^\d{3,4}$/.test(String(cvv ?? ''))) {
    details.push({ field: 'payment.cvv', message: 'must be 3 or 4 digits' });
  }
  return details;
}

// Decides the result. Only the brand and the last 4 digits are returned (and later stored).
function simulatePayment(cardNumber) {
  const number = digitsOnly(cardNumber);
  return { approved: number !== DECLINED_TEST_CARD, brand: cardBrand(number), last4: number.slice(-4) };
}

module.exports = { validateCard, simulatePayment, luhnValid };
