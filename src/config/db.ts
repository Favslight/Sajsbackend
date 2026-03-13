import { Pool } from 'pg';
import { env } from './env';

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  ssl: env.DATABASE_SSL ? { rejectUnauthorized: false } : undefined
});

pool.on('error', (err: Error) => {
  // eslint-disable-next-line no-console
  console.error('Unexpected PostgreSQL error', err);
});
