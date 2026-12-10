// Header and footer for EVERY customer page.
// Change the menu or the footer here once and all customer pages update.
// Each page only needs <header id="site-header" class="site-header"></header>
// and <footer id="site-footer" class="site-footer"></footer>.

document.getElementById('site-header').innerHTML = `
  <a class="logo" href="/customer/"><img src="/images/logo.png" alt="KRIDAMEL – home" width="96" height="44"></a>
  <nav>
    <a href="/customer/category.html?slug=clothing">Clothing</a>
    <a href="/customer/category.html?slug=electronics">Electronics</a>
    <a href="/customer/category.html?slug=sports">Sports</a>
  </nav>
  <nav>
    <a id="account-link" href="/customer/login.html">Log in</a>
    <a href="/customer/orders.html">Orders</a>
    <a id="cart-link" href="/customer/cart.html">Cart</a>
  </nav>`;

document.getElementById('site-footer').innerHTML = `
  <p>© 2026 KRIDAMEL · Your World. Your Store. · Prices in CAD</p>
  <p>Website by
    <a href="https://github.com/CristianKhawam" target="_blank" rel="noopener">Cristian Khawam</a>,
    <a href="https://github.com/dima-hadla" target="_blank" rel="noopener">Dima Hadla</a> &amp;
    <a href="https://github.com/ArnaudArmel" target="_blank" rel="noopener">Arnaud Armel</a>
    · <a href="https://github.com/CristianKhawam/kridamel" target="_blank" rel="noopener">Source code on GitHub</a></p>
  <p>Category images: simple placeholder drawings made with AI. Product photos: from our project catalog, with real brand names and logos replaced.</p>
  <p class="footer-note">School project for SODV1251 – Bow Valley College. KRIDAMEL is not a real store:
    products, brands and prices are fictitious and no real payments are made.</p>`;

// "Skip to content": the first thing the Tab key reaches, so keyboard users can jump over the menu.
document.querySelector('main').id = 'main-content';
document.body.insertAdjacentHTML('afterbegin', '<a class="skip-link" href="#main-content">Skip to content</a>');

// Underline the menu link of the page we are on.
for (const link of document.querySelectorAll('#site-header nav a')) {
  if (link.pathname + link.search === location.pathname + location.search) {
    link.setAttribute('aria-current', 'page');
  }
}

// Who is logged in? The logged-in user, or null for a visitor.
// Pages that need a login wait for it:  const user = await sessionReady;
const sessionReady = api('/api/auth/me')
  .then((data) => data.user)
  .catch(() => null);

sessionReady.then((user) => {
  if (!user) return;
  refreshCartCount();
  const account = document.getElementById('account-link');
  account.href = '/customer/account.html';
  account.textContent = `Hi, ${user.name.split(' ')[0]}`;
  if (user.role === 'admin') {
    const admin = document.createElement('a');
    admin.href = '/admin/';
    admin.textContent = 'Admin';
    account.before(admin);
  }
});

// Sends a visitor to the login page and brings them back here afterwards.
function goToLogin() {
  location.href = `/customer/login.html?next=${encodeURIComponent(location.pathname + location.search)}`;
}

// The page that sent the visitor to log in (?next=…), or null. Only paths of OUR site are accepted
// ("/..."), never "//other-site.com", so nobody can build a link that sends people to another website.
function safeNextPage() {
  const next = new URLSearchParams(location.search).get('next');
  return next && next.startsWith('/') && !next.startsWith('//') ? next : null;
}

// After login or registration: a short welcome message, then the right page.
// Admins → dashboard, a safe ?next= page → back there, everyone else → the store home page.
const WELCOME_SECONDS = 3;
function welcomeAndRedirect(user, statusEl, isNewAccount) {
  const firstName = user.name.split(' ')[0];
  const next = user.role === 'admin' ? '/admin/' : safeNextPage() || '/customer/';
  const where = user.role === 'admin' ? 'the admin dashboard' : next === '/customer/' ? 'the store' : 'where you were';
  statusEl.className = 'status welcome';
  statusEl.textContent = `${isNewAccount ? `Welcome to KRIDAMEL, ${firstName}! Your account is ready.` : `Welcome back, ${firstName}!`} Taking you to ${where}…`;
  setTimeout(() => { location.href = next; }, WELCOME_SECONDS * 1000);
}

// Shows the number of items in the header: "Cart (3)". Pages call it after changing the cart.
async function refreshCartCount() {
  try {
    const cart = await api('/api/cart');
    const count = cart.items.reduce((sum, item) => sum + item.quantity, 0);
    document.getElementById('cart-link').textContent = count ? `Cart (${count})` : 'Cart';
  } catch {
    // not logged in: keep "Cart"
  }
}
