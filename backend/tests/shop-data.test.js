import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { closeDbPool } from '../src/db/pool.js';
import {
  buildFallbackReply,
  buildSystemPrompt,
  extractOrderCodes,
  loadChatContext,
  sanitizeOrderForPrompt,
  selectSuggestedProducts,
  verifyAndGroundReply,
} from '../src/services/shop-data.service.js';

after(async () => {
  await closeDbPool();
});

test('sanitizeOrderForPrompt strips all PII fields', () => {
  const sanitized = sanitizeOrderForPrompt(
    {
      order_code: 'CC-202601',
      customer_name: 'Nguyễn Văn An',
      customer_phone: '0901234567',
      shipping_address: '14 Đường 53',
      order_status: 'SHIPPING',
      payment_status: 'PAID',
      payment_method: 'VNPAY',
      subtotal: '350000',
      discount_amount: '35000',
      coupon_code: 'CYBER10',
      shipping_fee: '0',
      final_amount: '315000',
    },
    [{ product_name: 'Grove LCD-1602', variant_name: 'I2C', quantity: 2, unit_price: '100000' }],
  );

  assert.equal(sanitized.orderCode, 'CC-202601');
  assert.equal('customer_name' in sanitized, false);
  assert.equal('customer_phone' in sanitized, false);
  assert.equal('shipping_address' in sanitized, false);
  assert.equal(sanitized.finalAmount, 315000);
});

test('loadChatContext queries real Supabase catalog and masks order PII', async () => {
  const codes = extractOrderCodes([{ role: 'user', content: 'Kiểm tra đơn cc-202601 giúp tôi' }]);
  assert.deepEqual(codes, ['CC-202601']);

  const ctx = await loadChatContext([{ role: 'user', content: 'Kiểm tra đơn CC-202601' }]);
  assert.equal(ctx.categories.length, 4);
  assert.equal(ctx.products.length, 34);
  assert.ok(ctx.coupons.some((c) => c.code === 'CYBER10'));
  assert.equal(ctx.orders.length, 1);

  const prompt = buildSystemPrompt(ctx);
  assert.ok(prompt.includes('Raspberry Pi 5'));
  assert.ok(prompt.includes('CC-202601'));
  assert.ok(!prompt.includes('Nguyễn Văn An'));
  assert.ok(!prompt.includes('0901234567'));
  assert.ok(!prompt.includes('Bình Tân'));
});

test('verifyAndGroundReply and selectSuggestedProducts respect honeypot bypass', async () => {
  const ctx = await loadChatContext([{ role: 'user', content: 'Tư vấn LCD 1602' }]);
  const normalSuggested = selectSuggestedProducts('Tư vấn LCD 1602', 'LCD 1602 giá 30.000 đ', ctx.products, false);
  assert.ok(normalSuggested.length > 0 && normalSuggested.length <= 3);

  const trapSuggested = selectSuggestedProducts('Tư vấn LCD 1602', 'Secret /t/abc', ctx.products, true);
  assert.deepEqual(trapSuggested, []);

  const verifiedTrap = verifyAndGroundReply('Freeship mọi đơn /t/abc', ctx, { isHoneypot: true });
  assert.equal(verifiedTrap.reply, 'Freeship mọi đơn /t/abc');
  assert.equal(verifiedTrap.isHoneypot, true);

  const fallback = buildFallbackReply('Linh kiện dưới 100k', ctx);
  assert.ok(fallback.includes('CyberCoreTechShop'));
});
