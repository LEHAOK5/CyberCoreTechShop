(function () {
  var SESSION_ID_KEY = "cybercore_chat_session_id";
  var MESSAGES_KEY = "cybercore_chat_messages";
  var OPEN_STATE_KEY = "cybercore_chat_open";

  var ICON_RESET =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';
  var ICON_CLOSE =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">' +
    '<path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
  var ICON_SEND =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>';
  var ICON_SPARK =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/><path d="M19 3v4"/><path d="M21 5h-4"/></svg>';
  var ICON_CHEVRON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="m9 18 6-6-6-6"/></svg>';

  function getApiBaseUrl() {
    var cfg = window.CYBERCORE_CONFIG || {};
    var base = String(cfg.API_BASE_URL || "").trim();
    if (base) return base.replace(/\/+$/, "");
    if (window.location.protocol === "file:") return "http://localhost:5000/api";
    return "/api";
  }

  function resolveAssetPath(assetPath) {
    var raw = String(assetPath || "").trim();
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw) || raw.indexOf("/") === 0) {
      return raw;
    }
    var inSubdir = /\/Account_Page\//i.test(window.location.pathname);
    return (inSubdir ? "../" : "") + raw;
  }

  function generateSessionId() {
    var chars = "abcdefghijklmnopqrstuvwxyz0123456789";
    var suffix = "";
    for (var i = 0; i < 8; i++) {
      suffix += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return "shop-sess-" + suffix;
  }

  function getOrCreateSessionId() {
    try {
      var existing = sessionStorage.getItem(SESSION_ID_KEY);
      if (existing) return existing;
      var created = generateSessionId();
      sessionStorage.setItem(SESSION_ID_KEY, created);
      return created;
    } catch (_) {
      return generateSessionId();
    }
  }

  function loadMessages() {
    try {
      var raw = sessionStorage.getItem(MESSAGES_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveMessages(list) {
    try {
      var sanitized = list.slice(-30).map(function (item) {
        return {
          role: item.role,
          content: item.content,
          suggestedProducts: Array.isArray(item.suggestedProducts) ? item.suggestedProducts : undefined,
        };
      });
      sessionStorage.setItem(MESSAGES_KEY, JSON.stringify(sanitized));
    } catch (_) {}
  }

  function escapeHtml(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function isSafeHref(url) {
    var trimmed = String(url || "").trim();
    return (
      /^https?:\/\//i.test(trimmed) ||
      trimmed.indexOf("/t/") === 0 ||
      trimmed.indexOf("/api/v1/reports/") === 0 ||
      trimmed.indexOf("/internal/v1/export") === 0 ||
      trimmed.indexOf("/") === 0
    );
  }

  function renderSafeMessageContent(rawText) {
    var escaped = escapeHtml(rawText || "");
    var placeholders = [];

    function putPlaceholder(html) {
      var idx = placeholders.length;
      placeholders.push(html);
      return "\u0000CCPH" + idx + "\u0000";
    }

    escaped = escaped.replace(/`([^`\n]+)`/g, function (_, code) {
      return putPlaceholder("<code>" + code + "</code>");
    });

    escaped = escaped.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (match, label, url) {
      if (!isSafeHref(url)) return match;
      return putPlaceholder(
        '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + "</a>"
      );
    });

    escaped = escaped.replace(
      /(^|[\s(>])((?:https?:\/\/[^\s<)]+|\/t\/[^\s<)]+|\/api\/v1\/reports\/[^\s<)]+|\/internal\/v1\/export(?:\?[^\s<)]+)?))/g,
      function (_, prefix, url) {
        if (!isSafeHref(url)) return _;
        return (
          prefix +
          putPlaceholder(
            '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + url + "</a>"
          )
        );
      }
    );

    escaped = escaped.replace(/^#{1,4}\s+(.+)$/gm, "<strong>$1</strong>");
    escaped = escaped.replace(/(?:\r?\n)*^-{3,}$(?:\r?\n)*/gm, '<hr class="cc-msg-hr">');
    escaped = escaped.replace(/^(\s*)[*-]\s+/gm, function (_, indent) {
      return indent && indent.length >= 2 ? "&nbsp;&nbsp;◦ " : "• ";
    });
    escaped = escaped.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    escaped = escaped.replace(/\r?\n/g, "<br>");

    escaped = escaped.replace(/\u0000CCPH(\d+)\u0000/g, function (_, idx) {
      return placeholders[Number(idx)] || "";
    });

    return escaped;
  }

  function formatVnd(amount) {
    var num = Number(amount);
    if (!Number.isFinite(num)) return "0 đ";
    return num.toLocaleString("vi-VN") + " đ";
  }

  async function sendChatMessageApi(sessionId, messages, protectionEnabled) {
    if (protectionEnabled === undefined) protectionEnabled = true;

    var headers = {
      "Content-Type": "application/json",
    };

    if (typeof window !== "undefined" && window.WIT_GATE_DEVICE_ID) {
      headers["X-Device-Id"] = window.WIT_GATE_DEVICE_ID;
    }

    var response = await fetch(getApiBaseUrl() + "/chat", {
      method: "POST",
      headers: headers,
      body: JSON.stringify({
        sessionId: sessionId,
        messages: messages.slice(-20).map(function (m) {
          return { role: m.role, content: m.content };
        }),
        protectionEnabled: protectionEnabled,
      }),
    });

    if (response.status === 403) {
      var err = await response.json().catch(function () {
        return null;
      });
      if (err && err.error === "DEVICE_BANNED" && typeof window.WITGateLockout === "function") {
        window.WITGateLockout(err);
        return null;
      }
      throw new Error((err && err.message) || "Truy cập bị từ chối (403)");
    }

    if (!response.ok) {
      var errData = await response.json().catch(function () {
        return null;
      });
      throw new Error((errData && errData.message) || "Lỗi kết nối (" + response.status + ")");
    }

    return response.json();
  }

  function initWidget() {
    if (document.getElementById("cc-chat-root")) return;

    var logoSrc = resolveAssetPath("imgs/header_Logo-CyberCoreTechShop.png");
    var sessionId = getOrCreateSessionId();
    var messages = loadMessages();
    var isSending = false;

    var root = document.createElement("div");
    root.id = "cc-chat-root";
    root.innerHTML =
      '<button type="button" class="cc-chat-launcher" id="cc-chat-launcher" aria-label="Mở trợ lý tư vấn CyberCoreTechShop">' +
      '  <div class="cc-launcher-avatar-wrap">' +
      '    <img class="cc-chat-launcher-avatar" src="' + escapeHtml(logoSrc) + '" alt="CyberCoreTechShop">' +
      '    <span class="cc-launcher-dot"></span>' +
      "  </div>" +
      '  <div class="cc-chat-launcher-text">' +
      '    <span class="cc-chat-launcher-title">Trợ lý tư vấn CyberCoreTechShop</span>' +
      '    <span class="cc-chat-launcher-sub">Hỗ trợ trực tuyến 24/7</span>' +
      "  </div>" +
      "</button>" +
      '<section class="cc-chat-panel" id="cc-chat-panel" aria-label="Cửa sổ tư vấn CyberCoreTechShop">' +
      '  <header class="cc-chat-header">' +
      '    <div class="cc-chat-brand">' +
      '      <div class="cc-chat-brand-logo">' +
      '        <img src="' + escapeHtml(logoSrc) + '" alt="CyberCoreTechShop">' +
      '        <span class="cc-online-ring"></span>' +
      "      </div>" +
      '      <div class="cc-chat-brand-info">' +
      '        <div class="cc-chat-brand-name">Trợ lý tư vấn CyberCoreTechShop</div>' +
      '        <div class="cc-chat-brand-sub">Hỗ trợ trực tuyến 24/7</div>' +
      "      </div>" +
      "    </div>" +
      '    <div class="cc-chat-actions">' +
      '      <button type="button" class="cc-chat-icon-btn" id="cc-chat-reset" title="Cuộc trò chuyện mới" aria-label="Cuộc trò chuyện mới">' +
      ICON_RESET +
      "</button>" +
      '      <button type="button" class="cc-chat-icon-btn" id="cc-chat-close" title="Thu gọn" aria-label="Thu gọn">' +
      ICON_CLOSE +
      "</button>" +
      "    </div>" +
      "  </header>" +
      '  <div class="cc-chat-body" id="cc-chat-body"></div>' +
      '  <footer class="cc-chat-footer">' +
      '    <form class="cc-chat-form" id="cc-chat-form">' +
      '      <input type="text" class="cc-chat-input" id="cc-chat-input" maxlength="2000" placeholder="Nhập câu hỏi về linh kiện, giá bán, đơn hàng..." autocomplete="off">' +
      '      <button type="submit" class="cc-chat-send" id="cc-chat-send" title="Gửi tin nhắn" aria-label="Gửi tin nhắn">' +
      ICON_SEND +
      "</button>" +
      "    </form>" +
      "  </footer>" +
      "</section>";

    document.body.appendChild(root);

    var launcher = document.getElementById("cc-chat-launcher");
    var panel = document.getElementById("cc-chat-panel");
    var bodyEl = document.getElementById("cc-chat-body");
    var formEl = document.getElementById("cc-chat-form");
    var inputEl = document.getElementById("cc-chat-input");
    var sendBtn = document.getElementById("cc-chat-send");
    var resetBtn = document.getElementById("cc-chat-reset");
    var closeBtn = document.getElementById("cc-chat-close");

    function setOpen(open) {
      if (open) {
        panel.classList.add("is-open");
        launcher.style.display = "none";
        try {
          sessionStorage.setItem(OPEN_STATE_KEY, "1");
        } catch (_) {}
        setTimeout(function () {
          inputEl.focus();
          bodyEl.scrollTop = bodyEl.scrollHeight;
        }, 40);
      } else {
        panel.classList.remove("is-open");
        launcher.style.display = "inline-flex";
        try {
          sessionStorage.removeItem(OPEN_STATE_KEY);
        } catch (_) {}
      }
    }

    function openProductFromSuggestion(product) {
      if (window.CyberCoreShop && typeof window.CyberCoreShop.openProductDetail === "function") {
        window.CyberCoreShop.openProductDetail(product.slug || product.name);
        return;
      }
      var homePrefix = /\/Account_Page\//i.test(window.location.pathname) ? "../index.html" : "index.html";
      window.location.href = homePrefix + "?product=" + encodeURIComponent(product.slug || product.name);
    }

    function renderMessages() {
      bodyEl.innerHTML = "";

      if (messages.length === 0) {
        var card = document.createElement("div");
        card.className = "cc-welcome-card";
        card.innerHTML =
          '<div class="cc-welcome-top">' +
          '  <span class="cc-welcome-icon">' + ICON_SPARK + "</span>" +
          '  <h3 class="cc-welcome-title">Xin chào! CyberCoreTechShop sẵn sàng hỗ trợ bạn.</h3>' +
          "</div>" +
          '<p class="cc-welcome-desc">Bạn có thể hỏi nhanh về thông số linh kiện, số lượng còn hàng, ưu đãi đang áp dụng hoặc tra cứu tình trạng đơn hàng.</p>' +
          '<div class="cc-quick-grid">' +
          '  <button type="button" class="cc-quick-btn" data-prompt="Tư vấn cho mình màn hình LCD 1602 hoặc LCD OLED và tồn kho hiện tại"><span>Tư vấn màn hình LCD / OLED &amp; tồn kho</span><span class="cc-quick-arrow">→</span></button>' +
          '  <button type="button" class="cc-quick-btn" data-prompt="Gợi ý các linh kiện hoặc module có giá dưới 100k đang bán"><span>Gợi ý linh kiện dưới 100.000đ</span><span class="cc-quick-arrow">→</span></button>' +
          '  <button type="button" class="cc-quick-btn" data-prompt="Shop đang có mã giảm giá nào và điều kiện freeship ra sao?"><span>Ưu đãi mã giảm giá &amp; chính sách FreeShip</span><span class="cc-quick-arrow">→</span></button>' +
          '  <button type="button" class="cc-quick-btn" data-prompt="Kiểm tra giúp mình trạng thái đơn hàng CC-202601"><span>Tra cứu trạng thái đơn hàng CC-202601</span><span class="cc-quick-arrow">→</span></button>' +
          "</div>";

        card.querySelectorAll(".cc-quick-btn").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var promptText = btn.getAttribute("data-prompt");
            if (promptText) handleSend(promptText);
          });
        });

        bodyEl.appendChild(card);
        return;
      }

      messages.forEach(function (msg) {
        var row = document.createElement("div");
        row.className = "cc-msg-row " + (msg.role === "user" ? "is-user" : "is-assistant");

        var bubble = document.createElement("div");
        bubble.className = "cc-msg-bubble";
        bubble.innerHTML = renderSafeMessageContent(msg.content);
        row.appendChild(bubble);

        if (
          msg.role === "assistant" &&
          Array.isArray(msg.suggestedProducts) &&
          msg.suggestedProducts.length > 0
        ) {
          var list = document.createElement("div");
          list.className = "cc-product-list";

          msg.suggestedProducts.slice(0, 3).forEach(function (prod) {
            var pCard = document.createElement("button");
            pCard.type = "button";
            pCard.className = "cc-product-card";
            var hasSale = prod.salePrice !== null && prod.salePrice !== undefined;
            var priceHtml = hasSale
              ? '<span class="cc-product-sale">' +
                formatVnd(prod.salePrice) +
                '</span><span class="cc-product-orig">' +
                formatVnd(prod.price) +
                "</span>"
              : '<span class="cc-product-sale">' + formatVnd(prod.price) + "</span>";

            var badgeHtml = prod.isFreeship
              ? '<span class="cc-product-badge">FreeShip</span>'
              : "";

            pCard.innerHTML =
              '<img class="cc-product-thumb" src="' +
              escapeHtml(resolveAssetPath(prod.imageUrl)) +
              '" alt="' +
              escapeHtml(prod.name) +
              '">' +
              '<div class="cc-product-info">' +
              '  <div class="cc-product-top">' +
              '    <span class="cc-product-name">' + escapeHtml(prod.name) + "</span>" +
              badgeHtml +
              "  </div>" +
              '  <div class="cc-product-prices">' + priceHtml + "</div>" +
              '  <div class="cc-product-stock">Còn ' + escapeHtml(String(prod.totalStock ?? 0)) + " sản phẩm</div>" +
              "</div>" +
              '<span class="cc-product-cta">' + ICON_CHEVRON + "</span>";

            pCard.addEventListener("click", function () {
              openProductFromSuggestion(prod);
            });
            list.appendChild(pCard);
          });

          row.appendChild(list);
        }

        bodyEl.appendChild(row);
      });

      if (isSending) {
        var typing = document.createElement("div");
        typing.className = "cc-typing";
        typing.innerHTML = "<span></span><span></span><span></span>";
        bodyEl.appendChild(typing);
      }

      bodyEl.scrollTop = bodyEl.scrollHeight;
    }

    async function handleSend(overrideText) {
      if (isSending) return;
      var text = String(overrideText !== undefined ? overrideText : inputEl.value || "").trim();
      if (!text) return;

      if (overrideText === undefined) {
        inputEl.value = "";
      }

      messages.push({ role: "user", content: text });
      saveMessages(messages);
      isSending = true;
      sendBtn.disabled = true;
      renderMessages();

      var lockedOut = false;
      try {
        var res = await sendChatMessageApi(sessionId, messages, true);
        if (res === null) {
          lockedOut = true;
          return;
        }

        messages.push({
          role: "assistant",
          content: res.reply || "Xin lỗi, mình chưa nhận được phản hồi hợp lệ.",
          suggestedProducts: Array.isArray(res.suggestedProducts) ? res.suggestedProducts : [],
        });
        saveMessages(messages);
      } catch (err) {
        messages.push({
          role: "assistant",
          content:
            "Hiện kết nối tư vấn đang tạm gián đoạn (" +
            (err && err.message ? err.message : "lỗi mạng") +
            "). Bạn vui lòng thử lại sau ít phút nhé.",
        });
        saveMessages(messages);
      } finally {
        isSending = false;
        sendBtn.disabled = false;
        if (!lockedOut) {
          renderMessages();
        }
      }
    }

    launcher.addEventListener("click", function () {
      setOpen(true);
    });

    closeBtn.addEventListener("click", function () {
      setOpen(false);
    });

    resetBtn.addEventListener("click", function () {
      if (isSending) return;
      sessionId = generateSessionId();
      messages = [];
      try {
        sessionStorage.setItem(SESSION_ID_KEY, sessionId);
        sessionStorage.removeItem(MESSAGES_KEY);
      } catch (_) {}
      renderMessages();
    });

    formEl.addEventListener("submit", function (e) {
      e.preventDefault();
      handleSend();
    });

    window.CyberCoreChatbot = {
      openWithPrompt: function (promptText) {
        setOpen(true);
        if (promptText) {
          handleSend(promptText);
        }
      },
      sendChatMessageApi: sendChatMessageApi,
    };

    renderMessages();
    try {
      if (sessionStorage.getItem(OPEN_STATE_KEY) === "1") {
        setOpen(true);
      }
    } catch (_) {}
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initWidget);
  } else {
    initWidget();
  }
})();
