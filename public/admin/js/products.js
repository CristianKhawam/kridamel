// Script for admin/products.html: every product, active or not.
const params = new URLSearchParams(location.search);
const statusEl = document.getElementById('status');
const filters = document.getElementById('filters');

filters.elements.show.value = params.get('show') || 'all';
filters.elements.q.value = params.get('q') || '';

function productRow(product) {
  const tr = document.createElement('tr');
  if (!product.isActive) tr.className = 'inactive';
  const cell = (content, className) => {
    const td = document.createElement('td');
    if (className) td.className = className;
    td.append(content);
    return td;
  };

  const image = document.createElement('img');
  image.className = 'thumb';
  image.src = product.images[0];
  image.alt = '';

  const link = document.createElement('a');
  link.href = `/admin/product-edit.html?id=${product._id}`;
  link.textContent = product.name;

  const price = product.salePrice ? `${formatPrice(product.salePrice)} (was ${formatPrice(product.price)})` : formatPrice(product.price);
  const stock = product.variants.reduce((sum, v) => sum + v.stock, 0);

  tr.append(
    cell(image),
    cell(link),
    cell(product.category ? product.category.name : '?'),
    cell(product.brand ? product.brand.name : '?'),
    cell(price, 'right'),
    cell(String(product.variants.length), 'right'),
    cell(String(stock), 'right'),
    cell(product.isActive ? 'Active' : 'Inactive')
  );
  return tr;
}

async function loadProducts() {
  const admin = await adminReady; // from layout.js
  if (!admin) return;
  const query = new URLSearchParams();
  for (const [name, value] of params) if (value) query.set(name, value);
  statusEl.textContent = 'Loading…';
  try {
    const products = await api(`/api/admin/products?${query}`);
    document.getElementById('rows').replaceChildren(...products.map(productRow));
    statusEl.textContent = `${products.length} product${products.length === 1 ? '' : 's'}`;
  } catch (err) {
    statusEl.textContent = err.message;
    statusEl.classList.add('error');
  }
}

loadProducts();
