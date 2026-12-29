// 역할: Vercel 서버리스용 주간 순위 변동 diff API 엔드포인트 (/api/rank-shift)
import type { IncomingMessage, ServerResponse } from 'http';
import { getWeeklyRankShiftPayload } from '../server/genrankProxy.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/api/rank-shift', 'http://localhost');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  try {
    const category = url.searchParams.get('category');
    const data = await getWeeklyRankShiftPayload(category);
    res.statusCode = 200;
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    res.end(JSON.stringify({ ok: true, data }));
  } catch {
    res.statusCode = 500;
    res.end(
      JSON.stringify({
        ok: false,
        error: '주간 순위 변동 데이터를 계산하지 못했습니다.',
      })
    );
  }
}
