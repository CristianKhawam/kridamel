// Script for admin/order-detail.html?id=…
const orderId = new URLSearchParams(location.search).get('id');
const statusEl = document.getElementById('status');
const form = document.getElementById('status-form');
const formStatus = document.getElementById('form-status');

function showOrder(order) {
  document.title = `Order ${order.orderNumber} · KRIDAMEL Admin`;
  document.getElementById('order-number').textContent = order.orderNumber;
  document.getElementById('order-status').replaceChildren(statusBadge(order.status));
  document.getElementById('order-date').textContent = `Placed ${formatDate(order.createdAt)}`;
  document.getElementById('customer').textContent = `${order.user.name} · ${order.user.email}${order.user.phone ? ` · ${order.user.phone}` : ''}`;

  document.getElementById('items').replaceChildren(
    ...order.items.map((item) => {
      const row = document.createElement('tr');
      for (const [text, right] of [
        [`${item.name} – ${item.variantLabel}`],
        [item.sku],
        [String(item.quantity), true],
        [formatPrice(item.lineTotal), true],
      ]) {
        const td = document.createElement('td');
        td.textContent = text;
        if (right) td.className = 'right';
        row.append(td);
      }
      return row;
    })
  );

  // Who changed the status, when, and why.
  document.getElementById('timeline').replaceChildren(
    ...order.statusHistory.map((entry) => {
      const li = document.createElement('li');
      const who = entry.changedBy ? ` by ${entry.changedBy.name}` : '';
      li.append(statusBadge(entry.status), ` ${formatDate(entry.at)}${who}${entry.note ? ` – ${entry.note}` : ''}`);
      return li;
    })
  );

  // Only the statuses the server allows next (e.g. a pickup order never shows "Out for delivery").
  const select = form.elements.status;
  select.replaceChildren(...order.allowedNext.map((status) => new Option(statusLabel(status), status)));
  form.hidden = order.allowedNext.length === 0;
  document.getElementById('final-status').hidden = order.allowedNext.length > 0;

  const f = order.fulfillment;
  document.getElementById('fulfillment').textContent =
    f.method === 'pickup'
      ? `Pickup at ${f.pickupLocation}`
      : `Delivery to ${f.address.line1}, ${f.address.city} ${f.address.province} ${f.address.postalCode}`;
  showTotals(document.getElementById('totals'), order, { showShipping: f.method === 'delivery', couponCode: order.couponCode });
  document.getElementById('paid').textContent = `Paid with ${order.payment.brand} •••• ${order.payment.last4}`;
  document.getElementById('order').hidden = false;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const status = form.elements.status.value;
  if (status === 'Cancelled' && !confirm('Cancel this order? The items go back to stock.')) return;

  const button = form.querySelector('button');
  button.disabled = true;
  formStatus.className = 'status';
  try {
    const body = { status };
    if (form.elements.note.value.trim()) body.note = form.elements.note.value.trim();
    showOrder(await api(`/api/admin/orders/${orderId}/status`, { method: 'PATCH', body }));
    formStatus.textContent =
      status === 'ReadyForPickup' ? 'Updated. The customer is being emailed that the order is ready.' : 'Status updated.';
    form.elements.note.value = '';
  } catch (err) {
    formStatus.textContent = err.message; // e.g. 409 for a change that is not allowed
    formStatus.classList.add('error');
  } finally {
    button.disabled = false;
  }
});

async function loadOrder() {
  const admin = await adminReady; // from layout.js
  if (!admin) return;
  statusEl.textContent = 'Loading…';
  try {
    showOrder(await api(`/api/admin/orders/${encodeURIComponent(orderId)}`));
    statusEl.textContent = '';
  } catch (err) {
    statusEl.textContent = err.message;
    statusEl.classList.add('error');
  }
}

loadOrder();
