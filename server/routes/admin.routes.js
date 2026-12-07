const express = require('express');
const { requireAuth } = require('../middleware/requireAuth');
const { requireRole } = require('../middleware/requireRole');
const { getStats } = require('../controllers/admin.controller');
const adminOrders = require('../controllers/adminOrders.controller');
const inventory = require('../controllers/inventory.controller');

const router = express.Router();

// Every route in this file is admin-only: checked once here, on the server.
// Visitor → 401 (requireAuth). Customer → 403 (requireRole).
router.use(requireAuth, requireRole('admin'));

router.get('/stats', getStats); // GET   /api/admin/stats

router.get('/orders', adminOrders.listOrders); // GET   /api/admin/orders
router.get('/orders/:id', adminOrders.getOrder); // GET   /api/admin/orders/:id
router.patch('/orders/:id/status', adminOrders.updateStatus); // PATCH /api/admin/orders/:id/status

router.get('/inventory', inventory.listInventory); // GET   /api/admin/inventory
router.post('/inventory/adjustments', inventory.adjustStock); // POST  /api/admin/inventory/adjustments
router.get('/inventory/adjustments', inventory.listAdjustments); // GET   /api/admin/inventory/adjustments

module.exports = router;
