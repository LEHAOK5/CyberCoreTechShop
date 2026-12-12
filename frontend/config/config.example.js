/**
 * Cấu hình Frontend cho CyberCoreTechShop (Bản mẫu).
 * Sao chép sang config.js và điền URL + API Key WIT-Gate khi sẵn sàng.
 */
window.CYBERCORE_CONFIG = {
  // Nếu chạy cùng Express server (http://localhost:5000) có thể để rỗng "" để tự dùng origin hiện tại,
  // hoặc chỉ định rõ ví dụ: "http://localhost:5000/api"
  API_BASE_URL: "",

  // URL & API Key WIT-Gate tách riêng — ĐỂ TRỐNG để bạn tự bổ sung sau:
  // Ví dụ WIT_GATE_GUARD_URL: "https://wit-gate-backend.vercel.app/sdk/guard.js"
  // Ví dụ WIT_GATE_API_KEY:   "wit-live-..."
  WIT_GATE_GUARD_URL: "",
  WIT_GATE_API_KEY: "",
};
