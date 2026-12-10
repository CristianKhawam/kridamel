const express = require('express');
const { getPhoto } = require('../controllers/photos.controller');

const router = express.Router();

router.get('/:id', getPhoto); // GET /api/photos/:id (public; uploading is in admin.routes.js)

module.exports = router;
