// Script for admin/reports.html?from=YYYY-MM-DD&to=YYYY-MM-DD (empty = the last 30 days).
// The server calculates every number from the orders in the database; this page only shows them.
// "Print" uses the browser's print window; admin.css has a clean print layout (@media print).
const params = new URLSearchParams(location.search);
const statusEl = document.getElementById('status');
const filters = document.getElementById('filters');

document.getElementById('print').addEventListener('click', () => window.print());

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

// Table rows from a list: each value of `columns(item)` is one cell; numbers are aligned right.
function fillTable(id, items, columns, emptyText) {
  const rows = items.map((item) => {
    const tr = document.createElement('tr');
    for (const [value, right] of columns(item)) {
      const td = document.createElement('td');
      if (right) td.className = 'right';
      td.textContent = value;
      tr.append(td);
    }
    return tr;
  });
  if (rows.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 3;
    td.className = 'muted';
    td.textContent = emptyText;
    tr.append(td);
    rows.push(tr);
  }
  document.getElementById(id).replaceChildren(...rows);
}

function showReport(r) {
  filters.elements.from.value = r.from;
  filters.elements.to.value = r.to;
  document.getElementById('period').textContent = `KRIDAMEL · ${r.from} to ${r.to} · cancelled orders not included · printed ${new Date().toLocaleString('en-CA')}`;

  const t = r.totals;
  document.getElementById('summary').replaceChildren(
    statCard('Orders', t.orders),
    statCard('Total sales (with tax and delivery)', formatPrice(t.revenue)),
    statCard('Average order', formatPrice(t.averageOrder)),
    statCard('Discounts given', formatPrice(t.discount)),
    statCard('GST collected', formatPrice(t.tax)),
    statCard('Delivery fees', formatPrice(t.shipping))
  );

  fillTable('by-day', r.byDay, (d) => [[d.day], [d.orders, true], [formatPrice(d.revenue), true]], 'No sales in these dates.');
  fillTable('best-sellers', r.bestSellers, (p) => [[p.name], [p.units, true], [formatPrice(p.revenue), true]], 'No sales in these dates.');
  fillTable('by-category', r.byCategory, (c) => [[c.category], [c.units, true], [formatPrice(c.revenue), true]], 'No sales in these dates.');

  const inv = r.inventory;
  document.getElementById('inventory').replaceChildren(
    statCard('Variants', inv.variants),
    statCard('Units in stock', inv.units),
    statCard('Out of stock', inv.outOfStock),
    statCard('Low stock', inv.lowStock),
    statCard('Stock value (selling price)', formatPrice(inv.stockValue))
  );
  document.getElementById('report').hidden = false;
}

async function loadReport() {
  const admin = await adminReady; // from layout.js
  if (!admin) return;
  const query = new URLSearchParams();
  for (const name of ['from', 'to']) if (params.get(name)) query.set(name, params.get(name));
  statusEl.textContent = 'Loading…';
  try {
    showReport(await api(`/api/admin/reports?${query}`));
    statusEl.textContent = '';
  } catch (err) {
    statusEl.textContent = err.message; // e.g. "Invalid dates"
    statusEl.classList.add('error');
    showFieldErrors(filters, err.details);
  }
}

loadReport();
