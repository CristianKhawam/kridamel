// Script for reset-password.html?token=… (the link that arrives by email)
const form = document.getElementById('reset-form');
const statusEl = document.getElementById('status');
const token = new URLSearchParams(location.search).get('token');

function showMessage(text, isError) {
  statusEl.textContent = text;
  statusEl.className = isError ? 'status error' : 'status';
}

if (!token) {
  showMessage('This page only works from the link in the reset email.', true);
  form.querySelector('button').disabled = true;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearFieldErrors(form);
  if (form.elements.password.value !== form.elements.repeat.value) {
    showFieldErrors(form, [{ field: 'repeat', message: 'does not match the new password' }]);
    return;
  }

  const button = form.querySelector('button');
  button.disabled = true;
  try {
    const { message } = await api('/api/auth/reset-password', {
      method: 'POST',
      body: { token, password: form.elements.password.value },
    });
    showMessage(`${message} `, false);
    const link = document.createElement('a');
    link.href = '/customer/login.html';
    link.textContent = 'Log in';
    statusEl.append(link);
    form.reset();
  } catch (err) {
    // 400: expired, already used or wrong link; or the password is too short.
    showMessage(err.message, true);
    showFieldErrors(form, err.details);
    button.disabled = false;
  }
});
