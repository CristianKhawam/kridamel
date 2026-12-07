// Script for forgot-password.html
const form = document.getElementById('forgot-form');
const statusEl = document.getElementById('status');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = form.querySelector('button');
  button.disabled = true;
  statusEl.className = 'status';
  clearFieldErrors(form);
  try {
    const { message } = await api('/api/auth/forgot-password', { method: 'POST', body: { email: form.elements.email.value.trim() } });
    statusEl.textContent = `${message} Check your spam folder too.`; // same message whether the email exists or not
    form.reset();
  } catch (err) {
    statusEl.textContent = err.message;
    statusEl.classList.add('error');
    showFieldErrors(form, err.details);
  } finally {
    button.disabled = false;
  }
});
