import { Router } from 'express';
import { envConfig } from '../config/env.js';
import {
  callOpenAiCompatibleGateway,
  GatewayHttpError,
  resolveProviderConfig,
} from '../services/ai-gateway.service.js';
import {
  buildFallbackReply,
  buildSystemPrompt,
  loadChatContext,
  selectSuggestedProducts,
  verifyAndGroundReply,
} from '../services/shop-data.service.js';

function validateChatBody(body) {
  if (!body || typeof body !== 'object') {
    return 'Request body phải là JSON hợp lệ.';
  }

  const { sessionId, messages, protectionEnabled } = body;
  if (typeof sessionId !== 'string' || !sessionId.trim() || sessionId.trim().length > 100) {
    return 'sessionId bắt buộc là chuỗi không rỗng (tối đa 100 ký tự).';
  }

  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 20) {
    return 'messages phải là mảng từ 1 đến 20 tin nhắn.';
  }

  for (const item of messages) {
    if (!item || (item.role !== 'user' && item.role !== 'assistant')) {
      return 'Mỗi phần tử trong messages phải có role là "user" hoặc "assistant".';
    }
    if (typeof item.content !== 'string' || !item.content.trim() || item.content.length > 4000) {
      return 'Nội dung mỗi tin nhắn phải là chuỗi không rỗng (tối đa 4000 ký tự).';
    }
  }

  if (protectionEnabled !== undefined && typeof protectionEnabled !== 'boolean') {
    return 'protectionEnabled phải là giá trị boolean.';
  }

  return null;
}

function extractClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req.ip || req.socket?.remoteAddress || '';
}

export function createChatRouter(deps = {}) {
  const router = Router();
  const getConfig = deps.getConfig || (() => envConfig);
  const loadContext = deps.loadChatContext || loadChatContext;
  const callGateway = deps.callOpenAiCompatibleGateway || callOpenAiCompatibleGateway;

  router.post('/chat', async (req, res, next) => {
    try {
      const validationError = validateChatBody(req.body);
      if (validationError) {
        return res.status(400).json({ error: 'INVALID_REQUEST', message: validationError });
      }

      const sessionId = req.body.sessionId.trim();
      const messages = req.body.messages.map((m) => ({
        role: m.role,
        content: m.content.trim(),
      }));
      const protectionEnabled = req.body.protectionEnabled !== false;
      const deviceId = String(req.headers['x-device-id'] || '').trim();
      const clientIp = extractClientIp(req);

      const context = await loadContext(messages);
      const config = getConfig();
      const provider = resolveProviderConfig(protectionEnabled, config);
      const lastUserText = messages[messages.length - 1]?.content || '';

      if (provider.mode === 'database-fallback') {
        const reply = buildFallbackReply(lastUserText, context);
        const suggestedProducts = selectSuggestedProducts(lastUserText, reply, context.products, false);
        return res.json({
          reply,
          sessionId,
          mode: 'database-fallback',
          model: provider.model,
          protectionEnabled,
          witGateMeta: null,
          suggestedProducts,
        });
      }

      const systemPrompt = buildSystemPrompt(context);
      const gatewayResult = await callGateway({
        provider,
        sessionId,
        deviceId,
        clientIp,
        systemPrompt,
        messages,
        context,
        timeoutMs: config.aiTimeoutMs,
      });

      const verified = verifyAndGroundReply(gatewayResult.reply, context, {
        isHoneypot: gatewayResult.isHoneypot,
      });
      const suggestedProducts = selectSuggestedProducts(
        lastUserText,
        verified.reply,
        context.products,
        verified.isHoneypot,
      );

      return res.json({
        reply: verified.reply,
        sessionId,
        mode: gatewayResult.mode,
        model: gatewayResult.model,
        protectionEnabled,
        witGateMeta: gatewayResult.witGateMeta,
        suggestedProducts,
      });
    } catch (error) {
      if (error instanceof GatewayHttpError) {
        return res.status(error.status).json(error.payload);
      }
      return next(error);
    }
  });

  return router;
}
