/**
 * Cấu hình Frontend cho CyberCoreTechShop.
 * Giữ WIT_GATE_GUARD_URL và WIT_GATE_API_KEY trống để bạn tự bổ sung sau.
 */
window.CYBERCORE_CONFIG = {
  // Tự động dùng /api khi chạy cùng Backend (localhost:5000 hoặc production domain);
  // chỉ trỏ sang http://localhost:5000/api nếu mở file:// hoặc dev server khác cổng (3000/5500)
  API_BASE_URL: (function () {
    var proto = window.location.protocol;
    var host = window.location.hostname;
    var port = window.location.port;
    var isLocal = host === "localhost" || host === "127.0.0.1";
    if (proto === "file:" || (isLocal && port && port !== "5000")) {
      return "http://localhost:5000/api";
    }
    return "/api";
  })(),

  // URL & API Key WIT-Gate
  WIT_GATE_GUARD_URL: "https://wit-gate-backend.vercel.app/sdk/guard.js",
  WIT_GATE_API_KEY: "wit-live-a8FsYdaY5k2sSPoRbzMzEpku4sgXHojT4ft73rQe0D8",
};
