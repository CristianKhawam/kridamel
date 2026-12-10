// Script for order-detail.html?id=… (the owner of the order only; the API answers 403 to anyone else)
const orderId = new URLSearchParams(location.search).get('id');
const statusEl = document.getElementById('status');
const CANCELLABLE = ['Pending', 'Confirmed']; // the server checks this again
let currentOrder;
let myRatings = new Map(); // productId → stars this customer already gave

const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

// Completed orders: rate each product once (1–5). The server checks the order and the "only once" rule again.
function ratingBox(item) {
  const box = document.createElement('div');
  box.className = 'rate';
  const given = myRatings.get(String(item.product));
  if (given) {
    box.textContent = `Your rating: ${stars(given)}`;
    box.setAttribute('aria-label', `Your rating: ${given} out of 5`);
    return box;
  }
  const label = document.createElement('label');
  label.textContent = 'Rate this product ';
  const select = document.createElement('select');
  for (let n = 5; n >= 1; n--) select.add(new Option(`${stars(n)} (${n})`, n));
  label.append(select);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn secondary';
  button.textContent = 'Rate';
  const message = document.createElement('span');
  message.className = 'status';
  message.setAttribute('role', 'status');
  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      await api(`/api/products/${item.product}/rating`, { method: 'POST', body: { stars: Number(select.value) } });
      myRatings.set(String(item.product), Number(select.value));
      showOrder(currentOrder); // shows "Your rating" on every line of this product
    } catch (err) {
      message.textContent = ` ${err.message}`; // e.g. "You already rated this product"
      message.classList.add('error');
      button.disabled = false;
    }
  });
  box.append(label, ' ', button, message);
  return box;
}

function showOrder(order) {
  currentOrder = order;
  document.title = `Order ${order.orderNumber} · KRIDAMEL`;
  document.getElementById('order-number').textContent = order.orderNumber;
  document.getElementById('order-status').replaceChildren(statusBadge(order.status));
  document.getElementById('order-date').textContent = `Placed ${formatDate(order.createdAt)}`;

  document.getElementById('items').replaceChildren(
    ...order.items.map((item) => {
      const li = document.createElement('li');
      li.className = 'card cart-line';
      const image = document.createElement('img');
      image.src = item.image;
      image.alt = '';
      const info = document.createElement('div');
      info.textContent = `${item.name} – ${item.variantLabel}`;
      const quantity = document.createElement('span');
      quantity.textContent = `${item.quantity} × ${formatPrice(item.unitPrice)}`;
      const total = document.createElement('strong');
      total.textContent = formatPrice(item.lineTotal);
      li.append(image, info, quantity, total);
      if (order.status === 'Completed') li.append(ratingBox(item));
      return li;
    })
  );

  // Status timeline: when each change happened, and why.
  document.getElementById('timeline').replaceChildren(
    ...order.statusHistory.map((entry) => {
      const li = document.createElement('li');
      li.append(statusBadge(entry.status), ` ${formatDate(entry.at)}${entry.note ? ` – ${entry.note}` : ''}`);
      return li;
    })
  );

  const f = order.fulfillment;
  document.getElementById('fulfillment').textContent =
    f.method === 'pickup'
      ? `Pickup at ${f.pickupLocation}`
      : `Delivery to ${f.address.line1}, ${f.address.city} ${f.address.province} ${f.address.postalCode}`;
  showTotals(document.getElementById('totals'), order, { showShipping: f.method === 'delivery', couponCode: order.couponCode });
  document.getElementById('paid').textContent = `Paid with ${order.payment.brand} •••• ${order.payment.last4}`;

  document.getElementById('cancel').hidden = !CANCELLABLE.includes(order.status);
  document.getElementById('order').hidden = false;
}

document.getElementById('cancel').addEventListener('click', async () => {
  if (!confirm('Cancel this order? The items will go back to the store.')) return;
  const button = document.getElementById('cancel');
  button.disabled = true;
  try {
    showOrder(await api(`/api/orders/${orderId}/cancel`, { method: 'POST' }));
    statusEl.textContent = 'Your order was cancelled.';
    statusEl.className = 'status';
  } catch (err) {
    statusEl.textContent = err.message; // e.g. it was already being prepared (409)
    statusEl.className = 'status error';
  } finally {
    button.disabled = false;
  }
});

async function loadOrder() {
  const user = await sessionReady; // from layout.js
  if (!user) return goToLogin();
  statusEl.textContent = 'Loading…';
  try {
    const order = await api(`/api/orders/${encodeURIComponent(orderId)}`);
    if (order.status === 'Completed') {
      const ratings = await api('/api/products/ratings/mine');
      myRatings = new Map(ratings.map((r) => [String(r.product), r.stars]));
    }
    showOrder(order);
    statusEl.textContent = '';
  } catch (err) {
    // 403: another customer's order. 404: does not exist. 400: not a valid id.
    statusEl.textContent = err.message;
    statusEl.classList.add('error');
  }
}

loadOrder();
