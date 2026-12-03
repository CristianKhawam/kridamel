// Script for cart.html (logged-in customers only)
// Every total on this page comes from the API: the page never calculates prices itself.
const statusEl = document.getElementById('status');
const couponForm = document.getElementById('coupon-form');

function showError(err) {
  statusEl.textContent = err.message;
  statusEl.className = 'status error';
}

// One line of the cart: image, name, variant, price, quantity, line total, remove.
function cartLine(item) {
  const li = document.createElement('li');
  li.className = 'card cart-line';

  const image = document.createElement('img');
  image.src = item.image;
  image.alt = '';

  const info = document.createElement('div');
  const name = document.createElement('a');
  name.href = `/customer/product.html?slug=${encodeURIComponent(item.slug)}`;
  name.textContent = item.name;
  const details = document.createElement('p');
  details.className = 'muted';
  details.textContent = `${item.variantLabel} · ${formatPrice(item.unitPrice)} each`;
  info.append(name, details);

  const quantityLabel = document.createElement('label');
  quantityLabel.textContent = 'Qty ';
  const quantity = document.createElement('input');
  quantity.type = 'number';
  quantity.min = 1;
  quantity.max = item.stock;
  quantity.value = item.quantity;
  quantity.addEventListener('change', () => changeQuantity(item.itemId, Number(quantity.value)));
  quantityLabel.append(quantity);

  const lineTotal = document.createElement('strong');
  lineTotal.textContent = formatPrice(item.lineTotal);

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'btn secondary';
  remove.textContent = 'Remove';
  remove.addEventListener('click', () => removeItem(item.itemId));

  li.append(image, info, quantityLabel, lineTotal, remove);
  return li;
}

// Subtotal, discount, GST, total – exactly as the API returned them.
function showTotals(cart) {
  const rows = [['Subtotal', formatPrice(cart.subtotal)]];
  if (cart.discount) rows.push([`Discount (${cart.coupon})`, `−${formatPrice(cart.discount)}`]);
  rows.push(['GST (5%)', formatPrice(cart.tax)], ['Total', formatPrice(cart.total)]);
  document.getElementById('totals').replaceChildren(
    ...rows.flatMap(([label, value]) => {
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = value;
      return [dt, dd];
    })
  );
}

function showCoupon(cart) {
  const info = document.getElementById('coupon-info');
  info.replaceChildren();
  if (cart.coupon) {
    info.textContent = `Coupon ${cart.coupon} applied. `;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'link-button';
    remove.textContent = 'Remove coupon';
    remove.addEventListener('click', () => update(api('/api/cart/coupon', { method: 'DELETE' })));
    info.append(remove);
  } else if (cart.couponMessage) {
    info.textContent = `Your coupon was removed: ${cart.couponMessage}.`; // e.g. subtotal went under the minimum
  }
}

function showCart(cart) {
  const empty = cart.items.length === 0;
  document.getElementById('empty').hidden = !empty;
  document.getElementById('cart').hidden = empty;
  document.getElementById('cart-items').replaceChildren(...cart.items.map(cartLine));
  showTotals(cart);
  showCoupon(cart);
  refreshCartCount(); // header "Cart (n)"
}

// Runs an API call that returns the cart, then redraws the page (or shows the error).
async function update(request) {
  statusEl.textContent = '';
  try {
    showCart(await request);
  } catch (err) {
    showError(err);
    loadCart(); // redraw with the real values (e.g. the quantity that was refused)
  }
}

const changeQuantity = (itemId, quantity) =>
  update(api(`/api/cart/items/${itemId}`, { method: 'PATCH', body: { quantity } }));
const removeItem = (itemId) => update(api(`/api/cart/items/${itemId}`, { method: 'DELETE' }));

couponForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearFieldErrors(couponForm);
  try {
    showCart(await api('/api/cart/coupon', { method: 'POST', body: { code: couponForm.elements.code.value } }));
    couponForm.reset();
  } catch (err) {
    showFieldErrors(couponForm, err.details || [{ field: 'code', message: err.message }]);
  }
});

async function loadCart() {
  const user = await sessionReady; // from layout.js
  if (!user) return goToLogin();
  try {
    showCart(await api('/api/cart'));
  } catch (err) {
    showError(err);
  }
}

loadCart();
