const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const UPLOADS_DIR = path.join(process.cwd(), 'uploads');

/**
 * Compress image buffer and save to disk. Creates directory if needed.
 * @param {Buffer} buffer - Raw image buffer from multer
 * @param {string} subdir - e.g. 'medical-records' or 'consultations'
 * @param {string} filename - e.g. 'uuid.jpg'
 * @returns {Promise<{ savedPath: string, mime: string }>} Path relative to uploads/ for URL
 */
async function compressAndSave(buffer, subdir, filename) {
  const dir = path.join(UPLOADS_DIR, subdir);
  fs.mkdirSync(dir, { recursive: true });

  const ext = path.extname(filename).toLowerCase() || '.jpg';
  const base = path.basename(filename, ext);
  const outName = `${base}.jpg`;
  const absolutePath = path.join(dir, outName);

  await sharp(buffer)
    .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toFile(absolutePath);

  const relativePath = path.join(subdir, outName).replace(/\\/g, '/');
  return { savedPath: relativePath, mime: 'image/jpeg' };
}

module.exports = { compressAndSave, UPLOADS_DIR };
