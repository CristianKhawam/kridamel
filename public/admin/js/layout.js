// Header and footer for EVERY admin page.
// Change the menu or the footer here once and all admin pages update.
// Each page only needs <header id="site-header" class="site-header"></header>
// and <footer id="site-footer" class="site-footer"></footer>.

document.getElementById('site-header').innerHTML = `
  <a class="logo" href="/admin/"><img src="/images/logo.png" alt="KRIDAMEL" width="96" height="44"> Admin</a>
  <nav>
    <a href="/admin/">Dashboard</a>
    <a href="/admin/products.html">Products</a>
    <a href="/admin/categories.html">Categories</a>
    <a href="/admin/brands-tags.html">Brands &amp; tags</a>
    <a href="/admin/coupons.html">Coupons</a>
    <a href="/admin/orders.html">Orders</a>
    <a href="/admin/inventory.html">Inventory</a>
    <a href="/admin/reports.html">Reports</a>
    <a href="/customer/">View store</a>
    <button id="logout" class="link-button" type="button">Log out</button>
  </nav>`;

// Same team and school note as the customer footer (customer/js/layout.js).
document.getElementById('site-footer').innerHTML = `
  <p>© 2026 KRIDAMEL · Admin panel · Prices in CAD</p>
  <p>Website by
    <a href="https://github.com/CristianKhawam" target="_blank" rel="noopener">Cristian Khawam</a>,
    <a href="https://github.com/dima-hadla" target="_blank" rel="noopener">Dima Hadla</a> &amp;
    <a href="https://github.com/ArnaudArmel" target="_blank" rel="noopener">Arnaud Armel</a>
    · <a href="https://github.com/CristianKhawam/kridamel" target="_blank" rel="noopener">Source code on GitHub</a></p>
  <p class="footer-note">School project for SODV1251 – Bow Valley College. KRIDAMEL is not a real store:
    products, brands and prices are fictitious and no real payments are made.</p>`;

// "Skip to content": the first thing the Tab key reaches, so keyboard users can jump over the menu.
document.querySelector('main').id = 'main-content';
document.body.insertAdjacentHTML('afterbegin', '<a class="skip-link" href="#main-content">Skip to content</a>');

// Underline the menu link of the page we are on.
for (const link of document.querySelectorAll('#site-header nav a')) {
  if (link.pathname === location.pathname) link.setAttribute('aria-current', 'page');
}

document.getElementById('logout').addEventListener('click', async () => {
  await api('/api/auth/logout', { method: 'POST' });
  location.href = '/customer/';
});

// Only admins should use these pages. The REAL protection is on the server: every /api/admin
// route answers 401 or 403. This check only sends other people to the right page.
// Page scripts wait for it:  const admin = await adminReady; if (!admin) return;
const adminReady = api('/api/auth/me')
  .then(({ user }) => {
    if (user.role === 'admin') return user;
    location.href = '/customer/'; // a customer is logged in
    return null;
  })
  .catch((err) => {
    if (err.status === 401) {
      location.href = `/customer/login.html?next=${encodeURIComponent(location.pathname + location.search)}`;
    }
    return null;
  });
