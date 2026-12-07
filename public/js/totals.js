// Draws a totals list (subtotal, discount, delivery, GST, total) inside a <dl>.
// Used by the customer pages (cart, checkout, confirmation, order detail) and the admin order page. The numbers always come from the API.
function showTotals(dl, totals, { showShipping = false, couponCode = null } = {}) {
  const rows = [['Subtotal', formatPrice(totals.subtotal)]];
  if (totals.discount) rows.push([`Discount${couponCode ? ` (${couponCode})` : ''}`, `−${formatPrice(totals.discount)}`]);
  if (showShipping) rows.push(['Delivery', totals.shipping ? formatPrice(totals.shipping) : 'Free']);
  rows.push(['GST (5%)', formatPrice(totals.tax)], ['Total', formatPrice(totals.total)]);

  dl.replaceChildren(
    ...rows.flatMap(([label, value]) => {
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = value;
      return [dt, dd];
    })
  );
}
