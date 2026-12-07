// Order status helpers shared by the customer and admin order pages.
// The API uses names like "ReadyForPickup"; people should read "Ready for pickup".
const STATUS_LABELS = {
  Pending: 'Pending',
  Confirmed: 'Confirmed',
  Processing: 'Processing',
  ReadyForPickup: 'Ready for pickup',
  OutForDelivery: 'Out for delivery',
  Completed: 'Completed',
  Cancelled: 'Cancelled',
};

const statusLabel = (status) => STATUS_LABELS[status] || status;

// A coloured badge for a status: <span class="status-badge status-Cancelled">Cancelled</span>
function statusBadge(status) {
  const badge = document.createElement('span');
  badge.className = `status-badge status-${status}`;
  badge.textContent = statusLabel(status);
  return badge;
}

const formatDate = (iso) =>
  new Date(iso).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' });
