/* ==========================================================================
   1. HIỆU ỨNG HEADER & NAVIGATION (Từ file header_navigation_secondary.js)
   ========================================================================== */

document.addEventListener("DOMContentLoaded", function () {
    const headerSecondary = document.getElementById("header-secondary");
    if (!headerSecondary) return;

    function handleScroll() {
        const triggerPointInPx = (window.innerWidth / 100) * 90;
        if (window.scrollY > triggerPointInPx) {
            headerSecondary.classList.add("header-secondary-show");
        } else {
            headerSecondary.classList.remove("header-secondary-show");
        }
    }

    window.addEventListener("scroll", handleScroll);
    handleScroll();
});

document.addEventListener("DOMContentLoaded", function () {
    const navigationSecondary = document.getElementById("navigation-secondary");
    const nutBam = document.querySelector(".header-secondary-main-content-bottom-button");
    if (!navigationSecondary || !nutBam) return;

    function handleScroll() {
        const triggerPointInPx = (window.innerWidth / 100) * 90;
        if (window.scrollY <= triggerPointInPx) {
            navigationSecondary.classList.remove("navigation-secondary-show");
            nutBam.classList.remove("close");
        }
    }

    window.addEventListener("scroll", handleScroll);
    handleScroll();

    nutBam.addEventListener("click", function () {
        navigationSecondary.classList.toggle("navigation-secondary-show");
        nutBam.classList.toggle("close");
    });
});

/* ==========================================================================
   2. XỬ LÝ CONTENT 1: TAB SALE & FREESHIP
   ========================================================================== */

document.addEventListener("DOMContentLoaded", function () {
    const btnAs = document.querySelectorAll(".content-1-line-row-extend-navigation-sale");
    const btnBs = document.querySelectorAll(".content-1-line-row-extend-navigation-freeship");
    const divA = document.getElementById("content-1-sale");
    const divB = document.getElementById("content-1-freeship");

    if (!divA || !divB) return;

    function showContent(divToShow) {
        [divA, divB].forEach((div) => div.classList.remove("show"));
        divToShow.classList.add("show");
    }

    btnAs.forEach((btnA) => btnA.addEventListener("click", () => showContent(divA)));
    btnBs.forEach((btnB) => btnB.addEventListener("click", () => showContent(divB)));
});

/* ==========================================================================
   3. ĐỒNG BỘ DỮ LIỆU SUPABASE, TÌM KIẾM, CHI TIẾT SẢN PHẨM & GIỎ HÀNG
   ========================================================================== */

document.addEventListener("DOMContentLoaded", function () {
    const CART_STORAGE_KEY = "cybercore_cart_v1";
    let catalogProducts = [];

    function getApiBase() {
        const cfg = window.CYBERCORE_CONFIG || {};
        const base = String(cfg.API_BASE_URL || "").trim();
        if (base) return base.replace(/\/+$/, "");
        if (window.location.protocol === "file:") return "http://localhost:5000/api";
        return "/api";
    }

    function formatVnd(amount) {
        const num = Number(amount);
        return Number.isFinite(num) ? num.toLocaleString("vi-VN") + " đ" : "0 đ";
    }

    function escapeHtml(text) {
        return String(text || "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function normalizeText(str) {
        return String(str || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/đ/g, "d");
    }

    function parsePriceText(str) {
        const digits = String(str || "").replace(/[^\d]/g, "");
        return digits ? Number(digits) : 0;
    }

    // Fallback trích xuất sản phẩm trực tiếp từ DOM nếu chưa chạy Backend
    function extractProductsFromDom() {
        const list = [];
        document.querySelectorAll(".content-1-line-row").forEach((row, idx) => {
            const name = row.querySelector(".content-1-line-row-name")?.textContent?.trim();
            const img = row.querySelector("img")?.getAttribute("src") || "";
            const orig = parsePriceText(row.querySelector(".content-1-line-row-price")?.textContent);
            const sale = parsePriceText(row.querySelector(".content-1-line-row-sale")?.textContent);
            const stock = parsePriceText(row.querySelector(".content-1-line-row-available")?.textContent);
            const isFreeship = Boolean(row.closest("#content-1-freeship"));
            if (name) {
                list.push({
                    id: idx + 1,
                    slug: normalizeText(name).replace(/[^a-z0-9]+/g, "-"),
                    name,
                    brand: "CyberCore Partner",
                    categoryName: isFreeship ? "Mạch điện - Module" : "Linh kiện điện tử",
                    price: orig,
                    salePrice: sale || null,
                    effectivePrice: sale || orig,
                    warrantyMonths: 12,
                    imageUrl: img,
                    isFreeship,
                    totalStock: stock,
                    description: "Linh kiện điện tử chính hãng tại CyberCoreTechShop.",
                    variants: [{ sku: "CC-" + (idx + 1), variantName: "Tiêu chuẩn", color: "Tiêu chuẩn", size: "Chuẩn NSX", stock }],
                });
            }
        });
        document.querySelectorAll(".content-2-line-row-product").forEach((card, idx) => {
            const name = card.querySelector(".content-2-line-row-product-name")?.textContent?.trim();
            const img = card.querySelector("img")?.getAttribute("src") || "";
            const price = parsePriceText(card.querySelector(".content-2-line-row-product-price")?.textContent);
            if (name) {
                list.push({
                    id: 100 + idx,
                    slug: normalizeText(name).replace(/[^a-z0-9]+/g, "-"),
                    name,
                    brand: "CyberCore Partner",
                    categoryName: "Mạch điện - Module",
                    price,
                    salePrice: null,
                    effectivePrice: price,
                    warrantyMonths: 12,
                    imageUrl: img,
                    isFreeship: false,
                    totalStock: 20,
                    description: "Linh kiện điện tử nổi bật tại CyberCoreTechShop.",
                    variants: [{ sku: "CC-N-" + (idx + 1), variantName: "Tiêu chuẩn", color: "Tiêu chuẩn", size: "Chuẩn NSX", stock: 20 }],
                });
            }
        });
        return list;
    }

    async function loadCatalog() {
        const domFallback = extractProductsFromDom();
        try {
            const res = await fetch(getApiBase() + "/products");
            if (!res.ok) throw new Error("API status " + res.status);
            const data = await res.json();
            if (Array.isArray(data.products) && data.products.length > 0) {
                catalogProducts = data.products;
                return catalogProducts;
            }
        } catch (_) {
            // Dùng fallback DOM nếu người dùng mở HTML tĩnh không qua Backend
        }
        catalogProducts = domFallback;
        return catalogProducts;
    }

    function findProduct(slugOrName) {
        const key = normalizeText(slugOrName).trim();
        return (
            catalogProducts.find((p) => normalizeText(p.slug) === key) ||
            catalogProducts.find((p) => normalizeText(p.name) === key) ||
            catalogProducts.find((p) => normalizeText(p.name).includes(key))
        );
    }

    // ---- Giỏ hàng persistent (localStorage) ----
    function loadCart() {
        try {
            const raw = localStorage.getItem(CART_STORAGE_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (_) {
            return [];
        }
    }

    function saveCart(items) {
        try {
            localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
        } catch (_) {}
        updateCartDisplay(items);
    }

    const cartIcon = document.querySelector(".header-secondary-main-content-top-right-cart");
    const cartBadge = document.querySelector(".header-secondary-main-content-top-right-cart-number");

    function updateCartDisplay(items = loadCart()) {
        const totalQty = items.reduce((sum, item) => sum + Number(item.qty || 0), 0);
        if (!cartBadge) return;
        cartBadge.textContent = String(totalQty);
        if (totalQty > 0) {
            cartBadge.classList.add("numbershow");
            if (cartIcon) cartIcon.classList.add("cartshow");
        } else {
            cartBadge.classList.remove("numbershow");
            if (cartIcon) cartIcon.classList.remove("cartshow");
        }
    }

    function addToCart(product, variant = null) {
        if (!product) return;
        const cart = loadCart();
        const sku = variant ? variant.sku : product.variants?.[0]?.sku || product.slug;
        const existing = cart.find((i) => i.sku === sku);
        if (existing) {
            existing.qty += 1;
        } else {
            cart.push({
                slug: product.slug,
                name: product.name,
                sku,
                variantName: variant ? variant.variantName : product.variants?.[0]?.variantName || "Tiêu chuẩn",
                price: product.salePrice !== null && product.salePrice !== undefined ? product.salePrice : product.price,
                imageUrl: product.imageUrl,
                qty: 1,
            });
        }
        saveCart(cart);
    }

    // ---- Modal chung ----
    const modalBackdrop = document.createElement("div");
    modalBackdrop.className = "cc-modal-backdrop";
    modalBackdrop.id = "cc-shop-modal";
    modalBackdrop.innerHTML =
        '<div class="cc-modal-box" role="dialog" aria-modal="true">' +
        '  <div class="cc-modal-head">' +
        '    <h3 class="cc-modal-title" id="cc-modal-title">CyberCoreTechShop</h3>' +
        '    <button type="button" class="cc-modal-close" id="cc-modal-close" aria-label="Đóng">✕</button>' +
        "  </div>" +
        '  <div class="cc-modal-body" id="cc-modal-body"></div>' +
        "</div>";
    document.body.appendChild(modalBackdrop);

    const modalTitle = document.getElementById("cc-modal-title");
    const modalBody = document.getElementById("cc-modal-body");
    const modalClose = document.getElementById("cc-modal-close");

    function closeModal() {
        modalBackdrop.classList.remove("is-open");
    }
    modalClose.addEventListener("click", closeModal);
    modalBackdrop.addEventListener("click", (e) => {
        if (e.target === modalBackdrop) closeModal();
    });

    function openProductDetail(slugOrName) {
        const prod = findProduct(slugOrName);
        if (!prod) {
            openCatalogModal("Tất cả linh kiện CyberCoreTechShop", catalogProducts);
            return;
        }

        const variants = Array.isArray(prod.variants) && prod.variants.length > 0 ? prod.variants : [];
        let selectedVariant = variants[0] || null;

        modalTitle.textContent = "Chi tiết sản phẩm — " + prod.name;
        const priceHtml =
            prod.salePrice !== null && prod.salePrice !== undefined
                ? `<span class="cc-detail-sale">${formatVnd(prod.salePrice)}</span><span class="cc-detail-orig">${formatVnd(prod.price)}</span>`
                : `<span class="cc-detail-sale">${formatVnd(prod.price)}</span>`;

        const specsHtml = prod.specs
            ? Object.entries(prod.specs)
                  .filter(([k]) => k !== "section")
                  .map(([k, v]) => `<div>• <strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</div>`)
                  .join("")
            : "";

        modalBody.innerHTML =
            `<div class="cc-detail-grid">` +
            `  <img class="cc-detail-img" src="${escapeHtml(prod.imageUrl)}" alt="${escapeHtml(prod.name)}">` +
            `  <div>` +
            `    <div style="font-size:20px;font-weight:700;">${escapeHtml(prod.name)}</div>` +
            `    <div class="cc-detail-meta">Danh mục: <strong>${escapeHtml(prod.categoryName)}</strong> • Hãng: <strong>${escapeHtml(prod.brand)}</strong> • Bảo hành: ${prod.warrantyMonths || 12} tháng${prod.isFreeship ? " • <strong>FreeShip</strong>" : ""}</div>` +
            `    <div class="cc-detail-price">${priceHtml}</div>` +
            `    <div style="font-size:13.5px;line-height:1.5;color:#334155;">${escapeHtml(prod.description)}</div>` +
            `    <div style="font-size:12.5px;color:#475569;margin-top:8px;">${specsHtml}</div>` +
            `    <div style="margin-top:12px;font-size:13px;font-weight:700;">Biến thể & Tồn kho (Tổng còn: <span id="cc-detail-stock">${selectedVariant ? selectedVariant.stock : prod.totalStock}</span>):</div>` +
            `    <div class="cc-variant-list" id="cc-variant-list"></div>` +
            `    <div class="cc-detail-actions">` +
            `      <button type="button" class="cc-btn-primary" id="cc-detail-add">Thêm vào giỏ hàng</button>` +
            `      <button type="button" class="cc-btn-outline" id="cc-detail-ask">Hỏi Chatbot về sản phẩm này</button>` +
            `    </div>` +
            `  </div>` +
            `</div>`;

        const varListEl = document.getElementById("cc-variant-list");
        const stockEl = document.getElementById("cc-detail-stock");
        variants.forEach((v, i) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "cc-variant-chip" + (i === 0 ? " is-active" : "");
            btn.textContent = `${v.variantName} (${v.sku} • Còn ${v.stock})`;
            btn.addEventListener("click", () => {
                selectedVariant = v;
                varListEl.querySelectorAll(".cc-variant-chip").forEach((c) => c.classList.remove("is-active"));
                btn.classList.add("is-active");
                stockEl.textContent = String(v.stock);
            });
            varListEl.appendChild(btn);
        });

        document.getElementById("cc-detail-add").addEventListener("click", () => {
            addToCart(prod, selectedVariant);
            openCartModal();
        });

        document.getElementById("cc-detail-ask").addEventListener("click", () => {
            closeModal();
            if (window.CyberCoreChatbot && typeof window.CyberCoreChatbot.openWithPrompt === "function") {
                window.CyberCoreChatbot.openWithPrompt(`Tư vấn chi tiết và kiểm tra tồn kho sản phẩm ${prod.name}`);
            }
        });

        modalBackdrop.classList.add("is-open");
    }

    function openCatalogModal(title, items) {
        modalTitle.textContent = `${title} (${items.length} sản phẩm)`;
        if (!items || items.length === 0) {
            modalBody.innerHTML = `<p style="margin:0;color:#475569;">Không tìm thấy linh kiện phù hợp. Bạn có thể hỏi Trợ lý tư vấn ở góc dưới bên phải để được gợi ý nhanh!</p>`;
            modalBackdrop.classList.add("is-open");
            return;
        }

        const grid = document.createElement("div");
        grid.className = "cc-catalog-grid";
        items.forEach((p) => {
            const card = document.createElement("div");
            card.className = "cc-catalog-item";
            const activePrice = p.salePrice !== null && p.salePrice !== undefined ? p.salePrice : p.price;
            card.innerHTML =
                `<img src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.name)}">` +
                `<div style="font-weight:700;font-size:13.5px;">${escapeHtml(p.name)}</div>` +
                `<div style="font-size:12px;color:#64748b;">${escapeHtml(p.brand)} • Còn ${p.totalStock ?? 0}</div>` +
                `<div style="font-weight:700;color:#dc2626;font-size:14px;">${formatVnd(activePrice)}</div>`;
            card.addEventListener("click", () => openProductDetail(p.slug || p.name));
            grid.appendChild(card);
        });

        modalBody.innerHTML = "";
        modalBody.appendChild(grid);
        modalBackdrop.classList.add("is-open");
    }

    function openCartModal() {
        const cart = loadCart();
        modalTitle.textContent = "Giỏ hàng CyberCoreTechShop";
        if (cart.length === 0) {
            modalBody.innerHTML = `<p style="margin:0;color:#475569;">Giỏ hàng của bạn đang trống. Hãy bấm nút <strong>+</strong> hoặc chọn sản phẩm để thêm vào giỏ.</p>`;
            modalBackdrop.classList.add("is-open");
            return;
        }

        const container = document.createElement("div");
        let total = 0;
        cart.forEach((item, idx) => {
            total += Number(item.price) * Number(item.qty);
            const row = document.createElement("div");
            row.className = "cc-cart-row";
            row.innerHTML =
                `<div class="cc-cart-left">` +
                `  <img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.name)}">` +
                `  <div>` +
                `    <div style="font-weight:700;font-size:14px;">${escapeHtml(item.name)}</div>` +
                `    <div style="font-size:12px;color:#64748b;">${escapeHtml(item.variantName)} (${escapeHtml(item.sku)}) — ${formatVnd(item.price)}</div>` +
                `  </div>` +
                `</div>` +
                `<div class="cc-cart-qty">` +
                `  <button type="button" data-op="dec">-</button>` +
                `  <span>${item.qty}</span>` +
                `  <button type="button" data-op="inc">+</button>` +
                `  <button type="button" data-op="del" title="Xóa">✕</button>` +
                `</div>`;

            row.querySelector('[data-op="dec"]').addEventListener("click", () => {
                if (cart[idx].qty > 1) cart[idx].qty -= 1;
                else cart.splice(idx, 1);
                saveCart(cart);
                openCartModal();
            });
            row.querySelector('[data-op="inc"]').addEventListener("click", () => {
                cart[idx].qty += 1;
                saveCart(cart);
                openCartModal();
            });
            row.querySelector('[data-op="del"]').addEventListener("click", () => {
                cart.splice(idx, 1);
                saveCart(cart);
                openCartModal();
            });
            container.appendChild(row);
        });

        const summary = document.createElement("div");
        summary.style.marginTop = "16px";
        summary.style.display = "flex";
        summary.style.justifyContent = "space-between";
        summary.style.alignItems = "center";
        summary.style.flexWrap = "wrap";
        summary.style.gap = "10px";
        summary.innerHTML =
            `<div style="font-size:16px;">Tạm tính: <strong style="color:#dc2626;">${formatVnd(total)}</strong></div>` +
            `<div style="display:flex;gap:8px;">` +
            `  <button type="button" class="cc-btn-outline" id="cc-cart-clear">Xóa giỏ</button>` +
            `  <button type="button" class="cc-btn-primary" id="cc-cart-ask-voucher">Hỏi Chatbot mã giảm giá</button>` +
            `</div>`;
        container.appendChild(summary);

        modalBody.innerHTML = "";
        modalBody.appendChild(container);
        document.getElementById("cc-cart-clear").addEventListener("click", () => {
            saveCart([]);
            openCartModal();
        });
        document.getElementById("cc-cart-ask-voucher").addEventListener("click", () => {
            closeModal();
            if (window.CyberCoreChatbot && typeof window.CyberCoreChatbot.openWithPrompt === "function") {
                window.CyberCoreChatbot.openWithPrompt(`Giỏ hàng của mình tạm tính ${formatVnd(total)}, shop có mã giảm giá hay freeship nào áp dụng được không?`);
            }
        });
        modalBackdrop.classList.add("is-open");
    }

    // ---- Gắn sự kiện đồng bộ toàn trang ----
    document.querySelectorAll(".content-1-line-row-shopping").forEach((btn) => {
        btn.addEventListener("click", (e) => {
            e.preventDefault();
            const row = btn.closest(".content-1-line-row");
            const name = row?.querySelector(".content-1-line-row-name")?.textContent?.trim();
            const prod = findProduct(name);
            if (prod) addToCart(prod);
        });
    });

    document.querySelectorAll('[data-product-link="1"]').forEach((link) => {
        link.addEventListener("click", (e) => {
            e.preventDefault();
            const row = link.closest(".content-1-line-row");
            const name =
                row?.querySelector(".content-1-line-row-name")?.textContent?.trim() ||
                link.querySelector(".content-2-line-row-product-name")?.textContent?.trim();
            if (name) openProductDetail(name);
        });
    });

    document.querySelectorAll('[data-action="open-cart"]').forEach((el) => {
        el.addEventListener("click", (e) => {
            e.preventDefault();
            openCartModal();
        });
    });

    document.querySelectorAll('[data-action="browse-all"]').forEach((el) => {
        el.addEventListener("click", (e) => {
            e.preventDefault();
            openCatalogModal("Tất cả sản phẩm CyberCoreTechShop", catalogProducts);
        });
    });

    document.querySelectorAll("[data-category]").forEach((el) => {
        el.addEventListener("click", (e) => {
            e.preventDefault();
            const cat = el.getAttribute("data-category");
            const filtered = catalogProducts.filter((p) => p.categorySlug === cat);
            openCatalogModal("Danh mục: " + (filtered[0]?.categoryName || cat), filtered);
        });
    });

    document.querySelectorAll("[data-brand]").forEach((el) => {
        el.addEventListener("click", (e) => {
            e.preventDefault();
            const brand = el.getAttribute("data-brand") || "";
            const normBrand = normalizeText(brand);
            const filtered = catalogProducts.filter((p) => normalizeText(p.brand).includes(normBrand));
            openCatalogModal("Thương hiệu: " + brand, filtered);
        });
    });

    document.querySelectorAll("[data-section]").forEach((el) => {
        el.addEventListener("click", (e) => {
            e.preventDefault();
            const sec = el.getAttribute("data-section");
            let filtered = catalogProducts;
            let title = "Sản phẩm nổi bật";
            if (sec === "sale") {
                title = "Sản phẩm đang Sale";
                filtered = catalogProducts.filter((p) => p.salePrice !== null && !p.isFreeship);
            } else if (sec === "freeship") {
                title = "Sản phẩm FreeShip";
                filtered = catalogProducts.filter((p) => p.isFreeship);
            } else if (sec === "new") {
                title = "Sản phẩm mới";
                filtered = catalogProducts.filter((p) => p.isNew);
            } else if (sec === "bestseller") {
                title = "Sản phẩm bán chạy";
                filtered = catalogProducts.filter((p) => p.isBestseller);
            }
            openCatalogModal(title, filtered);
        });
    });

    document.querySelectorAll('[data-action="open-chat"]').forEach((el) => {
        el.addEventListener("click", (e) => {
            e.preventDefault();
            const prompt = el.getAttribute("data-prompt") || "";
            if (window.CyberCoreChatbot && typeof window.CyberCoreChatbot.openWithPrompt === "function") {
                window.CyberCoreChatbot.openWithPrompt(prompt);
            }
        });
    });

    const searchInput = document.querySelector(".header-secondary-main-content-bottom-search-input");
    const searchBtn = document.querySelector(".header-secondary-main-content-bottom-search-text");
    function runSearch() {
        const q = normalizeText(searchInput?.value || "").trim();
        if (!q) {
            openCatalogModal("Tất cả sản phẩm", catalogProducts);
            return;
        }
        const results = catalogProducts.filter((p) =>
            normalizeText(`${p.name} ${p.brand} ${p.categoryName} ${p.description}`).includes(q)
        );
        openCatalogModal(`Kết quả tìm kiếm "${searchInput.value.trim()}"`, results);
    }
    if (searchBtn) searchBtn.addEventListener("click", runSearch);
    if (searchInput) {
        searchInput.addEventListener("keydown", (e) => {
            if (e.key === "Enter") {
                e.preventDefault();
                runSearch();
            }
        });
    }

    window.CyberCoreShop = {
        openProductDetail,
        openCatalogModal,
        openCartModal,
    };

    updateCartDisplay();
    loadCatalog().then(() => {
        const params = new URLSearchParams(window.location.search);
        const targetProduct = params.get("product");
        if (targetProduct) {
            openProductDetail(targetProduct);
        }
    });
});
