# server/models/

One Mongoose model per MongoDB collection. The fields follow the database schema the team agreed on.

**Naming:** PascalCase and singular, for example `User.js`, `Product.js`, `Order.js`.

| Model | Collection | Notes |
|---|---|---|
| `User.js` | users | Unique email, role `customer` / `admin`, `passwordHash` hidden (`select: false` + removed from JSON) |
| `Category.js` | categories | Top-level categories have `parent: null`; subcategories point to their parent, up to three levels (Clothing › Women › Dresses). Unique `slug`, `themeColor` |
| `Brand.js` | brands | Fictitious brands, unique name |
| `Tag.js` | tags | New Arrival, Best Seller, Sale |
| `Product.js` | products | Price in cents, optional `salePrice` lower than `price`, embedded `variants` with their own `stock`, unique SKU, `images` + optional `colorImages` (photos per colour), `currentPrice` (sale price or price, set automatically, used to filter and sort) |
| `Coupon.js` | coupons | `percent` or `fixed` discount, minimum subtotal, expiry, usage limit |
| `Cart.js` | carts | One per user; only product, variant and quantity (prices are always read from the products) |
| `Order.js` | orders | Copy of the items at the price paid, pickup/delivery, totals in cents, card brand + last 4, `status` and `statusHistory` |
| `Transaction.js` | transactions | One record per simulated payment, approved or declined (brand + last 4 only) |
| `InventoryAdjustment.js` | inventoryadjustments | Log of every manual stock change: change, stock after, reason, note, admin |
| `Rating.js` | ratings | One customer's 1–5 stars for one product; unique (product, user) = one rating per customer per product. The product keeps `ratingAvg` and `ratingCount` up to date |
| `Photo.js` | photos | Photos uploaded in the admin panel (JPG, PNG or WebP, at most 1 MB), saved in the database because Render erases uploaded files on restart. Shown at `/api/photos/<id>` |
| `Counter.js` | counters | `nextOrderNumber()` gives ORD-10001, ORD-10002… with an atomic `$inc` |

Tests: `models.test.js` checks the validation rules with `validate()`, without a database (`npm test`).

```js
// Example of a small model
const mongoose = require('mongoose');

const brandSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true } // adds createdAt and updatedAt
);

module.exports = mongoose.model('Brand', brandSchema);
```

**Rules**
- Put validation in the schema (`required`, `min`, `enum`, `unique`, `match`) so bad data cannot be saved.
- Money fields are whole numbers in cents.
- Never return `passwordHash` to the browser.
- Models only describe data. Business logic goes in controllers or services.
