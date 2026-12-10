// Resets the database and fills it with fictitious demo data.
// Run with: npm run seed
// WARNING: it DELETES ALL the current data first (users, products, orders, carts…).
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const User = require('../models/User');
const Category = require('../models/Category');
const Brand = require('../models/Brand');
const Tag = require('../models/Tag');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const Rating = require('../models/Rating');
const data = require('./data');

// "Classic Flannel Shirt" → "classic-flannel-shirt"
const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

async function seed() {
  await connectDB();

  // 1. Empty EVERY collection (users, products, orders, carts, payments…) and make sure the unique
  //    indexes exist. Deleting first is what makes running the seed twice safe (no duplicates),
  //    and it never leaves orders or carts pointing to products that no longer exist.
  for (const collection of await mongoose.connection.db.collections()) {
    await collection.deleteMany({});
  }
  for (const Model of [User, Category, Brand, Tag, Product, Coupon, Rating]) {
    await Model.syncIndexes();
  }

  // 2. Categories: the 3 top-level ones, each followed by its subcategories (and theirs: Clothing › Women › Dresses).
  const subcategoryIds = {};
  async function createSubcategories(list, parent, top) {
    for (const [name, slug, children = []] of list) {
      const sub = await Category.create({ name, slug, parent: parent._id, themeColor: top.themeColor, cardImageUrl: top.cardImageUrl });
      subcategoryIds[slug] = sub._id;
      await createSubcategories(children, sub, top);
    }
  }
  for (const c of data.categories) {
    const image = `/images/${c.slug}.svg`;
    const top = await Category.create({
      name: c.name, slug: c.slug, description: c.description, themeColor: c.themeColor,
      cardImageUrl: image, bannerImageUrl: image,
    });
    await createSubcategories(c.subcategories, top, top);
  }

  // 3. Brands and tags.
  const brands = await Brand.insertMany(data.brands.map((name) => ({ name })));
  const tags = await Tag.insertMany(data.tags);
  const brandId = (name) => brands.find((b) => b.name === name)._id;
  const tagId = (slug) => tags.find((t) => t.slug === slug)._id;

  // 4. Products. Photos live in public/images/products/<product slug>/<colour>-<n>.jpg (a .webp copy sits
  //    next to each one); a product without colours uses main-<n>.jpg.
  const products = data.products.map(
    ([name, sub, brand, price, salePrice, tagSlugs, isFeatured, soldCount, ratingAvg, variants, photoCount, description]) => {
      const slug = slugify(name);
      const photosOf = (color) =>
        Array.from({ length: photoCount }, (_, n) => `/images/products/${slug}/${slugify(color || 'main')}-${n + 1}.jpg`);
      const colors = [...new Set(variants.map((v) => v.attributes.color).filter(Boolean))];
      return {
        name,
        slug,
        description,
        category: subcategoryIds[sub],
        brand: brandId(brand),
        tags: tagSlugs.map(tagId),
        price,
        salePrice: salePrice || undefined,
        images: photosOf(colors[0]), // the first colour's photos: used by cards, cart and admin list
        colorImages: colors.map((color) => ({ color, images: photosOf(color) })),
        variants,
        isFeatured,
        soldCount,
        ratingAvg,
        ratingCount: Math.round(soldCount / 4),
      };
    }
  );
  await Product.insertMany(products);

  // 5. Demo users, with hashed passwords (never store the plain password).
  for (const { password, ...user } of data.users) {
    await User.create({ ...user, passwordHash: await bcrypt.hash(password, 10) });
  }

  // 6. Coupons.
  await Coupon.insertMany(data.coupons);

  console.log(
    `Seed done: ${await Category.countDocuments()} categories, ${brands.length} brands, ${tags.length} tags, ` +
      `${products.length} products, ${data.users.length} users, ${data.coupons.length} coupons.`
  );
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
