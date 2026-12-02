const express = require('express');
const { requireAuth } = require('../middleware/requireAuth');
const cart = require('../controllers/cart.controller');

const router = express.Router();

// The cart needs a logged-in customer (401 otherwise). Each user only reaches their own cart.
router.use(requireAuth);

router.get('/', cart.getCart); // GET    /api/cart
router.post('/items', cart.addItem); // POST   /api/cart/items
router.patch('/items/:itemId', cart.updateItem); // PATCH  /api/cart/items/:itemId
router.delete('/items/:itemId', cart.removeItem); // DELETE /api/cart/items/:itemId
router.post('/coupon', cart.applyCoupon); // POST   /api/cart/coupon
router.delete('/coupon', cart.removeCoupon); // DELETE /api/cart/coupon

module.exports = router;
