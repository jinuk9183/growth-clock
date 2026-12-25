import type { IncomingMessage, ServerResponse } from 'http';
import { fetchGenRankEndpoint, loadLocalSnapshot } from '../server/genrankProxy.ts';

export default async function handler(_req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const live = await fetchGenRankEndpoint('categories', { locale: 'ko-kr' });
  if (live.ok) {
    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, source: 'live', data: live.data }));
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
  res.statusCode = 200;
  res.end(JSON.stringify({ ok: true, source: 'snapshot', fallbackReason: live.reason, data: categories }));
}
