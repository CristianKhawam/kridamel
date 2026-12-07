# server/services/

Reusable logic that is not tied to a single endpoint. Controllers call services; services never use `req` or `res`.

**Files**

| File | Does |
|---|---|
| `pricing.js` ✔ | Coupon rules, discount, delivery fee ($9.99, free from $75), 5% GST and total, all in cents. Tested in `pricing.test.js` |
| `cart.js` ✔ | `buildCart(userId, method)`: reads the cart with today's prices and stock from the database (used by the cart API and checkout) |
| `email.js` ✔ | Sends emails with `fetch` to the Brevo HTTP API (`EMAIL_API_KEY`, `EMAIL_FROM`). Skips the demo `@example.com` addresses (they would bounce). `sendEmailInBackground()` never fails the request: errors are only logged. Email templates live here too |
| `payment.js` ✔ | Simulated payment: card checks (Luhn, MM/YY, CVV); `4242…` approved, `4000 0000 0000 0002` declined; returns only brand + last 4 |
| `orderStatus.js` ✔ | Allowed status changes (`allowedNextStatuses`) and `cancelOrder()` (puts the stock back in a transaction). Tested in `orderStatus.test.js` |
| `validation.js` ✔ | Shared checks, e.g. `addressProblems(address)` for Canadian addresses |

```js
const { calculateTotals } = require('../services/pricing');
calculateTotals({ subtotal: 10000, coupon, method: 'delivery' });
// → { subtotal, discount, shipping, tax, total }  (all in cents)
```

**Rules**
- Pure functions where possible (input in, result out), so they are easy to test.
- The email API key comes from `process.env.EMAIL_API_KEY`. If an email fails, log it and keep the order.
