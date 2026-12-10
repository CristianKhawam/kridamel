const Category = require('../models/Category');

// GET /api/categories
// Active categories as a tree: [{ ...Clothing, children: [{ ...Men, children: [Suits, …] }, …] }, …]
exports.listCategories = async (req, res, next) => {
  try {
    const all = await Category.find({ isActive: true }).sort({ _id: 1 }).lean(); // _id order = creation order
    const childrenOf = (id) => all.filter((c) => String(c.parent) === String(id)).map((c) => ({ ...c, children: childrenOf(c._id) }));
    res.json(childrenOf(null));
  } catch (err) {
    next(err);
  }
};

// GET /api/categories/:slug
// One category with its subcategories, and its parent (with the parent's parent) if it has one.
exports.getCategory = async (req, res, next) => {
  try {
    const category = await Category.findOne({ slug: req.params.slug, isActive: true })
      .populate({ path: 'parent', select: 'name slug themeColor bannerImageUrl parent', populate: { path: 'parent', select: 'name slug bannerImageUrl' } })
      .lean();
    if (!category) {
      return res.status(404).json({ error: 'Category not found' });
    }
    category.children = await Category.find({ parent: category._id, isActive: true }).sort({ _id: 1 }).lean();
    res.json(category);
  } catch (err) {
    next(err);
  }
};
