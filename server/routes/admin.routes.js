const express = require('express');
const { requireAuth } = require('../middleware/requireAuth');
const { requireRole } = require('../middleware/requireRole');
const { getStats } = require('../controllers/admin.controller');
const adminOrders = require('../controllers/adminOrders.controller');
const inventory = require('../controllers/inventory.controller');
const adminProducts = require('../controllers/adminProducts.controller');
const catalog = require('../controllers/adminCatalog.controller');
const photos = require('../controllers/photos.controller');
const { getReports } = require('../controllers/reports.controller');

const router = express.Router();

// Every route in this file is admin-only: checked once here, on the server.
// Visitor → 401 (requireAuth). Customer → 403 (requireRole).
router.use(requireAuth, requireRole('admin'));

router.get('/stats', getStats); // GET   /api/admin/stats
router.get('/reports', getReports); // GET   /api/admin/reports?from=&to=

router.get('/orders', adminOrders.listOrders); // GET   /api/admin/orders
router.get('/orders/:id', adminOrders.getOrder); // GET   /api/admin/orders/:id
router.patch('/orders/:id/status', adminOrders.updateStatus); // PATCH /api/admin/orders/:id/status

router.get('/products', adminProducts.listProducts); // GET   /api/admin/products
router.get('/products/form-options', adminProducts.formOptions); // GET   /api/admin/products/form-options
router.get('/products/:id', adminProducts.getProduct); // GET   /api/admin/products/:id
router.post('/products', adminProducts.createProduct); // POST  /api/admin/products
router.put('/products/:id', adminProducts.updateProduct); // PUT   /api/admin/products/:id

// Categories, brands, tags and coupons: list, create (POST), edit (PUT). Unused tags can be deleted.
router.get('/categories', catalog.listCategories);
router.post('/categories', catalog.saveCategory);
router.put('/categories/:id', catalog.saveCategory);
router.get('/brands', catalog.listBrands);
router.post('/brands', catalog.saveBrand);
router.put('/brands/:id', catalog.saveBrand);
router.get('/tags', catalog.listTags);
router.post('/tags', catalog.saveTag);
router.put('/tags/:id', catalog.saveTag);
router.delete('/tags/:id', catalog.deleteTag);
router.get('/coupons', catalog.listCoupons);
router.post('/coupons', catalog.saveCoupon);
router.put('/coupons/:id', catalog.saveCoupon);

// Photo library: list it, or upload a photo (the body is the image itself, not JSON).
router.get('/photos', photos.listPhotos); // GET   /api/admin/photos
router.post('/photos', express.raw({ type: 'image/*', limit: '1mb' }), photos.uploadPhoto); // POST  /api/admin/photos?name=

router.get('/inventory', inventory.listInventory); // GET   /api/admin/inventory
router.post('/inventory/adjustments', inventory.adjustStock); // POST  /api/admin/inventory/adjustments
router.get('/inventory/adjustments', inventory.listAdjustments); // GET   /api/admin/inventory/adjustments

module.exports = router;
