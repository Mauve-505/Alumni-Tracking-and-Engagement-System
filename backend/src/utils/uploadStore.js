const pool = require('../config/db');
const { optionalEnv } = require('../config/env');

const DEFAULT_QUOTA_BYTES = 50 * 1024 * 1024;

function quotaBytes() {
  const value = Number(optionalEnv('UPLOAD_QUOTA_BYTES', String(DEFAULT_QUOTA_BYTES)));
  return Number.isFinite(value) && value > 0 ? value : DEFAULT_QUOTA_BYTES;
}

async function checkUploadQuota(userId, incomingBytes) {
  const result = await pool.query(
    'SELECT COALESCE(SUM(size_bytes), 0)::bigint AS used FROM uploaded_files WHERE owner_user_id = $1',
    [userId]
  );
  const used = Number(result.rows[0].used);
  const quota = quotaBytes();
  return { ok: used + incomingBytes <= quota, used, quota };
}

async function recordUpload({ userId, kind, relPath, mime, size }) {
  const result = await pool.query(
    `INSERT INTO uploaded_files (owner_user_id, kind, path, mime, size_bytes)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (path) DO UPDATE SET
       owner_user_id = EXCLUDED.owner_user_id,
       kind = EXCLUDED.kind,
       mime = EXCLUDED.mime,
       size_bytes = EXCLUDED.size_bytes
     RETURNING id`,
    [userId, kind, relPath, mime, size]
  );
  return result.rows[0];
}

async function removeUploadRecord(relPath) {
  await pool.query('DELETE FROM uploaded_files WHERE path = $1', [relPath]);
}

module.exports = { checkUploadQuota, recordUpload, removeUploadRecord, quotaBytes };
