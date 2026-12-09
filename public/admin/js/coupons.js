// Script for admin/coupons.html: list, create and edit coupons.
// Coupons are never deleted (old orders show their code): untick "Active" to stop one.
// The form uses dollars; the API uses cents for "fixed" coupons and the minimum subtotal.
const statusEl = document.getElementById('status');
const form = document.getElementById('coupon-form');
const formStatus = document.getElementById('form-status');
let editing = null;

const toCents = (dollars) => (dollars === '' ? undefined : Math.round(Number(dollars) * 100));
const discountText = (c) => (c.type === 'percent' ? `${c.value}% off` : `${formatPrice(c.value)} off`);
// The last day as YYYY-MM-DD in Calgary time (the API stores the end of that day).
const lastDay = (iso) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Edmonton' });

function couponRow(coupon) {
  const tr = document.createElement('tr');
  if (!coupon.isActive) tr.className = 'inactive';
  const cell = (content, className) => {
    const td = document.createElement('td');
    if (className) td.className = className;
    td.append(content);
    return td;
  };
  const edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'btn secondary';
  edit.textContent = 'Edit';
  edit.addEventListener('click', () => startEditing(coupon));

  tr.append(
    cell(coupon.code),
    cell(discountText(coupon)),
    cell(coupon.minSubtotal ? formatPrice(coupon.minSubtotal) : '–'),
    cell(coupon.expiresAt ? lastDay(coupon.expiresAt) : 'Never'),
    cell(`${coupon.usedCount}${coupon.maxUses ? ` / ${coupon.maxUses}` : ''}`, 'right'),
    cell(coupon.isActive ? 'Active' : 'Inactive'),
    cell(edit)
  );
  return tr;
}

function startEditing(coupon) {
  editing = coupon;
  const el = form.elements;
  document.getElementById('form-title').textContent = `Edit: ${coupon.code}`;
  el.code.value = coupon.code;
  el.type.value = coupon.type;
  el.value.value = coupon.type === 'percent' ? coupon.value : (coupon.value / 100).toFixed(2);
  el.minSubtotal.value = coupon.minSubtotal ? (coupon.minSubtotal / 100).toFixed(2) : '';
  el.expiresAt.value = coupon.expiresAt ? lastDay(coupon.expiresAt) : '';
  el.maxUses.value = coupon.maxUses || '';
  el.isActive.checked = coupon.isActive;
  clearFieldErrors(form);
  formStatus.textContent = '';
  el.code.focus();
}

function startNew() {
  editing = null;
  form.reset();
  clearFieldErrors(form);
  document.getElementById('form-title').textContent = 'New coupon';
}
document.getElementById('new').addEventListener('click', () => {
  startNew();
  formStatus.textContent = '';
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const el = form.elements;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  clearFieldErrors(form);
  formStatus.className = 'status';
  const body = {
    code: el.code.value.trim(),
    type: el.type.value,
    value: el.type.value === 'percent' ? Number(el.value.value) : toCents(el.value.value),
    minSubtotal: toCents(el.minSubtotal.value) ?? 0,
    expiresAt: el.expiresAt.value || undefined,
    maxUses: el.maxUses.value ? Number(el.maxUses.value) : undefined,
    isActive: el.isActive.checked,
  };
  try {
    const saved = editing
      ? await api(`/api/admin/coupons/${editing._id}`, { method: 'PUT', body })
      : await api('/api/admin/coupons', { method: 'POST', body });
    await loadCoupons();
    startNew();
    formStatus.textContent = `Saved ${saved.code}.`;
  } catch (err) {
    formStatus.textContent = err.message; // e.g. "A coupon with this code already exists"
    formStatus.classList.add('error');
    showFieldErrors(form, err.details);
  } finally {
    button.disabled = false;
  }
});

async function loadCoupons() {
  const coupons = await api('/api/admin/coupons');
  document.getElementById('rows').replaceChildren(...coupons.map(couponRow));
  statusEl.textContent = `${coupons.length} coupons`;
}

async function loadPage() {
  const admin = await adminReady; // from layout.js
  if (!admin) return;
  statusEl.textContent = 'Loading…';
  try {
    await loadCoupons();
  } catch (err) {
    statusEl.textContent = err.message;
    statusEl.classList.add('error');
  }
}

loadPage();
