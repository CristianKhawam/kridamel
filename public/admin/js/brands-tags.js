// Script for admin/brands-tags.html. Brands and tags work the same way, so one function sets up each:
// a table with an "Edit" button per row, and a form that creates (POST) or edits (PUT) one record.
// Brands are never deleted (products point to them): untick "Active". Unused tags can be deleted.

function cell(content) {
  const td = document.createElement('td');
  td.append(content);
  return td;
}

function button(text, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'btn secondary';
  b.textContent = text;
  b.addEventListener('click', onClick);
  return b;
}

// kind: { url, label, formId, titleId, statusId, rowsId, columns(record), fields, canDelete }
function setUpSection(kind) {
  const form = document.getElementById(kind.formId);
  const formStatus = form.querySelector('.form-status');
  const statusEl = document.getElementById(kind.statusId);
  const title = document.getElementById(kind.titleId);
  let editing = null;

  function startNew() {
    editing = null;
    form.reset();
    clearFieldErrors(form);
    title.textContent = `New ${kind.label}`;
  }

  function startEditing(record) {
    editing = record;
    for (const field of kind.fields) {
      const input = form.elements[field];
      if (input.type === 'checkbox') input.checked = record[field];
      else input.value = record[field] || '';
    }
    clearFieldErrors(form);
    formStatus.textContent = '';
    title.textContent = `Edit: ${record.name}`;
    form.elements.name.focus();
  }

  async function remove(record) {
    if (!confirm(`Delete the ${kind.label} "${record.name}"?`)) return;
    try {
      await api(`${kind.url}/${record._id}`, { method: 'DELETE' });
      statusEl.className = 'status';
      await load();
      statusEl.textContent = `Deleted "${record.name}".`;
    } catch (err) {
      statusEl.textContent = err.message; // e.g. "This tag is used by 3 products…"
      statusEl.className = 'status error';
    }
  }

  async function load() {
    const records = await api(kind.url);
    document.getElementById(kind.rowsId).replaceChildren(
      ...records.map((record) => {
        const tr = document.createElement('tr');
        if (record.isActive === false) tr.className = 'inactive';
        const actions = document.createElement('td');
        actions.className = 'actions';
        actions.append(button('Edit', () => startEditing(record)));
        if (kind.canDelete) actions.append(button('Delete', () => remove(record)));
        tr.append(...kind.columns(record).map(cell), actions);
        return tr;
      })
    );
    statusEl.textContent = `${records.length} ${kind.label}s`;
  }

  form.querySelector('.new').addEventListener('click', () => {
    startNew();
    formStatus.textContent = '';
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    clearFieldErrors(form);
    formStatus.className = 'status form-status';
    const body = {};
    for (const field of kind.fields) {
      const input = form.elements[field];
      body[field] = input.type === 'checkbox' ? input.checked : input.value.trim() || undefined;
    }
    try {
      const saved = editing
        ? await api(`${kind.url}/${editing._id}`, { method: 'PUT', body })
        : await api(kind.url, { method: 'POST', body });
      await load();
      startNew();
      formStatus.textContent = `Saved "${saved.name}".`;
    } catch (err) {
      formStatus.textContent = err.message; // e.g. "A brand with this name already exists"
      formStatus.classList.add('error');
      showFieldErrors(form, err.details);
    } finally {
      submit.disabled = false;
    }
  });

  return load;
}

const loadBrands = setUpSection({
  url: '/api/admin/brands',
  label: 'brand',
  formId: 'brand-form',
  titleId: 'brand-title',
  statusId: 'brand-status',
  rowsId: 'brand-rows',
  fields: ['name', 'logoUrl', 'isActive'],
  columns: (brand) => [brand.name, brand.isActive ? 'Active' : 'Inactive'],
});

const loadTags = setUpSection({
  url: '/api/admin/tags',
  label: 'tag',
  formId: 'tag-form',
  titleId: 'tag-title',
  statusId: 'tag-status',
  rowsId: 'tag-rows',
  fields: ['name', 'slug'],
  columns: (tag) => [tag.name, tag.slug],
  canDelete: true,
});

async function loadPage() {
  const admin = await adminReady; // from layout.js
  if (!admin) return;
  try {
    await Promise.all([loadBrands(), loadTags()]);
  } catch (err) {
    const statusEl = document.getElementById('brand-status');
    statusEl.textContent = err.message;
    statusEl.classList.add('error');
  }
}

loadPage();
