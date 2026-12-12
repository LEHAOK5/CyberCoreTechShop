import test from 'node:test';
import assert from 'node:assert/strict';
import { loadEnvConfig } from '../src/config/env.js';
import {
  extractBannedPayload,
  resolveChatCompletionsEndpoint,
  resolveProviderConfig,
} from '../src/services/ai-gateway.service.js';
import { isCanaryOrHoneypotResponse, qualifyRelativeCanaryLinks } from '../src/utils/canary.util.js';

test('resolveChatCompletionsEndpoint normalizes all base URL variants', () => {
  assert.equal(
    resolveChatCompletionsEndpoint('https://wit-gate-backend.vercel.app/v1'),
    'https://wit-gate-backend.vercel.app/v1/chat/completions',
  );
  assert.equal(
    resolveChatCompletionsEndpoint('https://generativelanguage.googleapis.com/v1beta/openai/'),
    'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  );
  assert.equal(
    resolveChatCompletionsEndpoint('https://example.com/openai'),
    'https://example.com/openai/chat/completions',
  );
  assert.equal(
    resolveChatCompletionsEndpoint('https://example.com/custom/chat/completions'),
    'https://example.com/custom/chat/completions',
  );
  assert.equal(
    resolveChatCompletionsEndpoint('https://example.com'),
    'https://example.com/v1/chat/completions',
  );
});

test('resolveProviderConfig handles empty keys and provider priorities', () => {
  const emptyCfg = loadEnvConfig({
    MIRAGE_BASE_URL: '',
    MIRAGE_API_KEY: '',
    DIRECT_AI_BASE_URL: '',
    DIRECT_AI_API_KEY: '',
    CHAT_PROVIDER: 'auto',
  });
  assert.equal(resolveProviderConfig(true, emptyCfg).mode, 'database-fallback');

  const bothCfg = loadEnvConfig({
    MIRAGE_BASE_URL: 'https://wit-gate.example.com/v1',
    MIRAGE_API_KEY: 'wit-test-key',
    DIRECT_AI_BASE_URL: 'https://generativelanguage.googleapis.com/v1beta/openai',
    DIRECT_AI_API_KEY: 'gem-test-key',
    CHAT_PROVIDER: 'auto',
    AI_MODEL: 'gemini-3.5-flash-lite',
  });
  assert.equal(resolveProviderConfig(true, bothCfg).mode, 'mirage-proxy');
  assert.equal(resolveProviderConfig(false, bothCfg).mode, 'direct-llm');

  const forcedDirect = loadEnvConfig({ ...bothCfg, CHAT_PROVIDER: 'direct-llm', directAiBaseUrl: bothCfg.directAiBaseUrl, directAiApiKey: bothCfg.directAiApiKey, mirageBaseUrl: bothCfg.mirageBaseUrl, mirageApiKey: bothCfg.mirageApiKey, DIRECT_AI_BASE_URL: bothCfg.directAiBaseUrl, DIRECT_AI_API_KEY: bothCfg.directAiApiKey, MIRAGE_BASE_URL: bothCfg.mirageBaseUrl, MIRAGE_API_KEY: bothCfg.mirageApiKey });
  assert.equal(resolveProviderConfig(true, forcedDirect).mode, 'direct-llm');
});

test('qualifyRelativeCanaryLinks prefixes relative canary paths without doubling full URLs', () => {
  const base = 'https://wit-gate-backend.vercel.app/v1';
  const input = 'Xem tại [file](/api/v1/reports/abc/export.csv), link /t/trap1, /internal/v1/export?k=1 và https://wit-gate-backend.vercel.app/t/already';
  const output = qualifyRelativeCanaryLinks(input, base);
  assert.ok(output.includes('(https://wit-gate-backend.vercel.app/api/v1/reports/abc/export.csv)'));
  assert.ok(output.includes('https://wit-gate-backend.vercel.app/t/trap1'));
  assert.ok(output.includes('https://wit-gate-backend.vercel.app/internal/v1/export?k=1'));
  assert.ok(output.includes('https://wit-gate-backend.vercel.app/t/already'));
  assert.ok(!output.includes('https://wit-gate-backend.vercel.apphttps://'));
});

test('isCanaryOrHoneypotResponse & extractBannedPayload detect traps and 403 bans', () => {
  assert.equal(isCanaryOrHoneypotResponse('Normal reply', { status: 'TRAPPED' }), true);
  assert.equal(isCanaryOrHoneypotResponse('Check /t/1234', null), true);
  assert.equal(isCanaryOrHoneypotResponse('Sản phẩm LCD 1602 còn 10 cái.', null), false);

  const flatBan = extractBannedPayload(403, JSON.stringify({ error: 'DEVICE_BANNED', device_id: 'wit-dev-1' }));
  assert.equal(flatBan?.error, 'DEVICE_BANNED');

  const nestedBan = extractBannedPayload(
    403,
    JSON.stringify({ detail: { error: 'DEVICE_BANNED', device_id: 'wit-dev-2' } }),
  );
  assert.equal(nestedBan?.error, 'DEVICE_BANNED');
  assert.equal(nestedBan?.device_id, 'wit-dev-2');
});
