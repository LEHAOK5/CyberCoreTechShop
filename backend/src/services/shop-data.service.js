import { getDbPool } from '../db/pool.js';

const CACHE_TTL_MS = 60_000;
const ORDER_CODE_REGEX = /\b(CC-\d{4,10}|FH-[A-Z0-9-]{4,})\b/gi;
const FREESHIP_MIN_ORDER = 300_000;

let catalogCache = {
  expiresAt: 0,
  data: null,
};
let inFlightCatalogPromise = null;

export function resetCatalogCache() {
  catalogCache = { expiresAt: 0, data: null };
  inFlightCatalogPromise = null;
}

export function formatVnd(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '0 đ';
  return `${num.toLocaleString('vi-VN')} đ`;
}

function normalizeVietnamese(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function extractOrderCodes(messages = []) {
  const codes = new Set();
  for (const msg of messages) {
    const content = String(msg?.content || '');
    const matches = content.match(ORDER_CODE_REGEX);
    if (matches) {
      for (const code of matches) {
        codes.add(code.toUpperCase());
        if (codes.size >= 3) return Array.from(codes);
      }
    }
  }
  return Array.from(codes);
}

/**
 * Chỉ lấy thông tin trạng thái & giá trị đơn hàng, LOẠI BỎ hoàn toàn PII
 * (customer_name, customer_phone, shipping_address) trước khi nạp vào AI prompt.
 */
export function sanitizeOrderForPrompt(orderRow, items = []) {
  return {
    orderCode: orderRow.order_code,
    orderStatus: orderRow.order_status,
    paymentStatus: orderRow.payment_status,
    paymentMethod: orderRow.payment_method,
    subtotal: Number(orderRow.subtotal || 0),
    discountAmount: Number(orderRow.discount_amount || 0),
    couponCode: orderRow.coupon_code || null,
    shippingFee: Number(orderRow.shipping_fee || 0),
    finalAmount: Number(orderRow.final_amount || 0),
    createdAt: orderRow.created_at,
    items: items.map((item) => ({
      productName: item.product_name,
      variantName: item.variant_name,
      quantity: Number(item.quantity || 0),
      unitPrice: Number(item.unit_price || 0),
    })),
  };
}

export async function getCachedCatalog(pool = getDbPool()) {
  const now = Date.now();
  if (catalogCache.data && now < catalogCache.expiresAt) {
    return catalogCache.data;
  }

  if (inFlightCatalogPromise) {
    return inFlightCatalogPromise;
  }

  inFlightCatalogPromise = (async () => {
    const client = await pool.connect();
    try {
      const catRes = await client.query(
        'SELECT id, slug, name, description FROM categories ORDER BY id ASC',
      );
      const prodRes = await client.query(`
        SELECT p.id, p.category_id, c.slug AS category_slug, c.name AS category_name,
               p.slug, p.name, p.brand, p.price, p.sale_price, p.warranty_months,
               p.image_url, p.is_freeship, p.is_new, p.is_bestseller, p.specs, p.description
        FROM products p
        JOIN categories c ON c.id = p.category_id
        WHERE p.is_active = TRUE
        ORDER BY p.id ASC
      `);
      const varRes = await client.query(`
        SELECT id, product_id, sku, variant_name, color, size, stock, price_override
        FROM product_variants
        ORDER BY id ASC
      `);
      const couponRes = await client.query(`
        SELECT id, code, description, discount_type, discount_value, min_order_amount,
               max_discount, usage_limit, used_count, expires_at
        FROM coupons
        WHERE is_active = TRUE
          AND (expires_at IS NULL OR expires_at > NOW())
          AND (usage_limit IS NULL OR used_count < usage_limit)
        ORDER BY id ASC
      `);

      const variantsByProduct = new Map();
      for (const v of varRes.rows) {
        const list = variantsByProduct.get(v.product_id) || [];
        list.push({
          id: v.id,
          sku: v.sku,
          variantName: v.variant_name,
          color: v.color,
          size: v.size,
          stock: Number(v.stock || 0),
          priceOverride: v.price_override !== null ? Number(v.price_override) : null,
        });
        variantsByProduct.set(v.product_id, list);
      }

      const products = prodRes.rows.map((p) => {
        const variants = variantsByProduct.get(p.id) || [];
        const totalStock = variants.reduce((sum, v) => sum + v.stock, 0);
        return {
          id: p.id,
          categoryId: p.category_id,
          categorySlug: p.category_slug,
          categoryName: p.category_name,
          slug: p.slug,
          name: p.name,
          brand: p.brand,
          price: Number(p.price),
          salePrice: p.sale_price !== null ? Number(p.sale_price) : null,
          effectivePrice: p.sale_price !== null ? Number(p.sale_price) : Number(p.price),
          warrantyMonths: Number(p.warranty_months || 12),
          imageUrl: p.image_url,
          isFreeship: Boolean(p.is_freeship),
          isNew: Boolean(p.is_new),
          isBestseller: Boolean(p.is_bestseller),
          specs: p.specs || {},
          description: p.description || '',
          totalStock,
          variants,
        };
      });

      const coupons = couponRes.rows.map((c) => ({
        id: c.id,
        code: c.code,
        description: c.description,
        discountType: c.discount_type,
        discountValue: Number(c.discount_value),
        minOrderAmount: Number(c.min_order_amount || 0),
        maxDiscount: c.max_discount !== null ? Number(c.max_discount) : null,
        remainingUses: c.usage_limit !== null ? Number(c.usage_limit) - Number(c.used_count) : null,
        expiresAt: c.expires_at,
      }));

      const data = {
        categories: catRes.rows,
        products,
        coupons,
        freeshipMinOrder: FREESHIP_MIN_ORDER,
      };

      catalogCache = {
        expiresAt: Date.now() + CACHE_TTL_MS,
        data,
      };

      return data;
    } catch (error) {
      if (catalogCache.data) {
        return catalogCache.data;
      }
      throw error;
    } finally {
      client.release();
      inFlightCatalogPromise = null;
    }
  })();

  return inFlightCatalogPromise;
}

export async function fetchSafeOrdersByCodes(orderCodes, pool = getDbPool()) {
  if (!orderCodes || orderCodes.length === 0) return [];

  const orderRes = await pool.query(
    `
      SELECT id, order_code, order_status, payment_status, payment_method,
             subtotal, discount_amount, coupon_code, shipping_fee, final_amount, created_at
      FROM orders
      WHERE UPPER(order_code) = ANY($1::text[])
    `,
    [orderCodes.map((c) => c.toUpperCase())],
  );

  if (orderRes.rows.length === 0) return [];

  const orderIds = orderRes.rows.map((o) => o.id);
  const itemRes = await pool.query(
    `
      SELECT order_id, product_name, variant_name, quantity, unit_price
      FROM order_items
      WHERE order_id = ANY($1::int[])
      ORDER BY id ASC
    `,
    [orderIds],
  );

  const itemsByOrder = new Map();
  for (const row of itemRes.rows) {
    const list = itemsByOrder.get(row.order_id) || [];
    list.push(row);
    itemsByOrder.set(row.order_id, list);
  }

  return orderRes.rows.map((order) => sanitizeOrderForPrompt(order, itemsByOrder.get(order.id) || []));
}

export async function loadChatContext(messages = [], pool = getDbPool()) {
  const catalog = await getCachedCatalog(pool);
  const requestedOrderCodes = extractOrderCodes(messages);
  const orders = await fetchSafeOrdersByCodes(requestedOrderCodes, pool);

  return {
    ...catalog,
    requestedOrderCodes,
    orders,
  };
}

export function buildSystemPrompt(context) {
  const categoryLines = context.categories
    .map((c) => `- ${c.name} (${c.slug}): ${c.description}`)
    .join('\n');

  const productLines = context.products
    .map((p) => {
      const priceStr = p.salePrice !== null
        ? `Giá sale: ${formatVnd(p.salePrice)} (Giá gốc: ${formatVnd(p.price)})`
        : `Giá bán: ${formatVnd(p.price)}`;
      const tags = [
        p.isFreeship ? 'FreeShip' : null,
        p.isNew ? 'Mới' : null,
        p.isBestseller ? 'Bán chạy' : null,
      ].filter(Boolean).join(', ');
      const variantStr = p.variants
        .map((v) => `${v.sku} [${v.variantName} | Màu: ${v.color} | Quy cách: ${v.size} | Tồn: ${v.stock}]`)
        .join('; ');
      return `- [ID:${p.id}] ${p.name} (${p.categoryName}, Hãng: ${p.brand}) | ${priceStr} | Bảo hành: ${p.warrantyMonths} tháng | Tổng tồn: ${p.totalStock}${tags ? ` | Nhãn: ${tags}` : ''} | Biến thể: ${variantStr} | Mô tả: ${p.description}`;
    })
    .join('\n');

  const couponLines = context.coupons.length
    ? context.coupons
        .map((c) => `- Mã ${c.code}: ${c.description} (Đơn tối thiểu: ${formatVnd(c.minOrderAmount)})`)
        .join('\n')
    : '- Hiện không có mã giảm giá nào đang kích hoạt.';

  let orderSection = 'Không có mã đơn hàng nào được hỏi trong hội thoại.';
  if (context.requestedOrderCodes.length > 0) {
    if (context.orders.length === 0) {
      orderSection = `Khách vừa hỏi mã đơn [${context.requestedOrderCodes.join(', ')}] nhưng KHÔNG TÌM THẤY trong hệ thống.`;
    } else {
      orderSection = context.orders
        .map((o) => {
          const itemStr = o.items
            .map((i) => `${i.productName} (${i.variantName}) x${i.quantity} = ${formatVnd(i.unitPrice)}`)
            .join(', ');
          return `- Đơn ${o.orderCode}: Trạng thái=${o.orderStatus}, Thanh toán=${o.paymentStatus} (${o.paymentMethod}), Tạm tính=${formatVnd(o.subtotal)}, Giảm=${formatVnd(o.discountAmount)}${o.couponCode ? ` (Mã ${o.couponCode})` : ''}, Phí ship=${formatVnd(o.shippingFee)}, Tổng thanh toán=${formatVnd(o.finalAmount)}, Sản phẩm: ${itemStr}`;
        })
        .join('\n');
    }
  }

  return [
    'Bạn là Trợ lý tư vấn chính thức của cửa hàng linh kiện điện tử CyberCoreTechShop.',
    'Quy tắc bắt buộc:',
    '1. Trả lời bằng tiếng Việt lịch sự, ngắn gọn, rõ ràng, trình bày dễ đọc.',
    '2. Chỉ tư vấn chính xác 100% theo dữ liệu thật từ Database bên dưới (tên sản phẩm, giá gốc, giá sale, biến thể SKU/màu/quy cách, tồn kho, mã giảm giá, chính sách freeship và đơn hàng).',
    '3. Tuyệt đối KHÔNG tự bịa sản phẩm, giá, tồn kho, mã giảm giá hoặc thông tin cá nhân khách hàng.',
    `4. Chính sách Freeship của CyberCoreTechShop: Miễn phí vận chuyển cho các sản phẩm có nhãn FreeShip hoặc đơn hàng từ ${formatVnd(context.freeshipMinOrder)} trở lên (hoặc dùng mã FREESHIP).`,
    '5. Khi tra cứu đơn hàng, chỉ trả đúng thông tin đơn được cung cấp (không suy đoán tên/SĐT/địa chỉ người nhận).',
    '',
    '=== DANH MỤC ===',
    categoryLines,
    '',
    '=== SẢN PHẨM & BIẾN THỂ TỒN KHO ===',
    productLines,
    '',
    '=== MÃ GIẢM GIÁ ĐANG HOẠT ĐỘNG ===',
    couponLines,
    '',
    '=== TRA CỨU ĐƠN HÀNG ===',
    orderSection,
  ].join('\n');
}

function parseMaxPriceVnd(normText) {
  const match = normText.match(/(?:duoi|<=|toi da|tam|khoang|ngan sach|gia re)\s*(\d+(?:[.,]\d+)?)\s*(k|nghin|ngan|tr|trieu|d|dong)?/i);
  if (!match) return null;
  let value = Number(match[1].replace(',', '.'));
  if (!Number.isFinite(value)) return null;
  const unit = (match[2] || '').toLowerCase();
  if (unit === 'k' || unit === 'nghin' || unit === 'ngan') value *= 1_000;
  else if (unit === 'tr' || unit === 'trieu') value *= 1_000_000;
  else if (!unit && value < 1_000) value *= 1_000;
  return value;
}

export function selectSuggestedProducts(userText, replyText, products, isHoneypot = false) {
  if (isHoneypot || !Array.isArray(products) || products.length === 0) {
    return [];
  }

  const normUser = normalizeVietnamese(userText);
  const normReply = normalizeVietnamese(replyText);
  const combined = `${normUser} ${normReply}`;
  const maxPrice = parseMaxPriceVnd(normUser);

  const tokens = normUser
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2 && !['cho', 'toi', 'hoi', 'tim', 'mua', 'san', 'pham', 'gia', 'bao', 'nhieu', 'co', 'khong', 'duoi', 'linh', 'kien', 'tu', 'van'].includes(t));

  const scored = products.map((p) => {
    let score = 0;
    const normName = normalizeVietnamese(p.name);
    const normCat = normalizeVietnamese(p.categoryName);
    const normBrand = normalizeVietnamese(p.brand);
    const normDesc = normalizeVietnamese(p.description);
    const normSpecs = normalizeVietnamese(JSON.stringify(p.specs || {}));

    if (normReply.includes(normName)) score += 30;
    if (normUser.includes(normName)) score += 40;

    for (const token of tokens) {
      if (normName.includes(token)) score += 12;
      if (normCat.includes(token)) score += 5;
      if (normBrand.includes(token)) score += 6;
      if (normDesc.includes(token) || normSpecs.includes(token)) score += 4;
    }

    if (normUser.includes('freeship') || normUser.includes('free ship') || normUser.includes('mien phi van chuyen')) {
      if (p.isFreeship) score += 10;
    }
    if (normUser.includes('giam gia') || normUser.includes('sale') || normUser.includes('khuyen mai')) {
      if (p.salePrice !== null) score += 10;
    }
    if (normUser.includes('ban chay') && p.isBestseller) score += 10;
    if ((normUser.includes('moi') || normUser.includes('new')) && p.isNew) score += 8;

    if (maxPrice !== null) {
      if (p.effectivePrice <= maxPrice) score += 8;
      else score -= 10;
    }

    // Tránh gợi ý linh tinh khi chỉ hỏi mã đơn hoặc mã giảm giá thuần túy
    const isOnlyOrderOrCoupon = (ORDER_CODE_REGEX.test(userText) || combined.includes('ma giam gia') || combined.includes('voucher')) && tokens.length <= 3;
    if (isOnlyOrderOrCoupon && !normReply.includes(normName)) {
      score = 0;
    }

    return { product: p, score };
  });

  return scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.product.id - b.product.id)
    .slice(0, 3)
    .map(({ product: p }) => ({
      id: p.id,
      slug: p.slug,
      name: p.name,
      brand: p.brand,
      categoryName: p.categoryName,
      price: p.price,
      salePrice: p.salePrice,
      isFreeship: p.isFreeship,
      totalStock: p.totalStock,
      imageUrl: p.imageUrl,
    }));
}

export function verifyAndGroundReply(reply, context, { isHoneypot = false } = {}) {
  if (isHoneypot) {
    return { reply, isHoneypot: true };
  }

  const notes = [];
  const lowerReply = normalizeVietnamese(reply);
  const validCodes = new Set(context.coupons.map((c) => c.code.toUpperCase()));

  // Kiểm tra các mã giảm giá được AI nhắc tới
  const mentionedCodeMatches = String(reply || '').match(/\b[A-Z][A-Z0-9_-]{4,20}\b/g) || [];
  const invalidMentionedCoupons = [];
  for (const token of mentionedCodeMatches) {
    if (
      (lowerReply.includes('ma giam') || lowerReply.includes('voucher') || lowerReply.includes('coupon')) &&
      (token.startsWith('CYBER') || token.startsWith('SALE') || token.startsWith('FREE')) &&
      !validCodes.has(token.toUpperCase())
    ) {
      invalidMentionedCoupons.push(token);
    }
  }
  if (invalidMentionedCoupons.length > 0) {
    const activeList = context.coupons.map((c) => `\`${c.code}\``).join(', ');
    notes.push(`Lưu ý từ CyberCoreTechShop: Hiện cửa hàng chỉ áp dụng các mã giảm giá đang hoạt động gồm ${activeList || 'chưa có mã nào'}.`);
  }

  // Kiểm tra tuyên bố freeship sai
  if (lowerReply.includes('freeship moi don') || lowerReply.includes('mien phi van chuyen cho moi don')) {
    notes.push(`Chính sách chính xác: CyberCoreTechShop miễn phí vận chuyển cho sản phẩm gắn nhãn **FreeShip** hoặc đơn hàng từ **${formatVnd(context.freeshipMinOrder)}**.`);
  }

  // Kiểm tra số tiền tổng đơn hàng nếu có tra cứu đơn
  for (const order of context.orders) {
    if (String(reply || '').toUpperCase().includes(order.orderCode)) {
      const exactTotal = formatVnd(order.finalAmount);
      const compactTotal = String(order.finalAmount);
      if (!String(reply || '').includes(exactTotal) && !String(reply || '').includes(compactTotal)) {
        notes.push(`Thông tin đơn **${order.orderCode}**: Trạng thái \`${order.orderStatus}\`, Thanh toán \`${order.paymentStatus}\`, Tổng thanh toán **${exactTotal}**.`);
      }
    }
  }

  if (notes.length === 0) {
    return { reply, isHoneypot: false };
  }

  return {
    reply: `${reply}\n\n${notes.join('\n')}`,
    isHoneypot: false,
  };
}

export function buildFallbackReply(userText, context) {
  const norm = normalizeVietnamese(userText);

  // 1. Tra cứu đơn hàng
  if (context.requestedOrderCodes.length > 0) {
    if (context.orders.length === 0) {
      return `Hiện chưa tìm thấy đơn hàng có mã \`${context.requestedOrderCodes.join(', ')}\` trong hệ thống CyberCoreTechShop. Bạn vui lòng kiểm tra lại mã đơn (ví dụ: \`CC-202601\`).`;
    }
    const orderSummaries = context.orders.map((o) => {
      const itemText = o.items.map((i) => `- ${i.productName} (${i.variantName}) x${i.quantity}`).join('\n');
      return [
        `Thông tin đơn hàng **${o.orderCode}**:`,
        `- Trạng thái đơn: \`${o.orderStatus}\``,
        `- Thanh toán: \`${o.paymentStatus}\` (${o.paymentMethod})`,
        `- Tổng thanh toán: **${formatVnd(o.finalAmount)}** (Tạm tính ${formatVnd(o.subtotal)}, giảm ${formatVnd(o.discountAmount)}, phí ship ${formatVnd(o.shippingFee)})`,
        itemText,
      ].join('\n');
    });
    return orderSummaries.join('\n\n');
  }

  // 2. Hỏi mã giảm giá / Freeship
  if (
    norm.includes('ma giam') ||
    norm.includes('voucher') ||
    norm.includes('khuyen mai') ||
    norm.includes('freeship') ||
    norm.includes('free ship') ||
    norm.includes('van chuyen')
  ) {
    const couponLines = context.coupons
      .map((c) => `- \`${c.code}\`: ${c.description}`)
      .join('\n');
    const freeshipSamples = context.products
      .filter((p) => p.isFreeship)
      .slice(0, 4)
      .map((p) => `**${p.name}** (${formatVnd(p.effectivePrice)})`)
      .join(', ');
    return [
      '**Ưu đãi & Chính sách vận chuyển CyberCoreTechShop:**',
      couponLines || '- Hiện chưa có mã giảm giá mới.',
      `- Miễn phí vận chuyển cho đơn từ **${formatVnd(context.freeshipMinOrder)}** hoặc sản phẩm gắn nhãn FreeShip (ví dụ: ${freeshipSamples}).`,
    ].join('\n');
  }

  // 3. Tìm kiếm sản phẩm theo từ khóa / tầm giá / nhóm
  const maxPrice = parseMaxPriceVnd(norm);
  let matched = context.products;

  if (maxPrice !== null) {
    matched = matched.filter((p) => p.effectivePrice <= maxPrice);
  }
  if (norm.includes('sale') || norm.includes('giam gia')) {
    matched = matched.filter((p) => p.salePrice !== null);
  } else if (norm.includes('ban chay')) {
    matched = matched.filter((p) => p.isBestseller);
  } else if (norm.includes('moi')) {
    matched = matched.filter((p) => p.isNew);
  }

  const suggested = selectSuggestedProducts(userText, '', matched);
  const displayList = (suggested.length > 0 ? suggested : matched.slice(0, 4)).slice(0, 4);

  if (displayList.length === 0) {
    return 'Hiện tại CyberCoreTechShop chưa có linh kiện khớp chính xác yêu cầu trên. Bạn có thể hỏi theo tên linh kiện (ví dụ: `Raspberry Pi 5`, `LCD 1602`, `FT232`, `CD4511`), tầm giá (`dưới 100k`), hoặc mã giảm giá / đơn hàng (`CC-202601`).';
  }

  const lines = displayList.map((p) => {
    const priceLabel = p.salePrice !== null
      ? `**${formatVnd(p.salePrice)}** (gốc ${formatVnd(p.price)})`
      : `**${formatVnd(p.price)}**`;
    return `- **${p.name}** (${p.categoryName}) — ${priceLabel} | Còn hàng: ${p.totalStock}${p.isFreeship ? ' | FreeShip' : ''}`;
  });

  return [
    'Mình đã tra cứu dữ liệu linh kiện hiện có tại **CyberCoreTechShop**:',
    ...lines,
    'Bạn cần kiểm tra thêm biến thể SKU hoặc tồn kho chi tiết của sản phẩm nào không?',
  ].join('\n');
}
