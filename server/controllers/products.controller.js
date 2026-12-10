const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Brand = require('../models/Brand');
const Tag = require('../models/Tag');

const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { currentPrice: 1 }, // currentPrice = sale price if there is one (see Product.js)
  price_desc: { currentPrice: -1 },
  rating: { ratingAvg: -1 },
  best_selling: { soldCount: -1 },
};
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 48;

// Makes user text safe to use inside a regular expression ("a+b" searches for "a+b", not "aab").
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Reads the query string (?q=…&brand=…&sort=…) and builds the MongoDB filter.
// Does not touch the database, so it can be tested on its own.
// Returns { errors: [] } with one entry per invalid value.
function parseProductQuery(query) {
  const errors = [];
  const filter = { isActive: true };

  // Whole number >= min, or the default when the value is missing.
  const wholeNumber = (field, min, fallback) => {
    if (query[field] === undefined) return fallback;
    const value = Number(query[field]);
    if (!Number.isInteger(value) || value < min) {
      errors.push({ field, message: `must be a whole number of at least ${min}` });
    }
    return value;
  };

  if (query.q) {
    filter.name = { $regex: escapeRegex(String(query.q).trim()), $options: 'i' };
  }

  if (query.brand) {
    if (mongoose.isValidObjectId(query.brand)) filter.brand = query.brand;
    else errors.push({ field: 'brand', message: 'must be a brand id' });
  }

  if (query.featured === 'true') filter.isFeatured = true;

  // Price range in cents, on the price the customer pays now (sale price if there is one).
  let minPrice = wholeNumber('minPrice', 0);
  let maxPrice = wholeNumber('maxPrice', 0);
  if (minPrice > maxPrice) [minPrice, maxPrice] = [maxPrice, minPrice]; // min 50, max 10 → 10 to 50
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.currentPrice = {};
    if (minPrice !== undefined) filter.currentPrice.$gte = minPrice;
    if (maxPrice !== undefined) filter.currentPrice.$lte = maxPrice;
  }

  // Size, colour and stock must match the SAME variant, so they go together in $elemMatch.
  if (query.inStock !== undefined && !['true', 'false'].includes(query.inStock)) {
    errors.push({ field: 'inStock', message: 'must be true or false' });
  }
  const variant = {};
  if (query.size) variant['attributes.size'] = String(query.size);
  if (query.color) variant['attributes.color'] = String(query.color);
  if (query.inStock === 'true') variant.stock = { $gt: 0 };
  if (Object.keys(variant).length) filter.variants = { $elemMatch: variant };

  const sortName = query.sort || 'newest';
  if (!SORTS[sortName]) {
    errors.push({ field: 'sort', message: `must be one of: ${Object.keys(SORTS).join(', ')}` });
  }

  const page = wholeNumber('page', 1, 1);
  const limit = wholeNumber('limit', 1, DEFAULT_LIMIT);
  if (limit > MAX_LIMIT) errors.push({ field: 'limit', message: `must be at most ${MAX_LIMIT}` });

  return {
    errors,
    filter,
    sort: { ...SORTS[sortName], _id: 1 }, // _id as a tie-breaker keeps pages stable
    page,
    limit,
    categorySlug: query.category ? String(query.category) : undefined,
    tagSlug: query.tag ? String(query.tag) : undefined,
  };
}

// The given categories plus every category inside them, one level at a time
// (Clothing → Men, Women → Men's Suits, Dresses…). `only` limits the levels below, e.g. { isActive: true }.
async function withSubcategories(ids, only = {}) {
  const all = [...ids];
  let level = ids;
  while (level.length > 0) {
    level = await Category.find({ parent: { $in: level }, ...only }).distinct('_id');
    all.push(...level);
  }
  return all;
}

// Ids of inactive categories and of everything inside them: their products are hidden.
async function hiddenCategoryIds() {
  return withSubcategories(await Category.find({ isActive: false }).distinct('_id'));
}

// GET /api/products
exports.listProducts = async (req, res, next) => {
  try {
    const { errors, filter, sort, page, limit, categorySlug, tagSlug } = parseProductQuery(req.query);
    if (errors.length) {
      return res.status(400).json({ error: 'Invalid query', details: errors });
    }

    const hidden = await hiddenCategoryIds();
    if (categorySlug) {
      const category = await Category.findOne({ slug: categorySlug, isActive: true });
      if (!category || hidden.some((id) => id.equals(category._id))) {
        return res.status(404).json({ error: 'Category not found' });
      }
      // A category also shows the products of its (active) subcategories, at every level.
      filter.category = { $in: await withSubcategories([category._id], { isActive: true }) };
    } else {
      filter.category = { $nin: hidden };
    }

    if (tagSlug) {
      const tag = await Tag.findOne({ slug: tagSlug });
      if (!tag) return res.status(404).json({ error: 'Tag not found' });
      filter.tags = tag._id;
    }

    // The real cheapest and most expensive price with these filters, IGNORING the price filter itself,
    // so the page can limit its min/max boxes to it (a max of $999 becomes the real maximum).
    const { currentPrice, ...withoutPrice } = filter;
    const priceOf = (direction) => Product.findOne(withoutPrice).sort({ currentPrice: direction }).select('currentPrice').lean();

    // The brands that have something in stock with these filters, IGNORING the brand, price and stock
    // filters, so the Brand list only offers brands of this category that can show products.
    const brandFilter = { ...filter };
    delete brandFilter.brand;
    delete brandFilter.currentPrice;
    delete brandFilter.variants;
    // The chosen brand stays if it has products here, even sold out (a brand of another category does not).
    brandFilter.$or = [{ 'variants.stock': { $gt: 0 } }, ...(filter.brand ? [{ brand: filter.brand }] : [])];
    const brandsWithStock = async () => {
      const ids = await Product.distinct('brand', brandFilter);
      return Brand.find({ _id: { $in: ids } }).sort({ name: 1 }).select('name').lean();
    };

    const [items, total, cheapest, priciest, brands] = await Promise.all([
      Product.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('brand', 'name')
        .populate('category', 'name slug')
        .lean(),
      Product.countDocuments(filter),
      priceOf(1),
      priceOf(-1),
      brandsWithStock(),
    ]);

    const priceRange = cheapest ? { min: cheapest.currentPrice, max: priciest.currentPrice } : null; // cents
    res.json({ items, page, totalPages: Math.ceil(total / limit), total, priceRange, brands });
  } catch (err) {
    next(err);
  }
};

// GET /api/products/:slug
exports.getProduct = async (req, res, next) => {
  try {
    const product = await Product.findOne({ slug: req.params.slug, isActive: true })
      .populate('brand', 'name')
      .populate({ path: 'category', select: 'name slug themeColor parent', populate: { path: 'parent', select: 'name slug' } })
      .populate('tags', 'name slug')
      .lean();

    const hidden = await hiddenCategoryIds();
    if (!product || hidden.some((id) => id.equals(product.category._id))) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json(product);
  } catch (err) {
    next(err);
  }
};

exports.parseProductQuery = parseProductQuery; // exported for the tests
