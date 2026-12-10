const mongoose = require('mongoose');

// A photo uploaded in the admin panel. It is saved in the database (not on disk) because
// Render's free plan erases files written by the server every time it restarts or deploys.
// The store shows it at /api/photos/<id>.
const photoSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, maxlength: 120 }, // original file name, shown in the photo library
    contentType: { type: String, required: true, enum: ['image/jpeg', 'image/png', 'image/webp'] },
    data: { type: Buffer, required: true }, // the image bytes (at most 1 MB)
  },
  { timestamps: true }
);

module.exports = mongoose.model('Photo', photoSchema);
