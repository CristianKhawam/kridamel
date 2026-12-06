// Script for order-confirmation.html
// checkout.js saves the order the API returned in sessionStorage (only for this browser tab),
// so this page can show it right away without another request.
const saved = sessionStorage.getItem('lastOrder');

if (!saved) {
  const status = document.getElementById('status');
  status.textContent = 'No recent order to show. ';
  const link = document.createElement('a');
  link.href = '/customer/orders.html';
  link.textContent = 'See my orders';
  status.append(link);
} else {
  const order = JSON.parse(saved);
  document.getElementById('order-number').textContent = order.orderNumber;
  document.getElementById('fulfillment').textContent =
    order.fulfillment.method === 'pickup'
      ? `Pickup at ${order.fulfillment.pickupLocation}. We will let you know when it is ready.`
      : `Delivery to ${order.fulfillment.address.line1}, ${order.fulfillment.address.city} ${order.fulfillment.address.province} ${order.fulfillment.address.postalCode}.`;
  document.getElementById('items').replaceChildren(
    ...order.items.map((item) => {
      const li = document.createElement('li');
      li.textContent = `${item.name} (${item.variantLabel}) × ${item.quantity} – ${formatPrice(item.lineTotal)}`;
      return li;
    })
  );
  showTotals(document.getElementById('totals'), order, {
    showShipping: order.fulfillment.method === 'delivery',
    couponCode: order.couponCode,
  });
  document.getElementById('paid').textContent = `Paid with ${order.payment.brand} •••• ${order.payment.last4}`;
  document.getElementById('confirmation').hidden = false;
  refreshCartCount(); // the cart is empty now
}
