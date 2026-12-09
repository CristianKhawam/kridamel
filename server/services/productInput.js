// Checks and cleans the product the admin sends from the product form (no database needed, so it is tested on its own).
// Returns { details, data }: details = list of { field, message } (empty = valid), data = the clean product.
// Prices arrive in cents, like everywhere in the API.
const mongoose = require('mongoose');

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/; // classic-flannel-shirt
const SKU_PATTERN = /^[A-Z0-9][A-Z0-9-]{1,39}$/; // FLN-RED-M
// Our own images ("/images/...") or https links. No spaces, quotes or brackets, so it is always a safe URL.
const IMAGE_URL_PATTERN = /^(\/|https:\/\/)[^\s"'()<>]+$/;

// "Classic Flannel Shirt" → "classic-flannel-shirt"
const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const isText = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max;
const isWhole = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

function productInput(body) {
  const details = [];
  const problem = (field, message) => details.push({ field, message });
  const b = body || {};

  if (!isText(b.name, 120)) problem('name', 'is required (at most 120 characters)');
  const name = typeof b.name === 'string' ? b.name.trim() : '';

  // The slug is the product's address in the store. Empty = made from the name.
  const slug = typeof b.slug === 'string' && b.slug.trim() ? b.slug.trim().toLowerCase() : slugify(name);
  if (!SLUG_PATTERN.test(slug)) problem('slug', 'must use only lowercase letters, numbers and hyphens');

  if (b.description !== undefined && (typeof b.description !== 'string' || b.description.length > 2000)) {
    problem('description', 'must be text of at most 2000 characters');
  }

  if (!mongoose.isValidObjectId(b.category)) problem('category', 'choose a category');
  if (!mongoose.isValidObjectId(b.brand)) problem('brand', 'choose a brand');
  const tags = b.tags === undefined ? [] : b.tags;
  if (!Array.isArray(tags) || !tags.every((id) => mongoose.isValidObjectId(id))) problem('tags', 'must be a list of tag ids');

  if (!isWhole(b.price, 1, 10000000)) problem('price', 'must be a price greater than 0');
  const salePrice = b.salePrice === null || b.salePrice === undefined || b.salePrice === '' ? undefined : b.salePrice;
  if (salePrice !== undefined && !isWhole(salePrice, 1, 10000000)) problem('salePrice', 'must be a price greater than 0, or empty');
  else if (salePrice !== undefined && Number.isInteger(b.price) && salePrice >= b.price) problem('salePrice', 'must be lower than the regular price');

  const images = Array.isArray(b.images) ? b.images.map((url) => (typeof url === 'string' ? url.trim() : url)).filter(Boolean) : [];
  if (images.length === 0 || images.length > 8) problem('images', 'add between 1 and 8 image URLs');
  else if (!images.every((url) => typeof url === 'string' && url.length <= 500 && IMAGE_URL_PATTERN.test(url))) {
    problem('images', 'each one must start with / or https:// and have no spaces');
  }

  for (const flag of ['isActive', 'isFeatured']) {
    if (b[flag] !== undefined && typeof b[flag] !== 'boolean') problem(flag, 'must be true or false');
  }

  // Variants: at least one. Each SKU only once.
  const variants = [];
  if (!Array.isArray(b.variants) || b.variants.length === 0 || b.variants.length > 50) {
    problem('variants', 'add between 1 and 50 variants');
  } else {
    const seen = new Set();
    b.variants.forEach((v, i) => {
      const field = (name) => `variants.${i}.${name}`;
      const sku = typeof v?.sku === 'string' ? v.sku.trim().toUpperCase() : '';
      if (!SKU_PATTERN.test(sku)) problem(field('sku'), 'use 2–40 letters, numbers or hyphens');
      else if (seen.has(sku)) problem(field('sku'), 'is repeated in this product');
      seen.add(sku);
      if (v?._id !== undefined && !mongoose.isValidObjectId(v._id)) problem(field('_id'), 'is not a variant id');
      for (const attr of ['size', 'color']) {
        if (v?.[attr] !== undefined && v[attr] !== '' && !isText(v[attr], 30)) problem(field(attr), 'must be text of at most 30 characters');
      }
      // Stock is only used for NEW variants. Existing stock changes on the Inventory page, with a reason.
      const stock = v?.stock ?? 0;
      if (!isWhole(stock, 0, 100000)) problem(field('stock'), 'must be a whole number, 0 or more');
      const lowStockThreshold = v?.lowStockThreshold ?? 5;
      if (!isWhole(lowStockThreshold, 0, 100000)) problem(field('lowStockThreshold'), 'must be a whole number, 0 or more');
      variants.push({
        _id: v?._id,
        sku,
        attributes: { size: v?.size ? String(v.size).trim() : undefined, color: v?.color ? String(v.color).trim() : undefined },
        stock,
        lowStockThreshold,
      });
    });
  }

  return {
    details,
    data: {
      name,
      slug,
      description: typeof b.description === 'string' ? b.description.trim() : undefined,
      category: b.category,
      brand: b.brand,
      tags,
      price: b.price,
      salePrice,
      images,
      isActive: b.isActive ?? true,
      isFeatured: b.isFeatured ?? false,
      variants,
    },
  };
}

module.exports = { productInput, slugify, IMAGE_URL_PATTERN };
