import pg from 'pg';
import { envConfig } from '../config/env.js';

const { Pool } = pg;

let poolInstance = null;

export function getDbPool() {
  if (!envConfig.databaseUrl) {
    throw new Error('DATABASE_URL chưa được cấu hình trong backend/.env');
  }

  if (!poolInstance) {
    poolInstance = new Pool({
      connectionString: envConfig.databaseUrl,
      ssl: envConfig.dbSsl ? { rejectUnauthorized: false } : false,
      max: process.env.VERCEL ? 5 : 10,
      idleTimeoutMillis: process.env.VERCEL ? 10000 : 30000,
      connectionTimeoutMillis: 10000,
    });
  }

  return poolInstance;
}

export async function closeDbPool() {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}
