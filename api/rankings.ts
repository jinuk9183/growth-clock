import type { IncomingMessage, ServerResponse } from 'http';
import {
  fetchGenRankEndpoint,
  loadLocalSnapshot,
  sanitizeCategorySlug,
} from '../server/genrankProxy.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const url = new URL(req.url ?? '/api/rankings', 'http://localhost');
  const slug = sanitizeCategorySlug(url.searchParams.get('category')) ?? 'products-baby-strollers';

  const live = await fetchGenRankEndpoint(`categories/${slug}/rankings`, { language: 'ko' });
  if (live.ok) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, source: 'live', category: slug, data: live.data }));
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
    res.statusCode = 404;
    res.end(JSON.stringify({ ok: false, error: '해당 카테고리를 찾을 수 없습니다.' }));
    return;
  }

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      ok: true,
      source: 'snapshot',
      fallbackReason: live.reason,
      measurementWeek: snapshot.measurementWeek,
      measuredAt: snapshot.measuredAt,
      engines: snapshot.engines,
      data: matched,
    })
  );
}
