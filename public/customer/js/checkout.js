// Script for checkout.html (logged-in customers only)
const form = document.getElementById('checkout-form');
const statusEl = document.getElementById('status');
const placeButton = document.getElementById('place-order');

const method = () => form.elements.fulfillmentMethod.value; // 'pickup' or 'delivery'

function showError(message) {
  statusEl.textContent = message;
  statusEl.className = 'status error';
}

// Items and totals for the chosen method. The server adds the delivery fee, so we ask it again
// every time the customer switches between pickup and delivery.
async function loadSummary() {
  const cart = await api(`/api/cart?method=${method()}`);
  if (cart.items.length === 0) {
    document.getElementById('checkout').hidden = true;
    statusEl.textContent = 'Your cart is empty. ';
    const link = document.createElement('a');
    link.href = '/customer/';
    link.textContent = 'Start shopping';
    statusEl.append(link);
    return;
  }
  document.getElementById('summary-items').replaceChildren(
    ...cart.items.map((item) => {
      const li = document.createElement('li');
      li.textContent = `${item.name} (${item.variantLabel}) × ${item.quantity} – ${formatPrice(item.lineTotal)}`;
      return li;
    })
  );
  showTotals(document.getElementById('totals'), cart, { showShipping: method() === 'delivery', couponCode: cart.coupon });
  document.getElementById('checkout').hidden = false;
}

// Delivery shows the address fields, filled with the account's address (they can be changed).
function fillAddress(user) {
  const address = user.addresses.find((a) => a.isDefault) || user.addresses[0];
  if (!address) return;
  for (const part of ['line1', 'city', 'province', 'postalCode']) {
    form.elements[`address.${part}`].value = address[part];
  }
}

form.addEventListener('change', async (event) => {
  if (event.target.name !== 'fulfillmentMethod') return;
  document.getElementById('address-fields').hidden = method() !== 'delivery';
  try {
    await loadSummary();
  } catch (err) {
    showError(err.message);
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const value = (name) => form.elements[name].value.trim();
  const body = {
    fulfillmentMethod: method(),
    payment: { cardNumber: value('payment.cardNumber'), expiry: value('payment.expiry'), cvv: value('payment.cvv') },
  };
  if (method() === 'delivery') {
    body.address = {
      line1: value('address.line1'),
      city: value('address.city'),
      province: value('address.province'),
      postalCode: value('address.postalCode'),
    };
  }

  // Disabled while waiting, so a double click cannot place two orders.
  placeButton.disabled = true;
  placeButton.textContent = 'Placing order…';
  statusEl.className = 'status';
  statusEl.textContent = '';
  clearFieldErrors(form);

  try {
    const { order } = await api('/api/orders', { method: 'POST', body });
    sessionStorage.setItem('lastOrder', JSON.stringify(order)); // read by the confirmation page
    location.href = '/customer/order-confirmation.html';
  } catch (err) {
    // 400 → messages next to the fields; 402 → card declined (shown next to the card number);
    // 409 → not enough stock. The message also stays at the top for screen readers.
    const details = err.status === 402
      ? [{ field: 'payment.cardNumber', message: `${err.message} Tip: use 4242 4242 4242 4242.` }]
      : err.details || [];
    showError(err.status === 402 ? details[0].message : err.message);
    showFieldErrors(form, details);
    // Take the customer to the problem: the first wrong field, or the message at the top.
    const firstWrong = form.querySelector('[aria-invalid="true"]');
    if (firstWrong) firstWrong.focus();
    else statusEl.scrollIntoView({ block: 'center' });
    if (err.status === 409) loadSummary().catch(() => {});
    placeButton.disabled = false;
    placeButton.textContent = 'Place order';
  }
});

// Expiry: the "/" appears by itself after the 2 digits of the month ("1228" → "12/28").
// Only while typing forward, so Backspace can still delete it.
const expiry = form.elements['payment.expiry'];
expiry.addEventListener('input', (event) => {
  const digits = expiry.value.replace(/\D/g, '').slice(0, 4);
  const typing = event.inputType?.startsWith('insert');
  expiry.value = digits.length > 2 || (digits.length === 2 && typing) ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
});

async function loadCheckout() {
  const user = await sessionReady; // from layout.js
  if (!user) return goToLogin();
  fillAddress(user);
  try {
    await loadSummary();
  } catch (err) {
    showError(err.message);
  }
}

loadCheckout();
