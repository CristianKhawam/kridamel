// Script for admin/orders.html: every order, with filters from the URL.
const params = new URLSearchParams(location.search);
const statusEl = document.getElementById('status');
const form = document.getElementById('filters');

// Keep the chosen filters selected after the page reloads.
for (const name of ['status', 'from', 'to', 'q']) {
  form.elements[name].value = params.get(name) || '';
}

function orderRow(order) {
  const row = document.createElement('tr');
  const cell = (content, className) => {
    const td = document.createElement('td');
    if (className) td.className = className;
    td.append(content);
    return td;
  };
  const link = document.createElement('a');
  link.href = `/admin/order-detail.html?id=${order._id}`;
  link.textContent = order.orderNumber;
  row.append(
    cell(link),
    cell(formatDate(order.createdAt)),
    cell(order.user ? `${order.user.name} (${order.user.email})` : '—'),
    cell(order.fulfillment.method === 'pickup' ? 'Pickup' : 'Delivery'),
    cell(statusBadge(order.status)),
    cell(formatPrice(order.total), 'right')
  );
  return row;
}

function showPagination(page, totalPages) {
  const links = [];
  const pageLink = (number, text) => {
    const copy = new URLSearchParams(params);
    copy.set('page', number);
    const link = document.createElement('a');
    link.href = `?${copy}`;
    link.textContent = text;
    return link;
  };
  if (page > 1) links.push(pageLink(page - 1, '← Previous'));
  if (totalPages > 1) {
    const info = document.createElement('span');
    info.textContent = `Page ${page} of ${totalPages}`;
    links.push(info);
  }
  if (page < totalPages) links.push(pageLink(page + 1, 'Next →'));
  document.getElementById('pagination').replaceChildren(...links);
}

async function loadOrders() {
  const admin = await adminReady; // from layout.js
  if (!admin) return;

  // Only send the filters that have a value.
  const query = new URLSearchParams();
  for (const [name, value] of params) if (value) query.set(name, value);

  statusEl.textContent = 'Loading…';
  try {
    const result = await api(`/api/admin/orders?${query}`);
    document.getElementById('order-rows').replaceChildren(...result.items.map(orderRow));
    showPagination(result.page, result.totalPages);
    statusEl.textContent = `${result.total} order${result.total === 1 ? '' : 's'}`;
  } catch (err) {
    statusEl.textContent = err.message;
    statusEl.classList.add('error');
  }
}

loadOrders();
