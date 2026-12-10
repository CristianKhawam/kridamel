// Script for admin/product-edit.html (new product) and product-edit.html?id=… (edit a product).
// The form uses dollars; the API uses cents. The server checks everything again.
const productId = new URLSearchParams(location.search).get('id');
const form = document.getElementById('product-form');
const statusEl = document.getElementById('status');
const saveStatus = document.getElementById('save-status');
const variantRows = document.getElementById('variant-rows');
const VARIANT_LABELS = { sku: 'SKU', size: 'Size', color: 'Colour', stock: 'Stock', lowStockThreshold: 'Low stock at' };

const toCents = (dollars) => (dollars === '' ? undefined : Math.round(Number(dollars) * 100));
const toDollars = (cents) => (cents ? (cents / 100).toFixed(2) : '');

// One row of the variants table. Input names like "variants.0.sku" match the field names the API
// uses in its error details, so showFieldErrors() puts each message under the right box.
function variantRow(variant = {}) {
  const tr = document.createElement('tr');
  tr.dataset.id = variant._id || ''; // existing variants keep their id (and their stock)
  const input = (key, value, attrs = {}) => {
    const td = document.createElement('td');
    const el = document.createElement('input');
    el.dataset.key = key;
    el.value = value ?? '';
    el.setAttribute('aria-label', VARIANT_LABELS[key]);
    Object.assign(el, attrs);
    td.append(el);
    return td;
  };
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'btn secondary';
  remove.textContent = 'Remove';
  remove.addEventListener('click', () => {
    tr.remove();
    renumberVariants();
  });
  const actions = document.createElement('td');
  actions.append(remove);

  tr.append(
    input('sku', variant.sku, { required: true, maxLength: 40 }),
    input('size', variant.attributes?.size, { maxLength: 30 }),
    input('color', variant.attributes?.color, { maxLength: 30 }),
    // Existing variant: stock is read-only here (it changes on the Inventory page).
    input('stock', variant.stock ?? 0, { type: 'number', min: 0, step: 1, readOnly: Boolean(variant._id) }),
    input('lowStockThreshold', variant.lowStockThreshold ?? 5, { type: 'number', min: 0, step: 1 }),
    actions
  );
  return tr;
}

// After adding or removing a row, rename the inputs: variants.0.sku, variants.1.sku…
function renumberVariants() {
  [...variantRows.rows].forEach((tr, i) => {
    for (const el of tr.querySelectorAll('input')) el.name = `variants.${i}.${el.dataset.key}`;
  });
}

document.getElementById('add-variant').addEventListener('click', () => {
  variantRows.append(variantRow());
  renumberVariants();
  variantRows.lastElementChild.querySelector('input').focus();
});

// The request body, in the format the API expects.
function formBody() {
  const el = form.elements;
  return {
    name: el.name.value.trim(),
    slug: el.slug.value.trim() || undefined,
    description: el.description.value.trim(),
    category: el.category.value,
    brand: el.brand.value,
    tags: [...form.querySelectorAll('input[name="tag"]:checked')].map((box) => box.value),
    price: toCents(el.price.value),
    salePrice: toCents(el.salePrice.value) ?? null,
    images: el.images.value.split('\n').map((url) => url.trim()).filter(Boolean),
    isActive: el.isActive.checked,
    isFeatured: el.isFeatured.checked,
    variants: [...variantRows.rows].map((tr) => {
      const value = (key) => tr.querySelector(`[data-key="${key}"]`).value.trim();
      return {
        _id: tr.dataset.id || undefined,
        sku: value('sku'),
        size: value('size') || undefined,
        color: value('color') || undefined,
        stock: Number(value('stock')),
        lowStockThreshold: Number(value('lowStockThreshold')),
      };
    }),
  };
}

function fillForm(product) {
  const el = form.elements;
  document.getElementById('title').textContent = `Edit: ${product.name}`;
  document.title = `${product.name} · KRIDAMEL Admin`;
  el.name.value = product.name;
  el.slug.value = product.slug;
  el.description.value = product.description || '';
  el.category.value = product.category;
  el.brand.value = product.brand;
  for (const box of form.querySelectorAll('input[name="tag"]')) box.checked = product.tags.includes(box.value);
  el.price.value = toDollars(product.price);
  el.salePrice.value = toDollars(product.salePrice);
  el.images.value = product.images.join('\n');
  el.isActive.checked = product.isActive;
  el.isFeatured.checked = product.isFeatured;
  variantRows.replaceChildren(...product.variants.map((v) => variantRow(v)));
  renumberVariants();
}

// Category, brand and tag lists. Subcategories show the categories above them: "Clothing › Men › Suits".
function fillOptions({ categories, brands, tags }) {
  const el = form.elements;
  el.category.add(new Option('Choose…', ''));
  for (const c of categories) {
    const path = [c.parent?.parent?.name, c.parent?.name, c.name].filter(Boolean).join(' › ');
    const text = path + (c.isActive ? '' : ' (inactive)');
    el.category.add(new Option(text, c._id));
  }
  el.brand.add(new Option('Choose…', ''));
  for (const b of brands) el.brand.add(new Option(b.name + (b.isActive ? '' : ' (inactive)'), b._id));
  document.getElementById('tag-list').replaceChildren(
    ...tags.map((tag) => {
      const label = document.createElement('label');
      label.className = 'choice';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.name = 'tag';
      box.value = tag._id;
      label.append(box, ` ${tag.name}`);
      return label;
    })
  );
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  clearFieldErrors(form);
  saveStatus.className = 'status';
  saveStatus.textContent = 'Saving…';
  try {
    if (!productId) {
      const created = await api('/api/admin/products', { method: 'POST', body: formBody() });
      location.href = `/admin/product-edit.html?id=${created._id}&created=1`; // continue editing the new product
      return;
    }
    fillForm(await api(`/api/admin/products/${productId}`, { method: 'PUT', body: formBody() }));
    saveStatus.textContent = 'Saved.';
  } catch (err) {
    saveStatus.textContent = err.message; // e.g. "Variant FLN-RED-M is in open order ORD-10004 and cannot be deleted"
    saveStatus.classList.add('error');
    showFieldErrors(form, err.details);
  } finally {
    button.disabled = false;
  }
});

async function loadPage() {
  const admin = await adminReady; // from layout.js
  if (!admin) return;
  statusEl.textContent = 'Loading…';
  try {
    fillOptions(await api('/api/admin/products/form-options'));
    if (productId) {
      fillForm(await api(`/api/admin/products/${encodeURIComponent(productId)}`));
      if (new URLSearchParams(location.search).has('created')) saveStatus.textContent = 'Product created.';
    } else {
      variantRows.append(variantRow());
      renumberVariants();
    }
    form.hidden = false;
    statusEl.textContent = '';
  } catch (err) {
    statusEl.textContent = err.message;
    statusEl.classList.add('error');
  }
}

loadPage();
