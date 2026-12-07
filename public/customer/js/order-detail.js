// Script for order-detail.html?id=… (the owner of the order only; the API answers 403 to anyone else)
const orderId = new URLSearchParams(location.search).get('id');
const statusEl = document.getElementById('status');
const CANCELLABLE = ['Pending', 'Confirmed']; // the server checks this again

function showOrder(order) {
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
    showOrder(await api(`/api/orders/${encodeURIComponent(orderId)}`));
    statusEl.textContent = '';
  } catch (err) {
    // 403: another customer's order. 404: does not exist. 400: not a valid id.
    statusEl.textContent = err.message;
    statusEl.classList.add('error');
  }
}

loadOrder();
