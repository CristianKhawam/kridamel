# KRIDAMEL – Department Store E-Commerce Platform

**SODV1251 – Web Programming Basics and Node.js · Final Group Project · Fall 2026**

**Live site:** https://kridamel.onrender.com · **Admin panel:** https://kridamel.onrender.com/admin/ · **Version:** 1.0

A full-stack department store for the Canadian market (English, CAD). Customers browse a catalog of clothing, electronics and sports products, choose variants (size and colour), manage a cart and place simulated orders for pickup or delivery. Administrators manage the catalog, inventory, orders and sales reports from a separate panel.

The instructor approved this project as an adaptation of **Option 1 (restaurant / point of sale)**. It keeps the same responsibilities: a customer interface, a merchant/admin interface, inventory, orders, reports, authentication, authorization and automated emails.

Store name: **KRIDAMEL** · *Your World. Your Store.* The name blends the team's names: **Cri**stian **K**hawam (KRI), **D**im**a** Hadla (DA) and Arnaud Ar**mel** (MEL).

> **School project.** KRIDAMEL is not a real store: products, brands, prices and customers are fictitious, and no real payments are made. A notice at the top of every page says so.

## Team

| Member | GitHub |
|---|---|
| Cristian Khawam | [@CristianKhawam](https://github.com/CristianKhawam) |
| Dima Hadla | [@dima-hadla](https://github.com/dima-hadla) |
| Arnaud Armel | [@ArnaudArmel](https://github.com/ArnaudArmel) |

Who uploaded each issue is in the repo's merged pull requests. Every member reviews pull requests and can explain a request end to end (browser → API → database → browser).

## Features

The KRIDAMEL logo is in the header of both apps, and its "K" is the browser tab icon.

**Customer store** (`/customer/`)
- Home page with categories, featured products and best sellers.
- 106 demo products from our product PDFs; Clothing is split into Men and Women (Clothing › Women › Dresses).
- Category pages with subcategories, a brand filter with only the brands of that category in stock, price filter limited to the real prices plus quick ranges, in-stock filter, sorting, products per page (24 by default) and page numbers. Filters stay in the URL.
- Product page with variants (size / colour, the first one in stock already selected), stock per variant, average rating, and the photos of the chosen colour (WebP with a JPG fallback).
- Register (with fictitious demo profiles), log in with a welcome message, log out, forgot / reset password by email.
- Cart with server-side totals: coupons, 5% GST, delivery fee ($9.99, free from $75) or free pickup.
- Checkout with a simulated card payment (errors next to the field, the expiry "/" added by itself), order confirmation page and email.
- My orders: status timeline, cancel (Pending / Confirmed only, stock goes back), rate products from completed orders.

**Admin panel** (`/admin/`, admins only)
- Dashboard: products, customers, low stock, open orders, sales of the last 30 days.
- Products: create, edit, activate / deactivate, variants with SKUs, images, tags, sale prices.
- Photos: upload from the computer (saved in MongoDB, JPG / PNG / WebP up to 1 MB) or pick one from the photo library, for products, categories and brands.
- Categories (up to three levels, theme colour, card and banner images), brands, tags and coupons.
- Orders: filters, status changes with history, "Ready for pickup" email.
- Inventory: stock per variant, adjustments with a reason, never below 0.
- Reports: sales by day, best sellers, sales by category, inventory summary, filtered by dates, printable.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, vanilla JavaScript (responsive, no framework) |
| Backend | Node.js + Express, custom REST API |
| Database | MongoDB Atlas (Mongoose) |
| Auth | bcrypt password hashing, JWT in an httpOnly cookie, role-based access (customer / admin) |
| Email | Brevo HTTP email API |
| Deployment | Render (web service) + MongoDB Atlas (database) |
| Tests | Node's built-in test runner (`node --test`) |

## Project structure

Every folder has its own `README.md` that explains what goes there, how to name files, and an example.

```
.
├── server/                  # Backend (see server/README.md for how a request flows)
│   ├── server.js            # Express app entry point: middleware and route mounting
│   ├── config/              # DB connection
│   ├── models/              # Mongoose models: User, Product, Order, Rating …
│   ├── routes/              # URL → controller: products.routes.js …
│   ├── controllers/         # Endpoint logic: products.controller.js …
│   ├── middleware/          # requireAuth, requireRole, requireBody, error handler
│   ├── services/            # Email, simulated payment, pricing/tax, input checks
│   └── seed/                # Demo data script
├── public/                  # Frontend (see public/README.md)
│   ├── css/base.css         # Styles used by both apps (and the demo-store notice)
│   ├── js/                  # api.js and helpers used by both apps
│   ├── images/              # logo.png, category drawings; products/<product>/<colour>-<n>.jpg AND .webp
│   ├── customer/            # The store
│   └── admin/               # The admin panel
├── docs/testing.md          # Success, failure and unauthorized test flows with results
├── .github/                 # Pull request template
├── .env.example             # Environment variable names (no values)
└── package.json
```

## Run it locally

Requirements: Node.js 20.19 or newer, and a MongoDB Atlas connection string (your IP must be allowed in Atlas → *Network Access*).

```bash
git clone https://github.com/CristianKhawam/kridamel.git
cd kridamel
npm install
cp .env.example .env   # then fill in the values (see below)
npm run seed           # fills the database with demo data (deletes what is there!)
npm run dev            # http://localhost:3000
```

The store runs at `http://localhost:3000` and the admin panel at `http://localhost:3000/admin/`.

| Command | Use it for |
|---|---|
| `npm run dev` | Working on the project. **nodemon** restarts the server when a file in `server/` changes. Changes in `public/` only need a browser refresh. |
| `npm start` | Running it like production (Render uses this). |
| `npm run seed` | Deletes ALL the data and loads the demo data again (shared database: warn the team first). |
| `npm test` | Runs the automated tests (`*.test.js` files). |

Always open the pages through `http://localhost:3000`, not by opening the HTML file.

### Environment variables

Names only: the values are secret and live in `.env` (ignored by Git) and in Render's *Environment* tab.

| Name | Purpose |
|---|---|
| `PORT` | Server port (Render sets it automatically) |
| `NODE_ENV` | `development` or `production` (production = secure cookies) |
| `MONGODB_URI` | MongoDB Atlas connection string, with the database name `kridamel` |
| `JWT_SECRET` | Long random text used to sign the login cookie |
| `APP_BASE_URL` | Start of the links inside emails (`http://localhost:3000` or the Render URL) |
| `EMAIL_API_KEY` | Brevo API key (send transactional emails only) |
| `EMAIL_FROM` | Sender address verified in Brevo |

Without `EMAIL_API_KEY` the app still works: emails are skipped and written in the terminal. Emails to `@example.com` addresses are always skipped (they do not exist).

## Demo accounts

Created by `npm run seed`. All data is fictitious (cartoon characters, `example.com` emails).

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Admin123!` |
| Customer | `spongebob@example.com` | `Customer123!` |
| Customer | `ash.ketchum@example.com` | `Customer123!` |

- Coupons: `WELCOME10` (10% off) and `SAVE5` ($5 off orders over $50).
- Test cards (simulated, no real payment): `4242 4242 4242 4242` is approved, `4000 0000 0000 0002` is declined. Any future expiry date and any 3-digit CVV.
- To receive real emails, register with your own email address.

## API overview

All responses are JSON. Errors always look like `{ "error": "message", "details": [{ "field", "message" }] }`. Prices are in cents (`2499` = $24.99).

| Method and path | Who | What it does |
|---|---|---|
| `GET /api/health` | Public | Server and database status |
| `GET /api/categories`, `GET /api/categories/:slug` | Public | Category tree, one category with its subcategories |
| `GET /api/brands` | Public | Active brands |
| `GET /api/products` | Public | Catalog with filters `category, q, brand, tag, minPrice, maxPrice, size, color, inStock, featured, sort, page, limit`; also returns `priceRange` and the `brands` with stock |
| `GET /api/products/:slug` | Public | One product with variants and stock |
| `POST /api/products/:id/rating`, `GET /api/products/ratings/mine` | Customer | Rate a product from a completed order (once); my ratings |
| `POST /api/auth/register`, `/login`, `/logout` | Public | Account and session (httpOnly cookie) |
| `GET /api/auth/me` | Logged in | The logged-in user |
| `GET /api/auth/demo-profiles` | Public | Fictitious profiles for the register form |
| `POST /api/auth/forgot-password`, `/reset-password` | Public | Password reset by email (link valid 30 minutes, used once) |
| `GET /api/cart`, `POST /api/cart/items`, `PATCH`/`DELETE /api/cart/items/:id` | Customer | Cart with totals calculated on the server |
| `POST`/`DELETE /api/cart/coupon` | Customer | Apply or remove a coupon |
| `POST /api/orders` | Customer | Place an order (simulated payment, stock taken in a transaction) |
| `GET /api/orders/mine`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel` | Owner | My orders, one order (owner or admin), cancel |
| `GET /api/admin/stats`, `GET /api/admin/reports` | Admin | Dashboard numbers, sales reports by date |
| `GET`/`POST /api/admin/products`, `GET`/`PUT /api/admin/products/:id` | Admin | Product management |
| `/api/admin/categories`, `/brands`, `/tags`, `/coupons` (`GET`, `POST`, `PUT /:id`; `DELETE` unused tags) | Admin | Catalog management |
| `GET /api/admin/orders`, `GET /api/admin/orders/:id`, `PATCH /api/admin/orders/:id/status` | Admin | Order management |
| `GET /api/admin/inventory`, `GET`/`POST /api/admin/inventory/adjustments` | Admin | Stock per variant and adjustments |
| `GET`/`POST /api/admin/photos` | Admin | Photo library; upload a photo (the body is the image) |
| `GET /api/photos/:id` | Public | An uploaded photo |

Visitors get `401` on routes that need a login; customers get `403` on admin routes and on other customers' orders.

## Testing

- `npm test` runs the automated tests (no database needed).
- [`docs/testing.md`](docs/testing.md) lists the success, failure and unauthorized flows of the demo, with their results.

## Deployment

**Live URL:** https://kridamel.onrender.com

Hosted on **Render** (web service, free plan) with the database on **MongoDB Atlas**.

| Render setting | Value |
|---|---|
| Runtime | Node |
| Branch | `main` |
| Build command | `npm install` |
| Start command | `npm start` |
| Health check path | `/api/health` |
| Environment variables | `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `APP_BASE_URL`, `EMAIL_API_KEY`, `EMAIL_FROM` (typed in Render's *Environment* tab, never in the code) |

- **Publishing a new version:** the service is connected by its public repository URL, so it does not deploy by itself. After merging to `main`, open the service on Render and click **Manual Deploy → Deploy latest commit**.
- **Database access:** Atlas *Network Access* must allow Render's outbound IP ranges (Render → service → *Connect* → *Outbound*) and the IP address of every computer that runs the app. A new computer or network needs its IPv4 added there.
- The free plan sleeps after about 15 minutes without visits; the first request after that takes up to a minute. Open the site a few minutes before a demo.

## Workflow

- Every task is a GitHub Issue with a description, acceptance criteria and a milestone (one per checkpoint).
- Work happens on a branch per issue, for example `feature/12-cart-api`.
- Pull requests use the template in `.github/pull_request_template.md`, link their issue with `Closes #n`, and are reviewed before merging.
- Releases are tagged on GitHub; `v1.0` is the final submission.

## Credits

The KRIDAMEL logo and the category drawings were made with AI for this project. The product photos come from our project catalog PDFs, with real brand names and logos replaced. Brands, products, prices and people are fictitious.
