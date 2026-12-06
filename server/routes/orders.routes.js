const express = require('express');
const { requireAuth } = require('../middleware/requireAuth');
const orders = require('../controllers/orders.controller');

const router = express.Router();

// Orders need a logged-in customer (401 otherwise).
router.use(requireAuth);

router.post('/', orders.placeOrder); // POST /api/orders

module.exports = router;
