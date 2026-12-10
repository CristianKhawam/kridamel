# server/seed/

A script that fills the database with demo data: categories, brands, tags, products with variants, coupons and demo accounts.

| File | Does |
|---|---|
| `data.js` | The demo data as plain arrays: 3 categories + 21 subcategories (Clothing › Men / Women › Suits, Dresses…), 11 brands, 3 tags, 106 products (976 variants, some low or out of stock), 3 users, 2 coupons |
| `seed.js` | Empties the collections, then inserts everything from `data.js` (passwords hashed with bcrypt) |

Run it with:

```bash
npm run seed
```

⚠️ It **deletes all** the current data first (including orders and carts). Everyone shares the same Atlas database, so tell the team before running it.

Product photos are in `public/images/products/<product slug>/<colour>-<n>.jpg` (+ a `.webp` copy), up to 3 per colour.
`seed.js` builds `images` (the first colour's photos) and `colorImages` (the photos of every colour), so the product page
only shows the photos of the colour picked. Products without colours use `main-<n>.jpg`.

The catalog comes from the team's product PDF (`All_Productos.pdf`). The scripts in `planeacion/scripts/default-catalog/`
cut each collage into square photos, paint over real brand logos and write the product lines of `data.js`.

**Rules**
- **Fictitious data only.** Demo customers use cartoon/anime character names (SpongeBob SquarePants, Ash Ketchum, Naruto Uzumaki) with joke addresses and `@example.com` emails. Brands are invented (real brand names and logos from the PDF were replaced).
- Running it twice must not create duplicates (clear the collections first, then insert).
- Passwords are hashed with bcrypt, like real users.
- Demo login details go in the main README. They must never be a real password.
