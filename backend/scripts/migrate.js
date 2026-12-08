// Runs every unapplied .sql file in src/config/migrations (in name order).
// Applied versions are recorded in schema_migrations, so re-running is a no-op.
// Usage: npm run db:migrate
const fs = require('fs');
const path = require('path');
const pool = require('../src/config/db');
const {
  MIGRATIONS_DIR,
  MIGRATION_LOCK_KEY,
  listMigrationFiles,
  ensureMigrationsTable,
  markMigrationApplied,
} = require('./migrationUtils');

async function migrate() {
  const files = listMigrationFiles();
  const client = await pool.connect();

  try {
    // Only one migration process may run at a time.
    await client.query('SELECT pg_advisory_lock($1::bigint)', [MIGRATION_LOCK_KEY]);
    await ensureMigrationsTable(client);

    for (const file of files) {
      const applied = await client.query(
        'SELECT 1 FROM schema_migrations WHERE version = $1',
        [file]
      );
      if (applied.rowCount > 0) {
        console.log(`Skipping ${file} (already applied)`);
        continue;
      }

      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await markMigrationApplied(client, file);
        await client.query('COMMIT');
        console.log(`Applied ${file}`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`${file}: ${err.message}`);
      }
    }

    console.log('Migration finished.');
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exitCode = 1;
  } finally {
    await client
      .query('SELECT pg_advisory_unlock($1::bigint)', [MIGRATION_LOCK_KEY])
      .catch(() => {});
    client.release();
    await pool.end();
  }
}

migrate().catch(async (err) => {
  // Only reached when the pool itself could not connect.
  console.error('Migration failed:', err.message);
  process.exitCode = 1;
  await pool.end().catch(() => {});
});
