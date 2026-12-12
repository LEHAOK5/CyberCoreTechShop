/**
 * Bộ nạp đồng bộ SDK guard.js của WIT-Gate trong thẻ <head>.
 * Chỉ nạp script khi cả WIT_GATE_GUARD_URL và WIT_GATE_API_KEY đã được điền trong frontend/config/config.js.
 */
(function () {
  if (window.WIT_GATE_DEVICE_ID || document.querySelector('script[src*="/sdk/guard.js"]')) {
    return;
  }

  var cfg = window.CYBERCORE_CONFIG || {};
  var rawUrl = String(cfg.WIT_GATE_GUARD_URL || "").trim();
  var apiKey = String(cfg.WIT_GATE_API_KEY || "").trim();

  if (!rawUrl || !apiKey) {
    return;
  }

  var targetUrl = rawUrl;
  if (!/\.js(\?|$)/i.test(targetUrl)) {
    targetUrl = targetUrl.replace(/\/v1\/?$/i, "").replace(/\/+$/, "") + "/sdk/guard.js";
  }

  if (!/[?&]key=/i.test(targetUrl)) {
    targetUrl += (targetUrl.indexOf("?") === -1 ? "?" : "&") + "key=" + encodeURIComponent(apiKey);
  }

  if (document.readyState === "loading") {
    var escaped = targetUrl
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    document.write('<script src="' + escaped + '"><\/script>');
  } else {
    var script = document.createElement("script");
    script.src = targetUrl;
    script.async = false;
    (document.head || document.documentElement).appendChild(script);
  }
})();
