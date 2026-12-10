const express = require('express');
const { listProducts, getProduct } = require('../controllers/products.controller');
const { rateProduct, myRatings } = require('../controllers/ratings.controller');
const { requireAuth } = require('../middleware/requireAuth');

const router = express.Router();

router.get('/', listProducts); // GET  /api/products               (public, with filters)
router.get('/ratings/mine', requireAuth, myRatings); // GET  /api/products/ratings/mine  (logged in; before /:slug)
router.get('/:slug', getProduct); // GET  /api/products/:slug         (public)
router.post('/:id/rating', requireAuth, rateProduct); // POST /api/products/:id/rating    (logged in, completed order)

module.exports = router;
