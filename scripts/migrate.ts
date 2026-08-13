import fs from 'fs';
import path from 'path';
import { pool } from '../src/config/db';

async function run() {
  const migratePath = path.join(__dirname, '..', 'migrate.sql');
  const sql = fs.readFileSync(migratePath, 'utf8');
  console.log('Running migration against live database...');
  await pool.query(sql);
  console.log('Migration completed successfully.');
  await pool.end();
}

run().catch(async (err) => {
  console.error('Migration failed:', err);
  try {
    await pool.end();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
