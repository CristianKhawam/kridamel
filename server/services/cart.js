// Builds a customer's cart with TODAY's prices and stock, read from the database.
// Used by the cart API and by checkout, so both always calculate the same totals.
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const { couponProblem, calculateTotals } = require('./pricing');

// "Black / M", "128GB / Midnight"… or "Standard" for products without options.
const variantLabel = (variant) =>
  [variant.attributes?.color, variant.attributes?.size].filter(Boolean).join(' / ') || 'Standard';

async function buildCart(userId, method = 'pickup') {
  const cart = (await Cart.findOne({ user: userId })) || new Cart({ user: userId, items: [] });
  const products = await Product.find({ _id: { $in: cart.items.map((i) => i.product) }, isActive: true }).lean();

  const lines = [];
  for (const item of cart.items) {
    const product = products.find((p) => p._id.equals(item.product));
    const variant = product?.variants.find((v) => v._id.equals(item.variantId));
    if (!product || !variant) continue; // the product was removed or deactivated: skip it

    lines.push({
      itemId: item._id,
      productId: product._id,
      slug: product.slug,
      name: product.name,
      // The photo of the colour bought, so a Navy jacket does not show the Black one.
      image: product.colorImages?.find((c) => c.color === variant.attributes?.color)?.images[0] || product.images[0],
      variantId: variant._id,
      sku: variant.sku,
      variantLabel: variantLabel(variant),
      unitPrice: product.currentPrice, // from the database, never from the browser
      quantity: item.quantity,
      lineTotal: product.currentPrice * item.quantity,
      stock: variant.stock,
    });
  }

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);

  // A saved coupon can stop being valid (expired, or the subtotal went under its minimum).
  // Then it is removed from the cart, and couponMessage tells the customer why.
  let coupon = null;
  let couponMessage = null;
  if (cart.couponCode) {
    const found = await Coupon.findOne({ code: cart.couponCode });
    couponMessage = couponProblem(found, subtotal);
    if (couponMessage) {
      cart.couponCode = undefined;
      if (!cart.isNew) await cart.save();
    } else {
      coupon = found;
    }
  }

  return { cart, lines, coupon, couponMessage, totals: calculateTotals({ subtotal, coupon, method }) };
}

// What the API sends to the browser.
function cartResponse({ lines, coupon, couponMessage, totals }) {
  return { items: lines, coupon: coupon ? coupon.code : null, couponMessage, ...totals };
}

module.exports = { buildCart, cartResponse, variantLabel };
