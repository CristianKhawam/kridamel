// Script for admin/categories.html: list, create and edit categories (up to three levels: Clothing › Women › Dresses).
// Categories are never deleted: unticking "Active" hides them (and their products) from the store.
const statusEl = document.getElementById('status');
const form = document.getElementById('category-form');
const formStatus = document.getElementById('form-status');
let categories = [];
let editing = null; // the category being edited, or null for a new one

function categoryRow(category) {
  const tr = document.createElement('tr');
  if (!category.isActive) tr.className = 'inactive';
  const cell = (content) => {
    const td = document.createElement('td');
    td.append(content);
    return td;
  };
  const swatch = document.createElement('span');
  swatch.className = 'swatch';
  swatch.style.background = category.themeColor || 'transparent';
  swatch.title = category.themeColor || 'no colour';

  const edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'btn secondary';
  edit.textContent = 'Edit';
  edit.addEventListener('click', () => startEditing(category));

  tr.append(
    cell(categoryPath(category)),
    cell(category.slug),
    cell(swatch),
    cell(category.isActive ? 'Active' : 'Inactive'),
    cell(edit)
  );
  return tr;
}

// "Clothing › Women › Dresses": the category with the ones above it.
const categoryPath = (c) => [c.parent?.parent?.name, c.parent?.name, c.name].filter(Boolean).join(' › ');

// Up to three levels (Clothing › Women › Dresses), so only the first two levels can be parents.
// The server also checks the levels below the category being edited.
function fillParents() {
  const select = form.elements.parent;
  select.length = 1; // keep "None"
  for (const c of categories.filter((c) => !c.parent?.parent && c._id !== editing?._id)) select.add(new Option(categoryPath(c), c._id));
}

function startEditing(category) {
  editing = category;
  fillParents();
  const el = form.elements;
  document.getElementById('form-title').textContent = `Edit: ${category.name}`;
  el.name.value = category.name;
  el.slug.value = category.slug;
  el.parent.value = category.parent ? category.parent._id : '';
  el.description.value = category.description || '';
  el.themeColor.value = category.themeColor || '#2b4c7e';
  el.cardImageUrl.value = category.cardImageUrl || '';
  el.bannerImageUrl.value = category.bannerImageUrl || '';
  el.isActive.checked = category.isActive;
  clearFieldErrors(form);
  formStatus.textContent = '';
  el.name.focus();
}

function startNew() {
  editing = null;
  form.reset();
  fillParents();
  document.getElementById('form-title').textContent = 'New category';
  clearFieldErrors(form);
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
    name: el.name.value.trim(),
    slug: el.slug.value.trim() || undefined,
    parent: el.parent.value || null,
    description: el.description.value.trim(),
    themeColor: el.themeColor.value,
    cardImageUrl: el.cardImageUrl.value.trim(),
    bannerImageUrl: el.bannerImageUrl.value.trim(),
    isActive: el.isActive.checked,
  };
  try {
    const saved = editing
      ? await api(`/api/admin/categories/${editing._id}`, { method: 'PUT', body })
      : await api('/api/admin/categories', { method: 'POST', body });
    await loadCategories();
    startNew();
    formStatus.textContent = `Saved "${saved.name}".`;
  } catch (err) {
    formStatus.textContent = err.message; // e.g. "A category with this name already exists here"
    formStatus.classList.add('error');
    showFieldErrors(form, err.details);
  } finally {
    button.disabled = false;
  }
});

async function loadCategories() {
  categories = await api('/api/admin/categories');
  document.getElementById('rows').replaceChildren(...categories.map(categoryRow));
  statusEl.textContent = `${categories.length} categories`;
}

async function loadPage() {
  const admin = await adminReady; // from layout.js
  if (!admin) return;
  statusEl.textContent = 'Loading…';
  try {
    await loadCategories();
    fillParents();
  } catch (err) {
    statusEl.textContent = err.message;
    statusEl.classList.add('error');
  }
}

loadPage();
