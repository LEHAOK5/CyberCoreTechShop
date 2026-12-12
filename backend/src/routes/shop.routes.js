import { Router } from 'express';
import { envConfig } from '../config/env.js';
import { getDbPool } from '../db/pool.js';
import { resolveProviderConfig } from '../services/ai-gateway.service.js';
import { getCachedCatalog } from '../services/shop-data.service.js';

function normalizeSearch(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function createShopRouter(deps = {}) {
  const router = Router();
  const getConfig = deps.getConfig || (() => envConfig);

  router.get('/health', async (_req, res) => {
    const config = getConfig();
    const provider = resolveProviderConfig(true, config);
    try {
      const pool = getDbPool();
      await pool.query('SELECT 1');
      return res.json({
        ok: true,
        database: 'connected',
        activeMode: provider.mode,
        aiModel: config.aiModel,
        witGateConfigured: Boolean(config.mirageBaseUrl && config.mirageApiKey),
        geminiConfigured: Boolean(config.directAiBaseUrl && config.directAiApiKey),
      });
    } catch (error) {
      return res.status(503).json({
        ok: false,
        database: 'disconnected',
        activeMode: provider.mode,
        message: String(error?.message || 'Database check failed'),
      });
    }
  });

  router.get('/categories', async (_req, res, next) => {
    try {
      const catalog = await getCachedCatalog();
      res.json({ categories: catalog.categories });
    } catch (error) {
      next(error);
    }
  });

  router.get('/products', async (req, res, next) => {
    try {
      const catalog = await getCachedCatalog();
      const q = normalizeSearch(req.query.q || '');
      const category = String(req.query.category || '').trim().toLowerCase();
      const brand = normalizeSearch(req.query.brand || '');
      const section = String(req.query.section || '').trim().toLowerCase();
      const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;

      let items = catalog.products;

      if (category) {
        items = items.filter((p) => p.categorySlug === category);
      }
      if (brand) {
        items = items.filter((p) => normalizeSearch(p.brand).includes(brand));
      }
      if (section === 'sale') {
        items = items.filter((p) => p.salePrice !== null && !p.isFreeship);
      } else if (section === 'freeship') {
        items = items.filter((p) => p.isFreeship);
      } else if (section === 'new') {
        items = items.filter((p) => p.isNew);
      } else if (section === 'bestseller') {
        items = items.filter((p) => p.isBestseller);
      }
      if (maxPrice !== null && Number.isFinite(maxPrice)) {
        items = items.filter((p) => p.effectivePrice <= maxPrice);
      }
      if (q) {
        items = items.filter((p) => {
          const hay = normalizeSearch(`${p.name} ${p.brand} ${p.categoryName} ${p.description} ${JSON.stringify(p.specs)}`);
          return hay.includes(q);
        });
      }

      res.json({
        total: items.length,
        products: items,
        coupons: catalog.coupons,
        freeshipMinOrder: catalog.freeshipMinOrder,
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
