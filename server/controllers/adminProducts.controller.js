// Admin product management: list, read, create and edit products with their variants.
// Every route here is already admin-only (see routes/admin.routes.js).
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Brand = require('../models/Brand');
const Tag = require('../models/Tag');
const Order = require('../models/Order');
const { productInput } = require('../services/productInput');

// Orders that are not finished yet: their variants must not disappear.
const OPEN_STATUSES = ['Pending', 'Confirmed', 'Processing', 'ReadyForPickup', 'OutForDelivery'];
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/admin/products?q=&show=all|active|inactive   – inactive products included
exports.listProducts = async (req, res, next) => {
  try {
    const show = req.query.show || 'all';
    if (!['all', 'active', 'inactive'].includes(show)) {
      return res.status(400).json({ error: 'Invalid query', details: [{ field: 'show', message: 'must be all, active or inactive' }] });
    }
    const filter = {};
    if (show !== 'all') filter.isActive = show === 'active';
    if (req.query.q && String(req.query.q).trim()) {
      filter.name = { $regex: escapeRegex(String(req.query.q).trim()), $options: 'i' };
    }
    // shortcut: no pagination (the demo store has ~30 products); add pages like /api/products if it grows.
    const products = await Product.find(filter)
      .sort({ name: 1 })
      .limit(200)
      .populate('category', 'name')
      .populate('brand', 'name')
      .select('name slug category brand price salePrice images isActive variants.stock')
      .lean();
    res.json(products);
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/products/form-options   – what the product form's lists need (inactive ones too)
exports.formOptions = async (req, res, next) => {
  try {
    const [categories, brands, tags] = await Promise.all([
      Category.find().sort({ _id: 1 }).select('name parent isActive').populate({ path: 'parent', select: 'name parent', populate: { path: 'parent', select: 'name' } }).lean(),
      Brand.find().sort({ name: 1 }).select('name isActive').lean(),
      Tag.find().sort({ name: 1 }).lean(),
    ]);
    res.json({ categories, brands, tags });
  } catch (err) {
    next(err);
  }
};

// Loads a product by id, or answers 400/404.
async function findProduct(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ error: 'Invalid product id' });
    return null;
  }
  const product = await Product.findById(req.params.id);
  if (!product) res.status(404).json({ error: 'Product not found' });
  return product;
}

// GET /api/admin/products/:id
exports.getProduct = async (req, res, next) => {
  try {
    const product = await findProduct(req, res);
    if (product) res.json(product);
  } catch (err) {
    next(err);
  }
};

// Checks that need the database: category, brand and tags exist, slug and SKUs are not used by ANOTHER product.
// Returns { status, error, details } for the first problem, or null if everything is fine.
async function databaseProblems(data, productId) {
  const others = productId ? { _id: { $ne: productId } } : {};
  const [category, brand, tagCount, slugTaken, skuTaken] = await Promise.all([
    Category.exists({ _id: data.category }),
    Brand.exists({ _id: data.brand }),
    Tag.countDocuments({ _id: { $in: data.tags } }),
    Product.exists({ ...others, slug: data.slug }),
    Product.findOne({ ...others, 'variants.sku': { $in: data.variants.map((v) => v.sku) } }).select('name variants.sku').lean(),
  ]);

  const details = [];
  if (!category) details.push({ field: 'category', message: 'does not exist' });
  if (!brand) details.push({ field: 'brand', message: 'does not exist' });
  if (tagCount !== new Set(data.tags.map(String)).size) details.push({ field: 'tags', message: 'some tags do not exist' });
  if (details.length) return { status: 400, error: 'Invalid product', details };

  if (slugTaken) return { status: 409, error: 'Another product already uses this slug', details: [{ field: 'slug', message: 'is already used by another product' }] };
  if (skuTaken) {
    const skus = skuTaken.variants.map((v) => v.sku);
    const i = data.variants.findIndex((v) => skus.includes(v.sku));
    return { status: 409, error: `SKU ${data.variants[i].sku} is already used by ${skuTaken.name}`, details: [{ field: `variants.${i}.sku`, message: 'is already used by another product' }] };
  }
  return null;
}

// POST /api/admin/products
exports.createProduct = async (req, res, next) => {
  try {
    const { details, data } = productInput(req.body);
    if (details.length) return res.status(400).json({ error: 'Invalid product', details });
    const problem = await databaseProblems(data);
    if (problem) return res.status(problem.status).json({ error: problem.error, details: problem.details });

    data.variants = data.variants.map(({ _id, ...variant }) => variant); // new product: new variant ids
    // create() runs the model's checks and fills currentPrice (see models/Product.js).
    const product = await Product.create(data);
    res.status(201).json(product);
  } catch (err) {
    next(err);
  }
};

// PUT /api/admin/products/:id   – the whole product, as the form sends it
exports.updateProduct = async (req, res, next) => {
  try {
    const { details, data } = productInput(req.body);
    if (details.length) return res.status(400).json({ error: 'Invalid product', details });

    const product = await findProduct(req, res);
    if (!product) return;
    const problem = await databaseProblems(data, product._id);
    if (problem) return res.status(problem.status).json({ error: problem.error, details: problem.details });

    // Variants sent with an _id must belong to THIS product.
    const unknown = data.variants.findIndex((v) => v._id && !product.variants.id(v._id));
    if (unknown !== -1) {
      return res.status(400).json({ error: 'Invalid product', details: [{ field: `variants.${unknown}._id`, message: 'does not belong to this product' }] });
    }

    // Variants missing from the form are being deleted. Not allowed if an open order contains them.
    const keptIds = data.variants.filter((v) => v._id).map((v) => String(v._id));
    const removed = product.variants.filter((v) => !keptIds.includes(String(v._id)));
    if (removed.length) {
      const order = await Order.findOne({ status: { $in: OPEN_STATUSES }, 'items.variantId': { $in: removed.map((v) => v._id) } })
        .select('orderNumber items.variantId items.sku')
        .lean();
      if (order) {
        const item = order.items.find((i) => removed.some((v) => v._id.equals(i.variantId)));
        return res.status(409).json({ error: `Variant ${item.sku} is in open order ${order.orderNumber} and cannot be deleted` });
      }
    }

    // Existing variants keep their stock (it changes only on the Inventory page, with a reason).
    data.variants = data.variants.map((v) => {
      const existing = v._id && product.variants.id(v._id);
      return existing ? { ...v, stock: existing.stock } : (({ _id, ...variant }) => variant)(v);
    });

    // Demo products have photos per colour (colorImages). Once the admin changes the image list,
    // that list is shown for every colour.
    if (data.images.join('\n') !== product.images.join('\n')) product.colorImages = [];
    product.set(data);
    if (data.salePrice === undefined) product.salePrice = undefined; // an empty sale price removes it
    await product.save(); // save() (not updateOne) so the model's checks and currentPrice run
    res.json(product);
  } catch (err) {
    next(err);
  }
};
