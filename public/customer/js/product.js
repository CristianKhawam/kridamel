// Script for product.html?slug=classic-biker-leather-jacket
// Shows the product and lets the customer pick a variant (colour, size…).
// Each variant has its own stock, so the stock message and the button change with the selection.
const slug = new URLSearchParams(location.search).get('slug');
const statusEl = document.getElementById('status');
const LABELS = { color: 'Colour', size: 'Size' };

let product; // filled after loading
const selected = {}; // the chosen value per attribute, e.g. { color: 'Black', size: 'M' }

// Attributes this product's variants use, e.g. ['color', 'size'] (some products have none).
function attributeNames() {
  return ['color', 'size'].filter((name) => product.variants.some((v) => v.attributes?.[name]));
}

// Different values of one attribute, in the order they appear: ['Black', 'Olive'].
function valuesOf(name) {
  return [...new Set(product.variants.map((v) => v.attributes?.[name]))];
}

// The variant matching every selected attribute, or undefined if something is not chosen yet.
function selectedVariant() {
  const names = attributeNames();
  if (names.some((name) => !selected[name])) return undefined;
  return product.variants.find((v) => names.every((name) => v.attributes?.[name] === selected[name]));
}

function showProduct() {
  document.title = `${product.name} · KRIDAMEL`;

  const categoryLink = document.getElementById('category-link');
  categoryLink.href = `/customer/category.html?slug=${encodeURIComponent(product.category.slug)}`;
  categoryLink.textContent = `← ${product.category.name}`;

  document.getElementById('product-name').textContent = product.name;
  document.getElementById('product-brand').textContent = product.brand.name;

  // Average rating from customers who bought it (see the order detail page).
  const rating = document.getElementById('product-rating');
  if (product.ratingCount) {
    const count = `${product.ratingCount} rating${product.ratingCount === 1 ? '' : 's'}`;
    rating.textContent = `★ ${product.ratingAvg.toFixed(1)} · ${count}`;
    rating.setAttribute('aria-label', `Rated ${product.ratingAvg.toFixed(1)} out of 5, ${count}`);
  } else {
    rating.textContent = 'No ratings yet';
  }
  document.getElementById('product-description').textContent = product.description || '';

  const price = document.getElementById('product-price');
  if (product.salePrice) {
    const sale = document.createElement('strong');
    sale.textContent = formatPrice(product.salePrice);
    const regular = document.createElement('s');
    regular.textContent = formatPrice(product.price);
    price.append(sale, ' ', regular, ` Save ${formatPrice(product.price - product.salePrice)}`);
  } else {
    price.textContent = formatPrice(product.price);
  }

  const tags = product.tags.map((tag) => {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.textContent = tag.name;
    return chip;
  });
  document.getElementById('product-tags').replaceChildren(...tags);

  // Start with the first variant that is in stock already selected (its colour and size).
  // If every variant is out of stock, nothing is selected and the page says "Out of stock".
  const firstInStock = product.variants.find((v) => v.stock > 0);
  if (firstInStock) {
    for (const name of attributeNames()) selected[name] = firstInStock.attributes[name];
  }

  showGallery();
  showOptions();
  updateStock();
  document.getElementById('product').hidden = false;
}

// Gallery: main image + thumbnails when there is more than one (WebP with a JPG fallback, see product-card.js).
// Only the photos of the chosen colour are shown; products without photos per colour use product.images.
// Changing the colour keeps the same view (photo 3 of Black → photo 3 of Pink), if that colour has it.
let photoNumber = 0;
function showGallery() {
  const images = product.colorImages?.find((c) => c.color === selected.color)?.images || product.images;
  const mainImage = document.getElementById('main-image');
  const showImage = (i) => {
    photoNumber = i;
    mainImage.replaceChildren(productImage(images[i], `${product.name} ${selected.color || ''}`.trim()));
  };
  showImage(Math.min(photoNumber, images.length - 1));
  const thumbs = images.map((url, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', `Show image ${i + 1}`);
    button.append(productImage(url, ''));
    button.addEventListener('click', () => showImage(i));
    return button;
  });
  document.getElementById('thumbnails').replaceChildren(...(images.length > 1 ? thumbs : []));
}

// One group of buttons per attribute. The chosen button gets aria-pressed="true".
function showOptions() {
  const groups = attributeNames().map((name) => {
    const group = document.createElement('fieldset');
    group.className = 'option-group';
    const legend = document.createElement('legend');
    legend.textContent = `${LABELS[name]}: ${selected[name] || 'choose one'}`;
    group.append(legend);

    for (const value of valuesOf(name)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'option';
      button.textContent = value;
      button.setAttribute('aria-pressed', String(selected[name] === value));
      button.addEventListener('click', () => {
        selected[name] = value;
        if (name === 'color') showGallery();
        showOptions();
        updateStock();
      });
      group.append(button);
    }
    return group;
  });
  document.getElementById('options').replaceChildren(...groups);
}

// What is still missing, e.g. "Please choose a size." or "" when everything is chosen.
function missingChoiceMessage() {
  const missing = attributeNames().filter((name) => !selected[name]).map((name) => LABELS[name].toLowerCase());
  return missing.length ? `Please choose a ${missing.join(' and a ')}.` : '';
}

// Stock message + enable/disable "Add to cart" for the selected variant.
function updateStock() {
  const stockEl = document.getElementById('stock');
  const button = document.getElementById('add-to-cart');
  const quantity = document.getElementById('quantity');
  const message = document.getElementById('cart-message');
  const variant = selectedVariant();

  stockEl.className = 'stock';
  message.className = 'status';
  message.textContent = '';
  if (!product.variants.some((v) => v.stock > 0)) {
    stockEl.textContent = 'Out of stock'; // every variant: nothing can be chosen
    stockEl.classList.add('out');
    button.disabled = true;
  } else if (!variant) {
    // The message goes next to the button, so the customer sees what is missing.
    stockEl.textContent = '';
    message.textContent = missingChoiceMessage();
    message.classList.add('error');
    button.disabled = true;
  } else if (variant.stock === 0) {
    stockEl.textContent = 'Out of stock';
    stockEl.classList.add('out');
    button.disabled = true;
  } else {
    stockEl.textContent = variant.stock <= variant.lowStockThreshold ? `Only ${variant.stock} left` : 'In stock';
    stockEl.classList.add(variant.stock <= variant.lowStockThreshold ? 'low' : 'ok');
    button.disabled = false;
    quantity.max = variant.stock;
    if (Number(quantity.value) > variant.stock) quantity.value = variant.stock;
  }
}

document.getElementById('add-to-cart').addEventListener('click', async () => {
  const variant = selectedVariant();
  const quantity = Number(document.getElementById('quantity').value);
  const message = document.getElementById('cart-message');
  const button = document.getElementById('add-to-cart');
  if (!variant || variant.stock === 0) return; // the button is disabled in this case anyway
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > variant.stock) {
    message.textContent = `Choose a quantity between 1 and ${variant.stock}.`;
    return;
  }

  // Only ids and the quantity are sent: the server reads the price and checks the stock itself.
  button.disabled = true;
  message.className = 'status';
  try {
    await api('/api/cart/items', { method: 'POST', body: { productId: product._id, variantId: variant._id, quantity } });
    message.textContent = 'Added to your cart. ';
    const link = document.createElement('a');
    link.href = '/customer/cart.html';
    link.textContent = 'View cart';
    message.append(link);
    refreshCartCount(); // from layout.js
  } catch (err) {
    if (err.status === 401) return goToLogin(); // the cart needs an account
    message.textContent = err.message; // e.g. "Only 3 left in stock"
    message.classList.add('error');
  } finally {
    button.disabled = false;
  }
});

async function loadProduct() {
  if (!slug) {
    statusEl.textContent = 'No product selected.';
    return;
  }
  statusEl.textContent = 'Loading…';
  try {
    product = await api(`/api/products/${encodeURIComponent(slug)}`);
    showProduct();
    statusEl.textContent = '';
  } catch (err) {
    statusEl.classList.add('error');
    if (err.status === 404) {
      statusEl.textContent = 'Product not found. ';
      const home = document.createElement('a');
      home.href = '/customer/';
      home.textContent = 'Back to the store';
      statusEl.append(home);
    } else {
      statusEl.textContent = `Could not load the product: ${err.message}`;
    }
  }
}

loadProduct();
