// Creates the full schema on a NEW database (see schema.sql).
// Existing databases must use `npm run db:migrate` instead.
const fs = require('fs');
const path = require('path');
const pool = require('../src/config/db');
const {
  listMigrationFiles,
  ensureMigrationsTable,
  markMigrationApplied,
} = require('./migrationUtils');

async function setupDatabase() {
  const schemaPath = path.join(__dirname, '..', 'src', 'config', 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query(schema);

    // schema.sql represents the latest full schema, so every migration
    // that exists at setup time is already reflected. Record them so a
    // later `db:migrate` does not replay them.
    await ensureMigrationsTable(client);
    for (const file of listMigrationFiles()) {
      await markMigrationApplied(client, file);
    }

    await client.query('COMMIT');
    console.log('Database schema created successfully.');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Database setup failed:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

setupDatabase().catch(async (err) => {
  console.error('Database setup failed:', err.message);
  process.exitCode = 1;
  await pool.end();
});
