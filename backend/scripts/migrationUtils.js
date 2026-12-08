const fs = require('fs');
const path = require('path');

const MIGRATIONS_DIR = path.join(__dirname, '..', 'src', 'config', 'migrations');

// Arbitrary but stable key so two migration runs cannot overlap.
const MIGRATION_LOCK_KEY = 727001;

function listMigrationFiles() {
  return fs.readdirSync(MIGRATIONS_DIR).filter((file) => file.endsWith('.sql')).sort();
}

async function ensureMigrationsTable(client) {
  await client.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       version TEXT PRIMARY KEY,
       applied_at TIMESTAMP NOT NULL DEFAULT NOW()
     )`
  );
}

async function markMigrationApplied(client, version) {
  await client.query(
    'INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING',
    [version]
  );
}

module.exports = {
  MIGRATIONS_DIR,
  MIGRATION_LOCK_KEY,
  listMigrationFiles,
  ensureMigrationsTable,
  markMigrationApplied,
};
