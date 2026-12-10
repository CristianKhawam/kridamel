// Script for category.html?slug=clothing
// The filters live in the page URL (the form is a normal GET form), so a filtered page can be
// reloaded, bookmarked or shared. This script reads the URL, asks the API and shows the results.
const params = new URLSearchParams(location.search);
const slug = params.get('slug');
const PAGE_SIZES = [8, 12, 24, 48]; // choices in the "Per page" box (the API allows up to 48)
const pageSize = PAGE_SIZES.includes(Number(params.get('perPage'))) ? Number(params.get('perPage')) : 24; // 24 unless the customer picks another

const statusEl = document.getElementById('status');
const form = document.getElementById('filters');
let priceRange = null; // real cheapest and most expensive price in dollars, e.g. { min: 19, max: 500 }

// Quick price ranges in dollars: [text, min, max] ('' = no limit).
const PRICE_RANGES = [
  ['Under $25', '', '24.99'],
  ['$25 – $50', '25', '49.99'],
  ['$50 – $100', '50', '99.99'],
  ['$100 & up', '100', ''],
];

// true for light colours like #fde68a (dark text reads better on them), false for dark ones like #2b4c7e.
// Uses the standard "relative luminance" formula for colour contrast (WCAG).
function isLightColor(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179;
}

// Banner, parent link and subcategory chips.
function showCategory(category) {
  document.title = `${category.name} · KRIDAMEL`;
  const banner = document.getElementById('banner');
  banner.style.setProperty('--theme', category.themeColor);
  // A light colour (chosen in the admin panel) gets dark text, so the banner is always readable.
  if (category.themeColor && isLightColor(category.themeColor)) banner.style.color = '#111827';
  // The banner image saved in the admin panel (a subcategory without one uses the one above it).
  const bannerImage = category.bannerImageUrl || category.parent?.bannerImageUrl || category.parent?.parent?.bannerImageUrl;
  if (bannerImage) banner.style.setProperty('--banner-image', `url("${bannerImage}")`);
  banner.hidden = false;
  document.getElementById('category-name').textContent = category.name;
  document.getElementById('category-description').textContent = category.description || '';

  if (category.parent) {
    const parentLink = document.getElementById('parent-link');
    parentLink.href = `?slug=${encodeURIComponent(category.parent.slug)}`;
    parentLink.textContent = `← ${category.parent.name}`;
    parentLink.hidden = false;
  }

  const chips = category.children.map((child) => {
    const chip = document.createElement('a');
    chip.className = 'chip';
    chip.href = `?slug=${encodeURIComponent(child.slug)}`;
    chip.textContent = child.name;
    return chip;
  });
  document.getElementById('subcategories').replaceChildren(...chips);
}

// Re-selects the filters that are in the URL (the brands come later, with the products).
function fillForm() {
  form.elements.slug.value = slug;
  form.elements.min.value = params.get('min') || '';
  form.elements.max.value = params.get('max') || '';
  form.elements.inStock.checked = params.get('inStock') === 'true';
  form.elements.sort.value = params.get('sort') || 'newest';
  form.elements.perPage.value = pageSize;
  document.getElementById('clear-filters').href = `?slug=${encodeURIComponent(slug)}`;
  form.hidden = false;
}

// Keeps the min/max boxes sensible: a max above the real maximum becomes the real maximum (999 → 500),
// a min below the real minimum becomes the real minimum, and a min greater than the max is swapped.
// The server checks the numbers again; this only helps the customer.
function fixPriceInputs() {
  const { min, max } = form.elements;
  if (priceRange && min.value !== '' && Number(min.value) < priceRange.min) min.value = priceRange.min;
  if (priceRange && max.value !== '' && Number(max.value) > priceRange.max) max.value = priceRange.max;
  if (min.value !== '' && max.value !== '' && Number(min.value) > Number(max.value)) {
    [min.value, max.value] = [max.value, min.value];
  }
}
form.addEventListener('submit', fixPriceInputs); // runs before the browser builds the new URL

// After fixing the boxes, put the same values in the page URL (without reloading).
// Returns true if something changed, so the products are asked for again.
function syncPriceParams() {
  let changed = false;
  for (const name of ['min', 'max']) {
    const value = form.elements[name].value;
    if ((params.get(name) || '') !== value) {
      if (value) params.set(name, value);
      else params.delete(name);
      changed = true;
    }
  }
  if (changed) history.replaceState(null, '', `?${params}`);
  return changed;
}

// Shows the real range in the boxes ("from $19", "to $500") and limits their arrows to it.
function showPriceRange(rangeInCents) {
  if (!rangeInCents) return;
  priceRange = { min: Math.floor(rangeInCents.min / 100), max: Math.ceil(rangeInCents.max / 100) };
  const { min, max } = form.elements;
  for (const input of [min, max]) {
    input.min = priceRange.min;
    input.max = priceRange.max;
  }
  min.placeholder = `from ${priceRange.min}`;
  max.placeholder = `to ${priceRange.max}`;
}

// The quick price range links. Each one keeps the other filters and goes back to page 1.
function showPriceRanges() {
  const links = PRICE_RANGES.map(([text, min, max]) => {
    const copy = new URLSearchParams(params);
    copy.delete('page');
    for (const [name, value] of [['min', min], ['max', max]]) {
      if (value) copy.set(name, value);
      else copy.delete(name);
    }
    const link = document.createElement('a');
    link.className = 'chip';
    link.href = `?${copy}`;
    link.textContent = text;
    if ((params.get('min') || '') === min && (params.get('max') || '') === max) link.setAttribute('aria-current', 'true');
    return link;
  });
  document.getElementById('price-ranges').replaceChildren(...links);
}

// Turns the page URL into the API query. The form uses dollars; the API uses cents.
function apiQuery() {
  const query = new URLSearchParams({ category: slug, page: params.get('page') || '1', limit: String(pageSize) });
  for (const name of ['brand', 'inStock', 'sort']) {
    if (params.get(name)) query.set(name, params.get(name));
  }
  if (params.get('min')) query.set('minPrice', Math.round(params.get('min') * 100));
  if (params.get('max')) query.set('maxPrice', Math.round(params.get('max') * 100));
  return query;
}

// Page numbers to show: all of them when there are up to 7 pages; otherwise the first, the last
// and the ones next to the current page, with "…" for the gaps: 1 … 4 5 6 … 12
function pageNumbers(page, totalPages) {
  const numbers = [];
  for (let number = 1; number <= totalPages; number++) {
    const shown = totalPages <= 7 || number === 1 || number === totalPages || Math.abs(number - page) <= 1;
    if (shown) numbers.push(number);
    else if (numbers.at(-1) !== '…') numbers.push('…');
  }
  return numbers;
}

// "← Previous  1 2 [3] 4 … 9  Next →" links that keep the current filters.
function showPagination(page, totalPages) {
  const pageLink = (number, text, label) => {
    const copy = new URLSearchParams(params);
    copy.set('page', number);
    const link = document.createElement('a');
    link.href = `?${copy}`;
    link.textContent = text;
    if (label) link.setAttribute('aria-label', label);
    return link;
  };
  const links = [];
  if (totalPages > 1) {
    if (page > 1) links.push(pageLink(page - 1, '← Previous'));
    for (const number of pageNumbers(page, totalPages)) {
      if (number === page || number === '…') {
        const text = document.createElement('span');
        text.textContent = number;
        if (number === page) text.setAttribute('aria-current', 'page');
        links.push(text);
      } else {
        links.push(pageLink(number, number, `Page ${number}`));
      }
    }
    if (page < totalPages) links.push(pageLink(page + 1, 'Next →'));
  }
  document.getElementById('pagination').replaceChildren(...links);
}

// Only the brands of this category with something in stock (the API sends them with the products).
function fillBrands(brands) {
  const brandSelect = form.elements.brand;
  brandSelect.replaceChildren(new Option('All brands', ''));
  for (const brand of brands) brandSelect.add(new Option(brand.name, brand._id));
  brandSelect.value = params.get('brand') || '';
}

async function loadCategoryPage() {
  if (!slug) {
    statusEl.textContent = 'No category selected.';
    return;
  }
  statusEl.textContent = 'Loading…';
  try {
    showCategory(await api(`/api/categories/${encodeURIComponent(slug)}`));
    fillForm();

    fixPriceInputs(); // swaps min and max if needed
    syncPriceParams();
    let result = await api(`/api/products?${apiQuery()}`);
    showPriceRange(result.priceRange);
    fixPriceInputs(); // now it knows the real range: 999 → 500
    if (syncPriceParams()) result = await api(`/api/products?${apiQuery()}`);
    showPriceRanges();
    fillBrands(result.brands);

    showProducts(document.getElementById('products'), result.items, 'No products match these filters.');
    showPagination(result.page, result.totalPages);
    statusEl.textContent = `${result.total} product${result.total === 1 ? '' : 's'}`;
  } catch (err) {
    statusEl.textContent = err.status === 404 ? 'Category not found.' : `Could not load products: ${err.message}`;
    statusEl.classList.add('error');
  }
}

loadCategoryPage();
