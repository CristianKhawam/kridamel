// Script for orders.html (logged-in customers only): the customer's own orders, newest first.
const statusEl = document.getElementById('status');

function orderRow(order) {
  const row = document.createElement('tr');
  const cell = (content, className) => {
    const td = document.createElement('td');
    if (className) td.className = className;
    td.append(content);
    return td;
  };

  const link = document.createElement('a');
  link.href = `/customer/order-detail.html?id=${order._id}`;
  link.textContent = order.orderNumber;
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);

  row.append(
    cell(link),
    cell(formatDate(order.createdAt)),
    cell(order.fulfillment.method === 'pickup' ? 'Pickup' : 'Delivery'),
    cell(String(itemCount)),
    cell(statusBadge(order.status)),
    cell(formatPrice(order.total), 'right')
  );
  return row;
}

async function loadOrders() {
  const user = await sessionReady; // from layout.js
  if (!user) return goToLogin();
  statusEl.textContent = 'Loading…';
  try {
    const orders = await api('/api/orders/mine');
    document.getElementById('order-rows').replaceChildren(...orders.map(orderRow));
    document.getElementById('orders').hidden = orders.length === 0;
    document.getElementById('empty').hidden = orders.length > 0;
    statusEl.textContent = '';
  } catch (err) {
    statusEl.textContent = err.message;
    statusEl.classList.add('error');
  }
}

loadOrders();
