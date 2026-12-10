// Script for admin/index.html (dashboard).
const statusEl = document.getElementById('status');

function statCard(label, value) {
  const card = document.createElement('div');
  card.className = 'card stat';
  const number = document.createElement('strong');
  number.textContent = value;
  const text = document.createElement('span');
  text.textContent = label;
  card.append(number, text);
  return card;
}

async function loadDashboard() {
  const admin = await adminReady; // from layout.js; null = not an admin (already redirected)
  if (!admin) return;

  statusEl.textContent = 'Loading…';
  try {
    const stats = await api('/api/admin/stats');
    document.getElementById('stats').replaceChildren(
      statCard('Active products', stats.products),
      statCard('Customers', stats.customers),
      statCard('Variants low or out of stock', stats.lowStockVariants),
      statCard('Open orders (to prepare)', stats.openOrders),
      statCard(`Sales, last 30 days (${stats.ordersLast30Days} orders)`, formatPrice(stats.revenueLast30Days))
    );
    statusEl.textContent = `Welcome, ${admin.name}.`;
  } catch (err) {
    statusEl.textContent = `Could not load the dashboard: ${err.message}`;
    statusEl.classList.add('error');
  }
}

loadDashboard();
