import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { envConfig } from './config/env.js';
import { createChatRouter } from './routes/chat.routes.js';
import { createShopRouter } from './routes/shop.routes.js';

function isOriginAllowed(origin, allowedOrigins) {
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  try {
    const parsed = new URL(origin);
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      return true;
    }
    if (parsed.hostname.endsWith('.vercel.app')) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function createApp(deps = {}) {
  const app = express();
  app.set('trust proxy', true);

  app.use(
    cors({
      origin(origin, callback) {
        if (isOriginAllowed(origin, envConfig.corsOrigins)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin not allowed by CORS: ${origin}`));
      },
      methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-Device-Id', 'X-Session-Id'],
      credentials: false,
    }),
  );

  app.use(express.json({ limit: '1mb' }));

  app.use('/api', createShopRouter(deps));
  app.use('/api', createChatRouter(deps));

  // Chặn truy cập trực tiếp vào backend/, .git/, .env* qua static serving
  app.use((req, res, next) => {
    const reqPath = req.path.toLowerCase();
    if (
      reqPath.startsWith('/backend') ||
      reqPath.startsWith('/.git') ||
      reqPath.includes('/.env') ||
      reqPath.startsWith('/.env')
    ) {
      return res.status(404).json({ error: 'NOT_FOUND' });
    }
    return next();
  });

  app.use(express.static(envConfig.projectRoot));

  app.get('/', (_req, res) => {
    res.sendFile(path.join(envConfig.projectRoot, 'index.html'));
  });

  app.use((err, _req, res, _next) => {
    console.error('[CyberCore Backend Error]', err);
    res.status(err?.status || 500).json({
      error: 'INTERNAL_SERVER_ERROR',
      message: err?.message || 'Đã xảy ra lỗi xử lý trên máy chủ.',
    });
  });

  return app;
}
