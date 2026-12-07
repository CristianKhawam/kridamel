// Script for login.html (optionally login.html?next=/customer/cart.html)
const form = document.getElementById('login-form');
const statusEl = document.getElementById('status');

// Keep the "next" page when the visitor goes to register instead.
document.getElementById('register-link').href = `/customer/register.html${location.search}`;

form.addEventListener('submit', async (event) => {
  event.preventDefault(); // we send the form with JavaScript instead of reloading the page
  const button = form.querySelector('button');
  button.disabled = true;
  statusEl.className = 'status';
  statusEl.textContent = 'Logging in…';

  try {
    const { user } = await api('/api/auth/login', {
      method: 'POST',
      body: { email: form.elements.email.value, password: form.elements.password.value },
    });
    // Welcome message for a few seconds, then the right page (see layout.js).
    // The button stays disabled, so the form cannot be sent twice while waiting.
    welcomeAndRedirect(user, statusEl, false);
  } catch (err) {
    statusEl.textContent = err.message; // e.g. "Invalid email or password"
    statusEl.classList.add('error');
    button.disabled = false;
  }
});
