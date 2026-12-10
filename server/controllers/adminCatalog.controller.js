// Admin screens for categories, brands, tags and coupons. Every route here is already admin-only.
// Nothing is deleted except unused tags: categories, brands and coupons are DEACTIVATED instead,
// because products and old orders still point to them.
const mongoose = require('mongoose');
const Category = require('../models/Category');
const Brand = require('../models/Brand');
const Tag = require('../models/Tag');
const Coupon = require('../models/Coupon');
const Product = require('../models/Product');
const { categoryInput, brandInput, tagInput, couponInput } = require('../services/catalogInput');

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Same text ignoring capitals: "voltline" finds "Voltline".
const sameText = (value) => ({ $regex: `^${escapeRegex(value)}$`, $options: 'i' });
const conflict = (field, message) => ({ status: 409, error: message, details: [{ field, message: 'is already used' }] });
const invalid = (field, message) => ({ status: 400, error: 'Invalid data', details: [{ field, message }] });

// Builds the create (POST) and update (PUT /:id) handlers of one kind of record.
// checkDatabase(data, existing) returns a problem ({ status, error, details }) or null.
function saveHandler(Model, input, label, checkDatabase) {
  return async (req, res, next) => {
    try {
      const { details, data } = input(req.body);
      if (details.length) return res.status(400).json({ error: `Invalid ${label}`, details });

      let doc = null;
      if (req.params.id) {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: `Invalid ${label} id` });
        doc = await Model.findById(req.params.id);
        if (!doc) return res.status(404).json({ error: `${label[0].toUpperCase()}${label.slice(1)} not found` });
      }

      const problem = await checkDatabase(data, doc);
      if (problem) return res.status(problem.status).json({ error: problem.error, details: problem.details });

      if (doc) {
        doc.set(data); // empty optional fields (e.g. no banner) are removed
        await doc.save();
      } else {
        doc = await Model.create(data);
      }
      res.status(req.params.id ? 200 : 201).json(doc);
    } catch (err) {
      next(err); // the unique indexes are the last safety net (409 in errorHandler)
    }
  };
}

const others = (doc) => (doc ? { _id: { $ne: doc._id } } : {});

// ---------- Categories ----------

// GET /api/admin/categories   – all of them, inactive too
exports.listCategories = async (req, res, next) => {
  try {
    res.json(await Category.find().sort({ _id: 1 }).populate({ path: 'parent', select: 'name parent', populate: { path: 'parent', select: 'name' } }).lean());
  } catch (err) {
    next(err);
  }
};

exports.saveCategory = saveHandler(Category, categoryInput, 'category', async (data, doc) => {
  // At most three levels: Clothing › Women › Dresses. The category, the ones above it and the ones
  // below it must fit (this also stops a category from going inside its own subcategory).
  if (data.parent) {
    if (doc && doc._id.equals(data.parent)) return invalid('parent', 'cannot be the category itself');
    const parent = await Category.findById(data.parent).populate('parent', 'parent').lean();
    if (!parent) return invalid('parent', 'does not exist');
    const levelsAbove = parent.parent ? (parent.parent.parent ? 3 : 2) : 1;
    const children = doc ? await Category.find({ parent: doc._id }).distinct('_id') : [];
    const levelsBelow = children.length === 0 ? 0 : (await Category.exists({ parent: { $in: children } })) ? 2 : 1;
    if (levelsAbove + 1 + levelsBelow > 3) {
      return invalid('parent', 'categories can only be three levels deep (for example Clothing › Women › Dresses)');
    }
  }
  // The same name twice under the same parent is rejected ("Accessories" can exist in Clothing AND Electronics).
  if (await Category.exists({ ...others(doc), parent: data.parent, name: sameText(data.name) })) {
    return conflict('name', 'A category with this name already exists here');
  }
  if (await Category.exists({ ...others(doc), slug: data.slug })) return conflict('slug', 'Another category already uses this slug');
  return null;
});

// ---------- Brands ----------

exports.listBrands = async (req, res, next) => {
  try {
    res.json(await Brand.find().sort({ name: 1 }).lean());
  } catch (err) {
    next(err);
  }
};

exports.saveBrand = saveHandler(Brand, brandInput, 'brand', async (data, doc) =>
  (await Brand.exists({ ...others(doc), name: sameText(data.name) })) ? conflict('name', 'A brand with this name already exists') : null
);

// ---------- Tags ----------

exports.listTags = async (req, res, next) => {
  try {
    res.json(await Tag.find().sort({ name: 1 }).lean());
  } catch (err) {
    next(err);
  }
};

exports.saveTag = saveHandler(Tag, tagInput, 'tag', async (data, doc) => {
  if (await Tag.exists({ ...others(doc), name: sameText(data.name) })) return conflict('name', 'A tag with this name already exists');
  if (await Tag.exists({ ...others(doc), slug: data.slug })) return conflict('slug', 'Another tag already uses this slug');
  return null;
});

// DELETE /api/admin/tags/:id   – only if no product uses it
exports.deleteTag = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid tag id' });
    const used = await Product.countDocuments({ tags: req.params.id });
    if (used) return res.status(409).json({ error: `This tag is used by ${used} product${used === 1 ? '' : 's'}. Remove it from them first.` });
    const deleted = await Tag.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Tag not found' });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
};

// ---------- Coupons ----------

exports.listCoupons = async (req, res, next) => {
  try {
    res.json(await Coupon.find().sort({ createdAt: -1 }).lean());
  } catch (err) {
    next(err);
  }
};

exports.saveCoupon = saveHandler(Coupon, couponInput, 'coupon', async (data, doc) =>
  (await Coupon.exists({ ...others(doc), code: data.code })) ? conflict('code', 'A coupon with this code already exists') : null
);
