// "Upload photo" and "Photo library" buttons under every image field marked with data-photo-field.
// Load it after /js/api.js and /admin/js/layout.js on pages that have image fields.
// The chosen photo's URL goes into the field: a textarea (product images, one per line) gets it as
// a new line, an input gets it as its value. The admin can still type or paste a URL by hand.
// Uploaded photos are saved in the database (see server/models/Photo.js).

const MAX_SIDE = 1200; // photos are made at most 1200 px wide/high before uploading, to stay under 1 MB

let currentField = null; // the field that opened the library
let libraryData = null; // the library list, loaded once (cleared after an upload)

function usePhoto(field, url) {
  if (field.tagName === 'TEXTAREA') field.value = [field.value.trim(), url].filter(Boolean).join('\n');
  else field.value = url;
  field.dispatchEvent(new Event('input', { bubbles: true }));
}

// Draws the picture on a canvas at a smaller size and returns it as a new file (JPG, or PNG for PNGs
// so a transparent logo stays transparent).
async function shrinkPhoto(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
  return new Promise((resolve) => canvas.toBlob(resolve, type, 0.85));
}

async function uploadPhoto(file) {
  const photo = await shrinkPhoto(file);
  // The body is the image itself (not JSON), so this uses fetch() instead of api().
  const res = await fetch(`/api/admin/photos?name=${encodeURIComponent(file.name)}`, {
    method: 'POST',
    headers: { 'Content-Type': photo.type },
    body: photo,
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => null);
  if (res.status === 413) throw new Error('This photo is too big (the limit is 1 MB).');
  if (!res.ok) throw new Error((data && data.error) || `Upload failed (${res.status})`);
  libraryData = null;
  return data.url;
}

// ---------- The photo library (one <dialog> shared by every field on the page) ----------
const library = document.createElement('dialog');
library.className = 'photo-library';
library.setAttribute('aria-labelledby', 'photo-library-title');
library.innerHTML = `
  <div class="photo-library-top">
    <h2 id="photo-library-title">Photo library</h2>
    <button class="btn" type="button" data-close>Close</button>
  </div>
  <label>Search <input type="search" placeholder="jacket, black, logo…" autofocus></label>
  <p class="status" role="status"></p>
  <h3>Uploaded photos</h3>
  <div class="photo-grid" data-group="uploaded"></div>
  <h3>Project photos</h3>
  <div class="photo-grid" data-group="project"></div>`;
document.body.append(library);

const searchInput = library.querySelector('input');
const libraryStatus = library.querySelector('.status');

library.querySelector('[data-close]').addEventListener('click', () => library.close());

function photoButton(url, caption) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.url = url;
  button.title = url;
  const img = document.createElement('img');
  img.src = url;
  img.alt = caption;
  img.loading = 'lazy';
  const text = document.createElement('span');
  text.textContent = caption;
  button.append(img, text);
  return button;
}

function showLibrary(data) {
  const uploaded = library.querySelector('[data-group="uploaded"]');
  const project = library.querySelector('[data-group="project"]');
  uploaded.replaceChildren(...data.uploaded.map((photo) => photoButton(photo.url, photo.name || 'Uploaded photo')));
  // "/images/products/wool-toque/black-1.jpg" is shown as "wool-toque/black-1".
  project.replaceChildren(...data.project.map((url) => photoButton(url, url.replace(/^\/images\/(products\/)?/, '').replace(/\.\w+$/, ''))));
  if (data.uploaded.length === 0) uploaded.textContent = 'No uploaded photos yet.';
}

async function openLibrary(field) {
  currentField = field;
  searchInput.value = '';
  filterLibrary();
  library.showModal();
  if (libraryData) return;
  libraryStatus.textContent = 'Loading photos…';
  try {
    libraryData = await api('/api/admin/photos');
    showLibrary(libraryData);
    libraryStatus.textContent = '';
  } catch (err) {
    libraryStatus.textContent = err.message;
  }
}

function filterLibrary() {
  const words = searchInput.value.trim().toLowerCase();
  for (const button of library.querySelectorAll('.photo-grid button')) {
    button.hidden = !button.textContent.toLowerCase().includes(words);
  }
  if (libraryData) libraryStatus.textContent = library.querySelector('.photo-grid button:not([hidden])') ? '' : 'No photos match your search.';
}
searchInput.addEventListener('input', filterLibrary);

library.addEventListener('click', (event) => {
  const button = event.target.closest('.photo-grid button');
  if (!button) return;
  usePhoto(currentField, button.dataset.url);
  library.close();
  currentField.focus();
});

// ---------- The two buttons under each image field ----------
for (const field of document.querySelectorAll('[data-photo-field]')) {
  const actions = document.createElement('div');
  actions.className = 'photo-actions';
  actions.innerHTML = `
    <button class="btn" type="button" data-upload>Upload photo</button>
    <button class="btn" type="button" data-library>Photo library</button>
    <input type="file" accept="image/jpeg,image/png,image/webp" hidden>
    <small class="status" role="status"></small>`;
  (field.closest('label') || field).after(actions);

  const fileInput = actions.querySelector('input');
  const status = actions.querySelector('.status');

  // A real button opens the hidden file picker, so it also works with the keyboard.
  actions.querySelector('[data-upload]').addEventListener('click', () => fileInput.click());
  actions.querySelector('[data-library]').addEventListener('click', () => openLibrary(field));

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    status.className = 'status';
    status.textContent = `Uploading ${file.name}…`;
    try {
      usePhoto(field, await uploadPhoto(file));
      status.textContent = `${file.name} uploaded.`;
    } catch (err) {
      status.className = 'status error';
      status.textContent = err.message;
    }
    fileInput.value = ''; // so the same file can be chosen again
  });
}
