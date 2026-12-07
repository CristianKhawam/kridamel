const express = require('express');
const { requireAuth } = require('../middleware/requireAuth');
const orders = require('../controllers/orders.controller');

const router = express.Router();

// Orders need a logged-in customer (401 otherwise).
router.use(requireAuth);

router.post('/', orders.placeOrder); // POST /api/orders
router.get('/mine', orders.listMine); // GET  /api/orders/mine
router.get('/:id', orders.getOrder); // GET  /api/orders/:id        (owner or admin)
router.post('/:id/cancel', orders.cancelMine); // POST /api/orders/:id/cancel (owner)

module.exports = router;
