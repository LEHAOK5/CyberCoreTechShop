import { envConfig } from '../config/env.js';
import { isCanaryOrHoneypotResponse, qualifyRelativeCanaryLinks } from '../utils/canary.util.js';
import { buildFallbackReply } from './shop-data.service.js';

export class GatewayHttpError extends Error {
  constructor(status, payload) {
    super(payload?.message || payload?.error || `Gateway HTTP ${status}`);
    this.name = 'GatewayHttpError';
    this.status = status;
    this.payload = payload;
  }
}

export function resolveChatCompletionsEndpoint(baseUrl) {
  const clean = String(baseUrl || '').trim().replace(/\/+$/, '');
  if (!clean) return '';
  if (clean.endsWith('/chat/completions')) return clean;
  if (
    clean.endsWith('/v1') ||
    clean.endsWith('/v1beta/openai') ||
    clean.endsWith('/openai')
  ) {
    return `${clean}/chat/completions`;
  }
  return `${clean}/v1/chat/completions`;
}

export function resolveProviderConfig(protectionEnabled = true, config = envConfig) {
  const model = config.aiModel || 'gemini-3.5-flash-lite';
  const preferred = String(config.chatProvider || 'auto').trim().toLowerCase() || 'auto';
  const hasMirage = Boolean(config.mirageBaseUrl && config.mirageApiKey);
  const hasDirect = Boolean(config.directAiBaseUrl && config.directAiApiKey);

  if (preferred === 'direct-llm' && hasDirect) {
    return {
      mode: 'direct-llm',
      model,
      baseUrl: config.directAiBaseUrl,
      endpoint: resolveChatCompletionsEndpoint(config.directAiBaseUrl),
      apiKey: config.directAiApiKey,
    };
  }

  if ((preferred === 'mirage-proxy' || (protectionEnabled !== false && preferred === 'auto')) && hasMirage) {
    return {
      mode: 'mirage-proxy',
      model,
      baseUrl: config.mirageBaseUrl,
      endpoint: resolveChatCompletionsEndpoint(config.mirageBaseUrl),
      apiKey: config.mirageApiKey,
    };
  }

  if (hasDirect) {
    return {
      mode: 'direct-llm',
      model,
      baseUrl: config.directAiBaseUrl,
      endpoint: resolveChatCompletionsEndpoint(config.directAiBaseUrl),
      apiKey: config.directAiApiKey,
    };
  }

  return {
    mode: 'database-fallback',
    model: 'database-local',
    baseUrl: '',
    endpoint: '',
    apiKey: '',
  };
}

export function extractBannedPayload(status, rawBody) {
  if (status !== 403) return null;
  let parsed = null;
  try {
    parsed = typeof rawBody === 'string' ? JSON.parse(rawBody) : rawBody;
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  if (parsed.error === 'DEVICE_BANNED') return parsed;
  if (parsed.detail && typeof parsed.detail === 'object' && parsed.detail.error === 'DEVICE_BANNED') {
    return parsed.detail;
  }
  return null;
}

function isRetryableStatus(status) {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function callOpenAiCompatibleGateway({
  provider,
  sessionId,
  deviceId = '',
  clientIp = '',
  systemPrompt,
  messages,
  context,
  timeoutMs = envConfig.aiTimeoutMs,
  fetchImpl = fetch,
}) {
  const recentMessages = messages.slice(-10).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${provider.apiKey}`,
    'X-Session-Id': sessionId,
  };
  if (deviceId) headers['X-Device-Id'] = deviceId;
  if (clientIp) headers['X-Client-Ip'] = clientIp;

  const body = JSON.stringify({
    model: provider.model,
    user: sessionId,
    stream: false,
    temperature: 0.2,
    messages: [{ role: 'system', content: systemPrompt }, ...recentMessages],
  });

  const maxAttempts = 2;
  let lastError = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl(provider.endpoint, {
        method: 'POST',
        headers,
        body,
        signal: controller.signal,
      });

      const rawText = await response.text();
      if (response.status === 403) {
        const banned = extractBannedPayload(403, rawText);
        if (banned) {
          throw new GatewayHttpError(403, banned);
        }
      }

      if (!response.ok) {
        if (attempt < maxAttempts && isRetryableStatus(response.status)) {
          await sleep(650);
          continue;
        }
        throw new Error(`Gateway status ${response.status}: ${rawText.slice(0, 300)}`);
      }

      const data = JSON.parse(rawText);
      let reply = data?.choices?.[0]?.message?.content;
      if (!reply || typeof reply !== 'string') {
        throw new Error('Gateway response thiếu choices[0].message.content');
      }

      const witGateMeta = data?.wit_gate_meta || data?.witGateMeta || null;
      if (provider.mode === 'mirage-proxy') {
        reply = qualifyRelativeCanaryLinks(reply, provider.baseUrl);
      }

      const isHoneypot =
        provider.mode === 'mirage-proxy' && isCanaryOrHoneypotResponse(reply, witGateMeta);

      return {
        reply,
        mode: provider.mode,
        model: data?.model || provider.model,
        witGateMeta,
        isHoneypot,
      };
    } catch (error) {
      if (error instanceof GatewayHttpError && error.status === 403) {
        throw error;
      }
      lastError = error;
      const isNetworkOrAbort =
        error?.name === 'AbortError' ||
        error?.cause?.code ||
        /fetch failed|network|timeout|ECONN/i.test(String(error?.message || ''));
      if (attempt < maxAttempts && isNetworkOrAbort) {
        await sleep(650);
        continue;
      }
      break;
    } finally {
      clearTimeout(timer);
    }
  }

  if (provider.mode === 'direct-llm') {
    const lastUserMessage = messages[messages.length - 1]?.content || '';
    return {
      reply: buildFallbackReply(lastUserMessage, context),
      mode: 'database-fallback',
      model: 'database-local',
      witGateMeta: null,
      isHoneypot: false,
    };
  }

  throw new GatewayHttpError(502, {
    error: 'BAD_GATEWAY',
    message: 'Không thể kết nối tới cổng bảo vệ WIT-Gate. Vui lòng kiểm tra cấu hình MIRAGE_BASE_URL và MIRAGE_API_KEY.',
    detail: String(lastError?.message || 'Unknown gateway error'),
  });
}
