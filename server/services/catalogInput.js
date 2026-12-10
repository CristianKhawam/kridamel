// Checks and cleans what the admin sends for categories, brands, tags and coupons (no database needed).
// Each function returns { details, data }: details = list of { field, message } (empty = valid).
const mongoose = require('mongoose');
const { slugify, IMAGE_URL_PATTERN } = require('./productInput');

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const CODE_PATTERN = /^[A-Z0-9]{3,20}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/; // what <input type="date"> sends

const text = (value) => (typeof value === 'string' ? value.trim() : '');
const isWhole = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;
const empty = (value) => value === undefined || value === null || value === '';

// Small helper so each function reads like a checklist.
function checker() {
  const details = [];
  return {
    details,
    problem: (field, message) => details.push({ field, message }),
    name(value, max) {
      if (text(value).length < 1 || text(value).length > max) this.problem('name', `is required (at most ${max} characters)`);
      return text(value);
    },
    slug(value, name) {
      const slug = text(value).toLowerCase() || slugify(name);
      if (!SLUG_PATTERN.test(slug)) this.problem('slug', 'must use only lowercase letters, numbers and hyphens');
      return slug;
    },
    imageUrl(field, value) {
      if (empty(value)) return undefined;
      if (typeof value !== 'string' || value.length > 500 || !IMAGE_URL_PATTERN.test(value.trim())) {
        this.problem(field, 'must start with / or https:// and have no spaces');
      }
      return text(value);
    },
    flag(field, value, fallback) {
      if (value !== undefined && typeof value !== 'boolean') this.problem(field, 'must be true or false');
      return value ?? fallback;
    },
  };
}

// Category: top-level (parent = null) or inside another category (the levels are checked in adminCatalog.controller.js).
function categoryInput(body) {
  const b = body || {};
  const c = checker();
  const name = c.name(b.name, 60);
  const slug = c.slug(b.slug, name);
  if (!empty(b.description) && (typeof b.description !== 'string' || b.description.length > 300)) {
    c.problem('description', 'must be text of at most 300 characters');
  }
  const parent = empty(b.parent) ? null : b.parent;
  if (parent && !mongoose.isValidObjectId(parent)) c.problem('parent', 'must be a category id');
  if (!empty(b.themeColor) && !COLOR_PATTERN.test(b.themeColor)) c.problem('themeColor', 'must be a hex colour like #1f6feb');
  const data = {
    name,
    slug,
    description: text(b.description) || undefined,
    parent,
    cardImageUrl: c.imageUrl('cardImageUrl', b.cardImageUrl),
    bannerImageUrl: c.imageUrl('bannerImageUrl', b.bannerImageUrl),
    themeColor: empty(b.themeColor) ? undefined : b.themeColor.toLowerCase(),
    isActive: c.flag('isActive', b.isActive, true),
  };
  return { details: c.details, data };
}

function brandInput(body) {
  const b = body || {};
  const c = checker();
  const data = {
    name: c.name(b.name, 60),
    logoUrl: c.imageUrl('logoUrl', b.logoUrl),
    isActive: c.flag('isActive', b.isActive, true),
  };
  return { details: c.details, data };
}

function tagInput(body) {
  const b = body || {};
  const c = checker();
  const name = c.name(b.name, 40);
  return { details: c.details, data: { name, slug: c.slug(b.slug, name) } };
}

// Coupon: percent (value 10 = 10% off) or fixed (value in cents: 500 = $5.00 off).
function couponInput(body) {
  const b = body || {};
  const c = checker();
  const code = text(b.code).toUpperCase();
  if (!CODE_PATTERN.test(code)) c.problem('code', 'use 3–20 letters or numbers, no spaces');
  if (!['percent', 'fixed'].includes(b.type)) c.problem('type', 'must be percent or fixed');
  if (b.type === 'percent' && !isWhole(b.value, 1, 100)) c.problem('value', 'must be a whole percent from 1 to 100');
  if (b.type === 'fixed' && !isWhole(b.value, 1, 10000000)) c.problem('value', 'must be an amount greater than 0');
  const minSubtotal = empty(b.minSubtotal) ? 0 : b.minSubtotal;
  if (!isWhole(minSubtotal, 0, 10000000)) c.problem('minSubtotal', 'must be an amount of 0 or more');
  const maxUses = empty(b.maxUses) ? undefined : b.maxUses;
  if (maxUses !== undefined && !isWhole(maxUses, 1, 1000000)) c.problem('maxUses', 'must be a whole number of at least 1, or empty');

  // The coupon works until the END of its last day, Calgary time.
  // shortcut: uses Mountain Standard Time (-07:00) all year; one hour off in summer, fine for a demo store.
  let expiresAt;
  if (!empty(b.expiresAt)) {
    if (!DATE_PATTERN.test(b.expiresAt) || Number.isNaN(Date.parse(b.expiresAt))) c.problem('expiresAt', 'must be a date (YYYY-MM-DD), or empty');
    else expiresAt = new Date(`${b.expiresAt}T23:59:59.999-07:00`);
  }

  const data = { code, type: b.type, value: b.value, minSubtotal, maxUses, expiresAt, isActive: c.flag('isActive', b.isActive, true) };
  return { details: c.details, data };
}

module.exports = { categoryInput, brandInput, tagInput, couponInput };
