const fs = require('fs');
const path = require('path');
const Photo = require('../models/Photo');

const IMAGES_DIR = path.join(__dirname, '..', '..', 'public', 'images');
const PNG_START = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// The real type of an image, read from its first bytes, so a file that only CLAIMS to be an
// image (by its name or Content-Type) is refused. Returns null for anything that is not JPG, PNG or WebP.
function imageType(bytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.subarray(0, 8).equals(PNG_START)) return 'image/png';
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

// Every image in public/images (they come with the code, so they never change while the server runs).
// WebP copies are left out: the store finds them on its own next to the .jpg.
function listProjectImages(dir = IMAGES_DIR) {
  return fs
    .readdirSync(dir, { recursive: true })
    .filter((file) => /\.(jpe?g|png|svg)$/i.test(file))
    .map((file) => `/images/${file.split(path.sep).join('/')}`)
    .sort();
}
let projectImages; // read once, the first time the library is opened

// POST /api/admin/photos?name=photo.jpg   (admin; the body is the image itself, at most 1 MB)
exports.uploadPhoto = async (req, res, next) => {
  try {
    const contentType = imageType(req.body);
    if (!contentType) return res.status(400).json({ error: 'Choose a JPG, PNG or WebP image' });
    const name = typeof req.query.name === 'string' ? req.query.name.trim().slice(0, 120) : '';
    const photo = await Photo.create({ name, contentType, data: req.body });
    res.status(201).json({ url: `/api/photos/${photo._id}`, name: photo.name });
  } catch (err) {
    next(err);
  }
};

// GET /api/admin/photos   (admin) → the photo library: uploaded photos (newest first) and the project's images.
exports.listPhotos = async (req, res, next) => {
  try {
    const photos = await Photo.find().select('name createdAt').sort({ createdAt: -1 }).lean();
    projectImages ??= listProjectImages();
    res.json({
      uploaded: photos.map((photo) => ({ url: `/api/photos/${photo._id}`, name: photo.name })),
      project: projectImages,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/photos/:id   (public: the store shows these photos)
exports.getPhoto = async (req, res, next) => {
  try {
    const photo = await Photo.findById(req.params.id);
    if (!photo) return res.status(404).json({ error: 'Photo not found' });
    res.set({
      'Content-Type': photo.contentType,
      'Cache-Control': 'public, max-age=31536000, immutable', // a photo never changes: a new upload gets a new id
      'X-Content-Type-Options': 'nosniff',
    });
    res.send(photo.data);
  } catch (err) {
    next(err);
  }
};

exports.imageType = imageType;
exports.listProjectImages = listProjectImages;
