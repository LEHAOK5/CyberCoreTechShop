import pg from 'pg';
import { envConfig } from '../config/env.js';

const { Pool } = pg;

let poolInstance = null;

function resolveConnectionString(rawUrl) {
  const url = String(rawUrl || '').trim();
  // Trên serverless (Vercel), luôn ưu tiên Supabase Transaction Pooler (cổng 6543)
  // thay vì Session mode (cổng 5432 vốn giới hạn 15 session đồng thời).
  if (process.env.VERCEL && /pooler\.supabase\.com:5432\b/i.test(url)) {
    return url.replace(/pooler\.supabase\.com:5432\b/i, 'pooler.supabase.com:6543');
  }
  return url;
}

export function getDbPool() {
  if (!envConfig.databaseUrl) {
    throw new Error('DATABASE_URL chưa được cấu hình trong backend/.env');
  }

  if (!poolInstance) {
    const isServerless = Boolean(process.env.VERCEL);
    poolInstance = new Pool({
      connectionString: resolveConnectionString(envConfig.databaseUrl),
      ssl: envConfig.dbSsl ? { rejectUnauthorized: false } : false,
      max: isServerless ? 1 : 5,
      idleTimeoutMillis: isServerless ? 3000 : 15000,
      connectionTimeoutMillis: 10000,
      allowExitOnIdle: true,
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
