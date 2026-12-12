import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDbPool, closeDbPool } from './pool.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runInit() {
  const pool = getDbPool();
  const schemaSql = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');
  const seedSql = await fs.readFile(path.join(__dirname, 'seed.sql'), 'utf8');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(schemaSql);
    await client.query(seedSql);
    await client.query('COMMIT');

    const { rows } = await client.query(`
      SELECT
        (SELECT COUNT(*)::int FROM categories) AS categories,
        (SELECT COUNT(*)::int FROM products) AS products,
        (SELECT COUNT(*)::int FROM product_variants) AS variants,
        (SELECT COUNT(*)::int FROM coupons) AS coupons,
        (SELECT COUNT(*)::int FROM orders) AS orders
    `);

    console.log('Supabase DB initialized successfully:', rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Database initialization failed:', error);
    process.exitCode = 1;
  } finally {
    client.release();
    await closeDbPool();
  }
}

runInit();
