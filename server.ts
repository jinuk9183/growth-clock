import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  fetchGenRankEndpoint,
  getMergedGenRankPayload,
  getWeeklyRankShiftPayload,
  loadLocalSnapshot,
  normalizeLiveCategoriesPayload,
  sanitizeCategorySlug,
} from './server/genrankProxy.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function start() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Server-side health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Main combined GenRank API v2 payload (live if GENRANK_API_KEY valid, otherwise weekly snapshot)
  app.get('/api/snapshot', async (req, res) => {
    try {
      if (req.query.simulate === 'error' || req.query.state === 'error') {
        res.status(503).json({
          ok: false,
          error: 'GenRank.com API 응답이 지연되고 있습니다. 저장된 주간 스냅샷으로 전환할 수 있습니다.',
          code: 'UPSTREAM_UNAVAILABLE',
        });
        return;
      }

      if (req.query.state === 'slow') {
        await new Promise((resolve) => setTimeout(resolve, 4500));
      }

      const { snapshot, meta } = await getMergedGenRankPayload();
      if (req.query.state === 'empty') {
        const emptySnapshot = {
          ...snapshot,
          categories: Array.isArray(snapshot.categories)
            ? (snapshot.categories as Array<Record<string, unknown>>).map((c) => ({
                ...c,
                rankings: [],
              }))
            : [],
          liveRankings: {},
        };
        res.json({ ok: true, meta: { ...meta, liveRankingsCount: 0 }, data: emptySnapshot });
        return;
      }

      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
      res.json({
        ok: true,
        meta,
        data: snapshot,
      });
    } catch {
      res.status(500).json({
        ok: false,
        error: '스냅샷 데이터를 불러오지 못했습니다.',
        code: 'SNAPSHOT_READ_ERROR',
      });
    }
  });

  // Category discovery endpoint
  app.get('/api/categories', async (_req, res) => {
    const live = await fetchGenRankEndpoint('categories', { language: 'ko' });
    if (live.ok) {
      const mapped = normalizeLiveCategoriesPayload(live.data);
      res.json({ ok: true, source: 'live', data: mapped && mapped.length > 0 ? mapped : live.data });
      return;
    }
    const snapshot = loadLocalSnapshot() as { categories?: Array<Record<string, unknown>> };
    const categories = (snapshot.categories ?? []).map((c) => ({
      slug: c.slug,
      label: c.label,
      genrankUrl: c.genrankUrl,
      autoDiscovered: c.autoDiscovered,
      totalPrompts: c.totalPrompts,
    }));
    res.json({ ok: true, source: 'snapshot', fallbackReason: live.reason, data: categories });
  });

  // Per-category rankings, matrix, citations, history
  app.get('/api/rankings', async (req, res) => {
    const slug = sanitizeCategorySlug(req.query.category) ?? 'products-baby-strollers';
    const live = await fetchGenRankEndpoint(`categories/${slug}/rankings`, { language: 'ko' });
    if (live.ok) {
      res.json({ ok: true, source: 'live', category: slug, data: live.data });
      return;
    }
    const snapshot = loadLocalSnapshot() as {
      measurementWeek?: string;
      measuredAt?: string;
      engines?: string[];
      categories?: Array<{ slug: string }>;
    };
    const matched = (snapshot.categories ?? []).find((c) => c.slug === slug);
    if (!matched) {
      res.status(404).json({ ok: false, error: '해당 카테고리를 찾을 수 없습니다.' });
      return;
    }
    res.json({
      ok: true,
      source: 'snapshot',
      fallbackReason: live.reason,
      measurementWeek: snapshot.measurementWeek,
      measuredAt: snapshot.measuredAt,
      engines: snapshot.engines,
      data: matched,
    });
  });

  // Weekly rank shift endpoint (uses measurement-week cache first, computes delta vs previous week)
  app.get('/api/rank-shift', async (req, res) => {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category : 'products-baby-strollers';
      const data = await getWeeklyRankShiftPayload(category);
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
      res.json({ ok: true, data });
    } catch {
      res.status(500).json({ ok: false, error: '주간 순위 변동 데이터를 계산하지 못했습니다.' });
    }
  });

  // Serve raw public KDCA & product limits JSON
  app.get('/api/reference-data', (_req, res) => {
    try {
      const kdca = JSON.parse(
        fs.readFileSync(path.resolve(process.cwd(), 'data', 'kdca-growth-2017.json'), 'utf-8')
      );
      const limits = JSON.parse(
        fs.readFileSync(path.resolve(process.cwd(), 'data', 'product-limits.json'), 'utf-8')
      );
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.json({ ok: true, kdca, limits });
    } catch {
      res.status(500).json({ ok: false, error: '기준 데이터를 불러오지 못했습니다.' });
    }
  });

  // Unknown API route returns JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, error: 'Not Found' });
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { extensions: ['html'] }));
    app.use((req, res) => {
      // Support SSG prerendered nested paths (/c/:slug, /item/:slug)
      const safePath = path.normalize(req.path).replace(/^(\.\.(\/|\\|$))+/, '');
      const candidate = path.resolve(distDir, safePath.replace(/^\/+/, ''), 'index.html');
      if (candidate.startsWith(distDir + path.sep) && fs.existsSync(candidate)) {
        res.sendFile(candidate);
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
