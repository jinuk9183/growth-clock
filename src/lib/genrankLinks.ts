export const USE_MOMENT_COPY =
  '내일 유모차·카시트·아기띠를 결제하거나 당근에서 중고로 사기 전날 밤, 우리 아이 키·몸무게로 몇 달 더 쓸 수 있는지와 하루당 실제 비용을 10초 만에 견주는 부모를 위해 만들었습니다.';

export const GENRANK_CATEGORY_URLS: Record<string, string> = {
  'products-baby-strollers': 'https://www.genrank.com/ko-kr/c/products-baby-strollers',
  'products-baby': 'https://www.genrank.com/ko-kr/c/products-baby',
  'products-baby-clothing': 'https://www.genrank.com/ko-kr/c/products-baby-clothing',
};

export const GENRANK_CATEGORY_LABELS: Record<string, string> = {
  'products-baby-strollers': '유모차·카시트',
  'products-baby': '유아용품(아기띠)',
  'products-baby-clothing': '유아동 의류',
};

/**
 * Resolves a verified GenRank.com category/entity URL.
 * Rejects bare homepage URLs and never fabricates unknown brand/question paths.
 */
export function resolveGenRankUrl(categorySlug?: string | null, candidateUrl?: string | null): string {
  const fallback =
    (categorySlug && GENRANK_CATEGORY_URLS[categorySlug]) ||
    GENRANK_CATEGORY_URLS['products-baby-strollers'];

  if (!candidateUrl || typeof candidateUrl !== 'string') return fallback;
  try {
    const parsed = new URL(candidateUrl);
    const host = parsed.hostname.toLowerCase();
    if (host !== 'www.genrank.com' && host !== 'genrank.com') return fallback;
    const p = parsed.pathname.replace(/\/+$/, '');
    if (!p || p === '/ko-kr' || p === '/en') return fallback;
    return parsed.toString();
  } catch {
    return fallback;
  }
}

export function formatMeasurementWeekLabel(
  week?: string | null,
  measuredAt?: string | null
): string {
  const w = (week ?? '').trim();
  const datePart =
    typeof measuredAt === 'string' && measuredAt.length >= 10 ? measuredAt.slice(0, 10) : '';

  if (w && datePart && !w.includes(datePart)) {
    return `${w} · ${datePart}`;
  }
  return w || datePart || '2026-W52 · 2026-12-20';
}
