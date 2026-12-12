import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKEND_ROOT = path.resolve(__dirname, '../..');
const PROJECT_ROOT = path.resolve(BACKEND_ROOT, '..');

dotenv.config({ path: path.join(BACKEND_ROOT, '.env') });

function parseCsvList(value, fallback) {
  const raw = (value || '').trim();
  if (!raw) return fallback;
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

export function loadEnvConfig(overrides = {}) {
  const src = { ...process.env, ...overrides };
  return {
    backendRoot: BACKEND_ROOT,
    projectRoot: PROJECT_ROOT,
    port: Number(src.PORT) || 5000,
    databaseUrl: (src.DATABASE_URL || '').trim(),
    dbSsl: String(src.DB_SSL ?? 'true').trim().toLowerCase() !== 'false',
    corsOrigins: parseCsvList(src.CORS_ORIGINS, [
      'http://localhost:5000',
      'http://127.0.0.1:5500',
      'http://localhost:3000',
    ]),
    mirageBaseUrl: (src.MIRAGE_BASE_URL || '').trim(),
    mirageApiKey: (src.MIRAGE_API_KEY || '').trim(),
    chatProvider: (src.CHAT_PROVIDER || 'auto').trim().toLowerCase() || 'auto',
    directAiBaseUrl: (src.DIRECT_AI_BASE_URL || '').trim(),
    directAiApiKey: (src.DIRECT_AI_API_KEY || '').trim(),
    aiModel: (src.AI_MODEL || 'gemini-3.5-flash-lite').trim() || 'gemini-3.5-flash-lite',
    aiTimeoutMs: Number(src.AI_TIMEOUT_MS) || 30000,
  };
}

export const envConfig = loadEnvConfig();
