// Lets the request continue only if the logged-in user has the given role.
// Use it AFTER requireAuth (which sets req.user):  router.use(requireAuth, requireRole('admin'))
// 403 = "we know who you are, but you are not allowed to do this".
function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({ error: 'You do not have permission to do this' });
    }
    next();
  };
}

// Ownership check for records that belong to a customer (orders, carts…).
// The owner can see their record; an admin can see any record.
function isOwnerOrAdmin(user, ownerId) {
  return user.role === 'admin' || String(user._id) === String(ownerId);
}

module.exports = { requireRole, isOwnerOrAdmin };
