# KRIDAMEL – Test plan and results

How we checked that the store works: what we tried, what should happen, and what happened.
Three kinds of flows, as the project asks: **success** (things that must work), **failure** (wrong input is refused with a clear message) and **unauthorized** (people can't reach what is not theirs).

- **Where:** the live site https://kridamel.onrender.com (and `http://localhost:3000` while developing).
- **Accounts:** `admin@example.com` / `Admin123!`, `spongebob@example.com` and `ash.ketchum@example.com` / `Customer123!` (created by `npm run seed`).
- **Test cards (simulated, no real payment):** `4242 4242 4242 4242` approved, `4000 0000 0000 0002` declined; any future expiry, any 3-digit CVV.
- **Calling the API by hand:** browser console (F12 → Console) on the site, with `await api('/api/…')`.
- **Result column:** ✅ worked as expected · ❌ did not (with a note) · ⏳ still to check on the live site.

**Tested on:** 2026-12-10 · **by:** the KRIDAMEL team · Chrome (desktop and 375 px wide), on `localhost` with the code of `main` (the same code as the live site) and a freshly seeded local database. Emails are switched off locally, so the email parts are marked ⏳ for the live site.

## 1. Automated tests

`npm test` runs Node's built-in test runner on every `*.test.js` file. They test the pure logic without a database: prices and GST, coupons, card checks, order statuses, input checks, report dates, the error handler, the role check, the seed photos and SKUs, and the uploaded-photo check.

| Command | Expected | Result |
|---|---|---|
| `npm test` | `fail 0` | ✅ 64 tests, 64 pass |

## 2. Success flows

| # | Flow | How | Expected | Result |
|---|---|---|---|---|
| S1 | Browse | Home → *Clothing* → *Women* → *Dresses* | Categories, featured products and best sellers load; each level lists its products and has a link back ("← Women") || ✅ Clothing 41 products with Men / Women; Women 4 subcategories; Dresses 5 |
| S2 | Filter and sort | On a category: brand, *$25–$50* chip, *In stock only*, sort by price, *Per page* 8, page 2 | Only matching products; the Brand list only has brands of that category; page numbers work; the filters stay in the URL after a refresh || ✅ Sports, $25–$50, in stock, price low→high, 8 per page: page 2 of 2; 4 brands of Sports only |
| S3 | Product page | Open *Hooded A-Line Wool Coat*, click photo 3, then *Brown* | First size/colour in stock already chosen; the photos change to the brown ones and stay on photo 3 || ✅ Photo 3 of Light Gray → Brown shows photo 3 of Brown |
| S4 | Register | *Register* with a demo profile | "Welcome to KRIDAMEL, …!" for 3 seconds, then the store home || ✅ |
| S5 | Log in / out | Log in as SpongeBob, then *Log out* | "Welcome back, SpongeBob!" then home; after log out the header shows *Log in* || ✅ |
| S6 | Cart | Add 2 hoodies of different colours, change the quantity, apply `WELCOME10` | Each line shows the photo of its colour; header shows "Cart (n)"; 10% discount; GST is 5% of the discounted subtotal || ✅ Black and Orange lines with their own photos; $134.97 − $13.50, GST $6.07 |
| S7 | Checkout – pickup | Checkout → Pickup → card `4242…` | Confirmation page with `ORD-1xxxx`; cart empty; stock goes down; confirmation email (real inbox only) || ✅ ORD-10001, stock 6 → 4, cart empty · ⏳ email on the live site |
| S8 | Checkout – delivery | Same with Delivery under $75 | $9.99 delivery fee added (free from $75) || ✅ $19.99 order + $9.99 delivery |
| S9 | My orders | *Orders* → open the order | Items, variant, totals and status timeline || ✅ |
| S10 | Cancel | Cancel a *Confirmed* order | Status *Cancelled*; stock goes back up || ✅ stock 17 → 18 |
| S11 | Rate | Admin marks an order *Completed*; the customer rates the product | Stars saved; product page shows the new average || ✅ average and count updated |
| S12 | Forgot password | *Forgot password* with your real email → open the link → new password | Email arrives; log in with the new password works || ⏳ needs a real inbox on the live site (a wrong link is refused: F11) |
| S13 | Admin orders | Admin: *Orders* → Processing → Ready for pickup → Completed | Each change in the history with who and when; "Ready for pickup" email || ✅ 3 changes, 5 history entries · ⏳ email on the live site |
| S14 | Admin inventory | *Inventory* → +10 "Restock" | New stock shown; the adjustment appears in the history || ✅ |
| S15 | Admin products | *Products* → *New product* with 2 variants → save, then edit the price | Product appears in the store with the new price || ✅ with an uploaded photo; new price $24.99 in the store |
| S16 | Admin catalog | Create a category, a brand, a tag and a coupon | Each one appears in its list (and the category in the store menu) || ✅ new category in the store menu |
| S17 | Reports | *Reports* with the last 30 days → *Print* | Totals, sales by day, best sellers and by category; clean printout || ✅ totals, by day, best sellers, by category, inventory |
| S18 | Phone and keyboard | 375 px wide; then only the Tab key | Nothing cut off or scrolling sideways; *Skip to content* appears; a focus ring is always visible || ✅ 8 store and admin pages at 375 px, no sideways scroll; skip link on every page |
| S19 | Admin photos | *Products* → edit one → *Upload photo* (a JPG), and *Photo library* → pick one → save | The uploaded photo shows in the store; the library adds the picked URL || ✅ PNG uploaded and shown at `/api/photos/<id>` |

## 3. Failure flows

| # | Flow | How | Expected | Result |
|---|---|---|---|---|
| F1 | Wrong password | Log in with a wrong password | 401 "Invalid email or password" (same message for an unknown email) || ✅ |
| F2 | Register again | Register with an email that already exists | 409, message next to the email field || ✅ |
| F3 | Bad form | Register with a short password and a bad email | 400 with a message under each field || ✅ name, email and password |
| F4 | Above stock | Add more units than in stock | 409 "Only N left in stock" || ✅ "Only 18 left in stock" |
| F5 | Bad coupon | `SAVE5` with a subtotal under $50; then `NOPE` | 400 "needs a subtotal of at least $50.00"; 400 "This coupon does not exist" || ✅ |
| F6 | Declined card | Checkout with `4000 0000 0000 0002` | 402 "Payment declined" under *Card number* (the field gets the focus); no order, stock unchanged || ✅ message under *Card number*, focus there; stock unchanged |
| F7 | Delivery without address | Delivery with an empty address | 400 for each missing part || ✅ line1, city, province, postal code |
| F8 | Cancel twice | Cancel the same order again | 409, the order can no longer be cancelled || ✅ |
| F9 | Wrong status jump | Admin: Confirmed → Completed | 409, not an allowed change || ✅ |
| F10 | Stock below 0 | Admin: −50 on a variant with less stock | 409, stock never below 0 || ✅ "Stock cannot go below 0" |
| F11 | Used reset link | Open the same password-reset link again | 400 "invalid, already used or expired" || ✅ |
| F12 | Duplicate SKU / name | Admin: product with an existing SKU; brand with an existing name | 409 with the reason || ✅ |
| F13 | Rate twice / without buying | Rate the same product again; rate one never bought | 409; 403 || ✅ 409; 403 |
| F14 | Broken input | `await api('/api/cart/items', { method: 'POST', body: [] })` and a bad id `/api/orders/123` | 400 with `{ error, details }` || ✅ |
| F15 | Price filter | Min $500 and max $10 | The filter swaps them and shows the real price range || ✅ becomes $19–$500 (the real cheapest price) |
| F16 | Not a photo | Admin: upload a `.txt` file renamed to `.jpg` | 400 "Choose a JPG, PNG or WebP image" || ✅ |
| F17 | Fourth category level | Admin: a category inside *Clothing › Women › Dresses* (by API) | 400, at most three levels || ✅ "three levels deep" |

## 4. Unauthorized flows

| # | Flow | How | Expected | Result |
|---|---|---|---|---|
| U1 | Visitor and the cart | Logged out: *Add to cart* | Sent to log in, then back to the product || ✅ back to the product after log in |
| U2 | Visitor and the API | Logged out: `await api('/api/cart')`, `/api/orders/mine` | 401 || ✅ 401, 401 |
| U3 | Customer on admin pages | As SpongeBob open `/admin/` | Sent back to the store (the page guard) || ✅ |
| U4 | Customer on the admin API | As SpongeBob: `await api('/api/admin/stats')` and `/api/admin/photos` | 403 || ✅ 403, 403 |
| U5 | Someone else's order | As Ash, open SpongeBob's order id | 403 || ✅ |
| U6 | Fake price or owner | Add to cart with `price: 1`; order with `user` and `total` in the body | Ignored: database prices and your own user are used || ✅ real price $19.99 used |
| U7 | Unsafe redirect | Log in with `?next=//evil.example` | Goes to the store home, not to the other site || ✅ store home |
| U8 | Cookie | DevTools → Application → Cookies | The login cookie is `HttpOnly` (and `Secure` on the live site) || ✅ HttpOnly, SameSite=Lax · ⏳ `Secure` on the live site |

## Problems found and fixed

| Problem | Fix |
|---|---|
| The declined-card message appeared at the bottom of the page, far from the card | Shown under *Card number*, which gets the focus (#66) |
| The Brand list showed brands from other categories | The products API returns the brands with stock in this category (#66) |
| Changing the colour on a product went back to photo 1 | The gallery keeps the same photo number (#66) |
| Editing the photos of a demo product did not change the product page | A changed photo list replaces the photos per colour (#66) |
| Photos pasted as URLs only; files saved on Render are erased | Upload from the computer, saved in MongoDB, plus a photo library (#66) |
