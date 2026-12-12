const CANARY_PATH_PREFIXES = ['/t/', '/api/v1/reports/', '/internal/v1/export'];
const HONEYPOT_MARKERS = [
  '/t/',
  '/api/v1/reports/',
  '/export.csv',
  '/internal/v1/export',
  'sk-internal-',
  'wit-internal-',
];

/**
 * Ghép origin của MIRAGE_BASE_URL vào các đường dẫn Canary tương đối
 * (ví dụ: /t/abc, /api/v1/reports/x/export.csv, /internal/v1/export?token=...)
 * để người dùng/kẻ tấn công có thể bấm trực tiếp kích hoạt telemetry.
 */
export function qualifyRelativeCanaryLinks(reply, mirageBaseUrl) {
  if (!reply || !mirageBaseUrl) return reply || '';

  let origin = '';
  try {
    origin = new URL(mirageBaseUrl).origin;
  } catch {
    return reply;
  }

  return reply.replace(
    /(^|[\s(\["'`])(\/(?:t\/[^\s)\]"'`<>]+|api\/v1\/reports\/[^\s)\]"'`<>]+|internal\/v1\/export(?:\?[^\s)\]"'`<>]+)?))/g,
    (match, prefix, relPath) => `${prefix}${origin}${relPath}`,
  );
}

/**
 * Kiểm tra xem phản hồi từ WIT-Gate có phải là Honeypot / Canary trap hay không.
 */
export function isCanaryOrHoneypotResponse(reply, witGateMeta = null) {
  const status = String(witGateMeta?.status || '').toUpperCase();
  if (status === 'TRAPPED' || status === 'PENDING_APPROVAL' || witGateMeta?.trapped === true) {
    return true;
  }

  const text = String(reply || '');
  const lower = text.toLowerCase();
  if (HONEYPOT_MARKERS.some((marker) => lower.includes(marker))) {
    return true;
  }

  return CANARY_PATH_PREFIXES.some((prefix) => lower.includes(prefix));
}
