const fs = require('fs');
const pool = require('../config/db');
const { checkProfileAccess } = require('../utils/access');
const { saveFile, resolveUpload, deleteUpload } = require('../utils/files');
const { checkUploadQuota, recordUpload, removeUploadRecord } = require('../utils/uploadStore');

const IMAGE_TYPES = ['jpg', 'png', 'webp'];
const DOCUMENT_TYPES = ['jpg', 'png', 'webp', 'pdf'];

// Applies the per-user quota, writes the file, and records its metadata.
// Returns null after an error response has already been sent.
async function storeUpload(req, res, kind, allowed) {
  const buffer = req.body;
  const size = Buffer.isBuffer(buffer) ? buffer.length : 0;

  const quota = await checkUploadQuota(req.user.id, size);
  if (!quota.ok) {
    res.status(413).json({
      error: `Upload quota exceeded (${quota.used} of ${quota.quota} bytes used)`,
    });
    return null;
  }

  const saved = saveFile(kind, buffer, allowed);
  if (!saved.ok) {
    res.status(400).json({ error: saved.error });
    return null;
  }

  try {
    await recordUpload({
      userId: req.user.id,
      kind,
      relPath: saved.relPath,
      mime: saved.mime,
      size,
    });
  } catch (err) {
    deleteUpload(saved.relPath);
    throw err;
  }

  return saved;
}

// POST /api/alumni/:id/photo     (body = the image file)
exports.profilePhoto = async (req, res) => {
  const { id } = req.params;
  try {
    const access = await checkProfileAccess(id, req.user);
    if (!access.ok) return res.status(access.status).json({ error: access.error });

    const saved = await storeUpload(req, res, 'photos', IMAGE_TYPES);
    if (!saved) return;

    const old = await pool.query('SELECT photo_url FROM alumni_profiles WHERE id = $1', [id]);
    const photoUrl = `/uploads/${saved.relPath}`;
    await pool.query(
      'UPDATE alumni_profiles SET photo_url = $1, updated_at = NOW() WHERE id = $2',
      [photoUrl, id]
    );

    const oldUrl = old.rows[0]?.photo_url;
    if (oldUrl && oldUrl.startsWith('/uploads/photos/')) {
      const oldRel = oldUrl.replace('/uploads/', '');
      deleteUpload(oldRel);
      await removeUploadRecord(oldRel);
    }

    res.json({ data: { photo_url: photoUrl } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

// POST /api/alumni/:id/certificate     (body = image or PDF)
// Private: only the owner and admins can view it again (see viewCertificate).
exports.certificate = async (req, res) => {
  const { id } = req.params;
  try {
    const access = await checkProfileAccess(id, req.user);
    if (!access.ok) return res.status(access.status).json({ error: access.error });

    const saved = await storeUpload(req, res, 'certificates', DOCUMENT_TYPES);
    if (!saved) return;

    const old = await pool.query('SELECT certificate_url FROM alumni_profiles WHERE id = $1', [id]);

    // Uploading a new certificate after a rejection sends the profile back to "pending"
    await pool.query(
      `UPDATE alumni_profiles SET
         certificate_url = $1,
         status = CASE WHEN status = 'rejected' THEN 'pending' ELSE status END,
         rejection_reason = CASE WHEN status = 'rejected' THEN NULL ELSE rejection_reason END,
         updated_at = NOW()
       WHERE id = $2`,
      [saved.relPath, id]
    );

    if (old.rows[0]?.certificate_url) {
      const oldRel = old.rows[0].certificate_url;
      deleteUpload(oldRel);
      await removeUploadRecord(oldRel);
    }

    res.status(201).json({ data: { has_certificate: true } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

// GET /api/alumni/:id/certificate     (owner or admin only)
exports.viewCertificate = async (req, res) => {
  const { id } = req.params;
  try {
    const access = await checkProfileAccess(id, req.user);
    if (!access.ok) return res.status(access.status).json({ error: access.error });

    const result = await pool.query('SELECT certificate_url FROM alumni_profiles WHERE id = $1', [id]);
    const rel = result.rows[0]?.certificate_url;
    const full = rel && resolveUpload(rel);
    if (!full || !fs.existsSync(full)) {
      return res.status(404).json({ error: 'No certificate uploaded' });
    }

    const ext = full.split('.').pop();
    const mime = { pdf: 'application/pdf', png: 'image/png', webp: 'image/webp' }[ext] || 'image/jpeg';
    res.setHeader('Content-Type', mime);
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    fs.createReadStream(full).pipe(res);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

// POST /api/uploads/image     (admin only; for post and event images)
exports.adminImage = async (req, res) => {
  try {
    const saved = await storeUpload(req, res, 'images', IMAGE_TYPES);
    if (!saved) return;

    res.status(201).json({ data: { url: `/uploads/${saved.relPath}` } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};