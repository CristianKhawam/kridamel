// Script for admin/inventory.html: stock per variant and manual adjustments.
const params = new URLSearchParams(location.search);
const statusEl = document.getElementById('status');
const filters = document.getElementById('filters');
const adjustForm = document.getElementById('adjust-form');
const adjustStatus = document.getElementById('adjust-status');
let selected = null; // the row being adjusted

filters.elements.show.value = params.get('show') || 'all';
filters.elements.q.value = params.get('q') || '';

const STATE_TEXT = { out: 'Out of stock', low: 'Low', ok: '' };

function inventoryRow(row) {
  const tr = document.createElement('tr');
  tr.className = `stock-${row.state}`; // low and out-of-stock rows are highlighted in admin.css
  const cell = (text, className) => {
    const td = document.createElement('td');
    if (className) td.className = className;
    td.textContent = text;
    return td;
  };
  const stock = cell(`${row.stock}${STATE_TEXT[row.state] ? ` · ${STATE_TEXT[row.state]}` : ''}`, 'right');

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'btn secondary';
  button.textContent = 'Adjust';
  button.addEventListener('click', () => selectRow(row));
  const actions = document.createElement('td');
  actions.append(button);

  tr.append(cell(row.productName + (row.productActive ? '' : ' (inactive)')), cell(row.variantLabel), cell(row.sku), stock, actions);
  return tr;
}

function selectRow(row) {
  selected = row;
  document.getElementById('selected').textContent = `${row.productName} – ${row.variantLabel} (${row.sku}): ${row.stock} in stock`;
  adjustForm.hidden = false;
  adjustForm.reset();
  clearFieldErrors(adjustForm);
  adjustStatus.textContent = '';
  adjustForm.elements.change.focus();
}

async function loadRows() {
  const query = new URLSearchParams();
  for (const [name, value] of params) if (value) query.set(name, value);
  statusEl.textContent = 'Loading…';
  try {
    const rows = await api(`/api/admin/inventory?${query}`);
    document.getElementById('rows').replaceChildren(...rows.map(inventoryRow));
    statusEl.textContent = `${rows.length} variant${rows.length === 1 ? '' : 's'}`;
  } catch (err) {
    statusEl.textContent = err.message;
    statusEl.classList.add('error');
  }
}

async function loadHistory() {
  const adjustments = await api('/api/admin/inventory/adjustments');
  document.getElementById('history').replaceChildren(
    ...adjustments.map((a) => {
      const li = document.createElement('li');
      const sign = a.change > 0 ? '+' : '';
      li.textContent = `${formatDate(a.createdAt)} · ${a.product ? a.product.name : ''} (${a.sku}) ${sign}${a.change} → ${a.stockAfter} · ${a.reason}${a.note ? ` – ${a.note}` : ''} · by ${a.adminUser ? a.adminUser.name : '?'}`;
      return li;
    })
  );
}

adjustForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!selected) return;
  const button = adjustForm.querySelector('button');
  button.disabled = true;
  clearFieldErrors(adjustForm);
  adjustStatus.className = 'status';
  try {
    const body = {
      productId: selected.productId,
      variantId: selected.variantId,
      change: Number(adjustForm.elements.change.value),
      reason: adjustForm.elements.reason.value,
    };
    if (adjustForm.elements.note.value.trim()) body.note = adjustForm.elements.note.value.trim();
    const result = await api('/api/admin/inventory/adjustments', { method: 'POST', body });
    adjustStatus.textContent = `Saved. ${selected.sku} now has ${result.stock} in stock.`;
    selected = { ...selected, stock: result.stock };
    document.getElementById('selected').textContent = `${selected.productName} – ${selected.variantLabel} (${selected.sku}): ${result.stock} in stock`;
    adjustForm.reset();
    await Promise.all([loadRows(), loadHistory()]);
  } catch (err) {
    adjustStatus.textContent = err.message; // e.g. "Stock cannot go below 0"
    adjustStatus.classList.add('error');
    showFieldErrors(adjustForm, err.details);
  } finally {
    button.disabled = false;
  }
});

async function loadInventory() {
  const admin = await adminReady; // from layout.js
  if (!admin) return;
  await loadRows();
  loadHistory().catch(() => {});
}

loadInventory();
