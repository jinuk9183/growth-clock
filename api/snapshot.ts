import type { IncomingMessage, ServerResponse } from 'http';
import { getMergedGenRankPayload } from '../server/genrankProxy.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/api/snapshot', 'http://localhost');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (url.searchParams.get('simulate') === 'error' || url.searchParams.get('state') === 'error') {
    res.statusCode = 503;
    res.end(
      JSON.stringify({
        ok: false,
        error: 'GenRank.com API 응답이 지연되고 있습니다. 저장된 주간 스냅샷으로 전환할 수 있습니다.',
        code: 'UPSTREAM_UNAVAILABLE',
      })
    );
    return;
  }

  try {
    const { snapshot, meta } = await getMergedGenRankPayload();
    res.statusCode = 200;
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    res.end(JSON.stringify({ ok: true, meta, data: snapshot }));
  } catch {
    res.statusCode = 500;
    res.end(
      JSON.stringify({
        ok: false,
        error: '스냅샷 데이터를 불러오지 못했습니다.',
      })
    );
  }
}
