import { useMemo } from 'react';
import { formatKrw } from '../lib/growth';
import type { ChildProfile, KdcaGrowthDataset, ProductGraduationResult } from '../types';

interface LifespanTimelineChartProps {
  mode: 'clothing' | 'gear';
  results: ProductGraduationResult[];
  child: ChildProfile;
  kdca: KdcaGrowthDataset;
  selectedSlug: string | null;
  recommendedSlug?: string | null;
  onSelect: (slug: string) => void;
  embedded?: boolean;
}

interface BarItem {
  slug: string;
  label: string;
  rankTag: string | null;
  isRecommended: boolean;
  isSelected: boolean;
  remainingMonths: number | null;
  graduationDate: Date | null;
  isExpired: boolean;
  dailyCostText: string | null;
  seasonBadge: { text: string; tone: 'ok' | 'warn' | 'expired' } | null;
}

function extractSizeNumber(slug: string): number {
  const m = slug.match(/kids-size-(\d+)/);
  return m ? Number(m[1]) : 999;
}

function formatYearMonthDot(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}.${m}`;
}

function getBarColorMeta(remainingMonths: number | null, isExpired: boolean) {
  if (isExpired || remainingMonths === null || remainingMonths <= 0) {
    return { bar: '#9B2C2C', text: 'text-[#9B2C2C]', label: '졸업 완료' };
  }
  if (remainingMonths <= 6) {
    return { bar: '#D94E3B', text: 'text-[#C83E2B]', label: '곧 졸업' };
  }
  if (remainingMonths <= 18) {
    return { bar: '#D97706', text: 'text-[#B45309]', label: '주의' };
  }
  return { bar: '#1B4332', text: 'text-[#1B4332]', label: '오래 씀' };
}

function getClothingSeasonBadge(
  graduationDate: Date | null,
  remainingMonths: number | null,
  isExpired: boolean,
  now: Date
): { text: string; tone: 'ok' | 'warn' | 'expired' } {
  if (isExpired || !graduationDate || remainingMonths === null || remainingMonths <= 0) {
    return { text: '이미 졸업', tone: 'expired' };
  }

  const year = now.getFullYear();
  const month = now.getMonth() + 1; // 1..12

  // Upcoming seasonal checkpoints from today
  const nextSummerStart =
    month < 6 ? new Date(year, 5, 1) : new Date(year + 1, 5, 1);
  const nextFallStart =
    month < 9 ? new Date(year, 8, 1) : new Date(year + 1, 8, 1);
  const nextWinterYear = month === 12 ? year + 1 : year;
  const nextWinterStart = new Date(nextWinterYear, 11, 1);
  const nextWinterEnd = new Date(nextWinterYear + 1, 1, 28);

  if (graduationDate < nextSummerStart && remainingMonths < 6) {
    return { text: '올여름 전 졸업', tone: 'warn' };
  }
  if (graduationDate < nextFallStart && remainingMonths < 9) {
    return { text: '올가을 전 졸업', tone: 'warn' };
  }
  if (graduationDate < nextWinterStart) {
    return { text: '다음 겨울 전 졸업', tone: 'warn' };
  }
  if (graduationDate >= nextWinterEnd) {
    return { text: '다음 겨울까지 OK', tone: 'ok' };
  }
  return { text: '올겨울 착용 가능', tone: 'ok' };
}

export function LifespanTimelineChart({
  mode,
  results,
  selectedSlug,
  recommendedSlug = null,
  onSelect,
  embedded = false,
}: LifespanTimelineChartProps) {
  const { items, maxMonths } = useMemo(() => {
    const now = new Date();
    let list: BarItem[] = [];

    if (mode === 'clothing') {
      const sorted = [...results].sort(
        (a, b) => extractSizeNumber(a.item.slug) - extractSizeNumber(b.item.slug)
      );
      list = sorted.map((res) => {
        const sizeNum = extractSizeNumber(res.item.slug);
        const isExpired = res.status === 'expired' || (res.remainingMonths !== null && res.remainingMonths <= 0);
        return {
          slug: res.item.slug,
          label: `${sizeNum}호`,
          rankTag: res.item.slug === recommendedSlug ? '추천' : null,
          isRecommended: res.item.slug === recommendedSlug,
          isSelected: res.item.slug === selectedSlug,
          remainingMonths: res.remainingMonths,
          graduationDate: res.graduationDate,
          isExpired,
          dailyCostText: null,
          seasonBadge: getClothingSeasonBadge(res.graduationDate, res.remainingMonths, isExpired, now),
        };
      });
    } else {
      const registered = results.filter(
        (r) =>
          r.spec.specStatus === 'registered' &&
          r.remainingMonths !== null &&
          r.graduationDate !== null
      );

      // Combine AI top 3 + Best value top 3 (max 6)
      const aiTop = [...registered]
        .filter((r) => r.item.rank !== null)
        .sort((a, b) => (a.item.rank ?? 999) - (b.item.rank ?? 999))
        .slice(0, 3);

      const valueTop = [...registered]
        .filter((r) => r.dailyCostKrw !== null)
        .sort((a, b) => (a.dailyCostKrw ?? Infinity) - (b.dailyCostKrw ?? Infinity))
        .slice(0, 3);

      const pickedMap = new Map<string, ProductGraduationResult>();
      for (const r of aiTop) pickedMap.set(r.item.slug, r);
      for (const r of valueTop) pickedMap.set(r.item.slug, r);
      if (pickedMap.size < 6) {
        for (const r of registered) {
          if (pickedMap.size >= 6) break;
          pickedMap.set(r.item.slug, r);
        }
      }

      const picked = [...pickedMap.values()]
        .slice(0, 6)
        .sort((a, b) => (b.remainingMonths ?? -999) - (a.remainingMonths ?? -999));

      list = picked.map((res) => {
        const isExpired = res.status === 'expired' || (res.remainingMonths !== null && res.remainingMonths <= 0);
        return {
          slug: res.item.slug,
          label: res.spec.name,
          rankTag:
            res.item.rank !== null
              ? res.item.aiScore > 0
                ? `AI #${res.item.rank} · ${res.item.aiScore.toFixed(1)}점`
                : `AI #${res.item.rank}`
              : '공식 스펙',
          isRecommended: false,
          isSelected: res.item.slug === selectedSlug,
          remainingMonths: res.remainingMonths,
          graduationDate: res.graduationDate,
          isExpired,
          dailyCostText:
            res.dailyCostKrw !== null ? `하루 ${formatKrw(res.dailyCostKrw)}` : null,
          seasonBadge: null,
        };
      });
    }

    const peak = Math.max(
      12,
      ...list.map((it) => (!it.isExpired && it.remainingMonths !== null && it.remainingMonths > 0 ? it.remainingMonths : 0))
    );

    return { items: list, maxMonths: peak };
  }, [mode, results, selectedSlug, recommendedSlug]);

  if (items.length === 0) return null;

  const Wrapper = embedded ? 'div' : 'section';
  const wrapperClass = embedded
    ? 'space-y-3'
    : 'bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl p-4 sm:p-5 space-y-3';

  return (
    <Wrapper
      aria-label="제품별 남은 사용 기간 수명 막대 비교"
      className={wrapperClass}
    >
      {/* Header + crisp color legend */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between pb-2.5 border-b border-[#E5DFD3]">
        <div>
          <p className="text-[11px] sm:text-xs text-[#545B56] mb-0.5">
            막대를 누르면 위 졸업 결론과 선택 제품이 즉시 바뀝니다
          </p>
          <h2 className="text-base sm:text-lg font-semibold text-[#1F2421] tracking-tight">
            {mode === 'clothing'
              ? '표준 호수별 수명 막대 비교 (80~140호)'
              : 'AI 상위 · 가성비 상위 수명 막대 비교'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#545B56] shrink-0">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#D94E3B]" aria-hidden="true" />
            <span>곧 졸업 (6개월 이하)</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#D97706]" aria-hidden="true" />
            <span>주의 (6~18개월)</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#1B4332]" aria-hidden="true" />
            <span>오래 씀 (18개월+)</span>
          </span>
        </div>
      </div>

      {/* Stacked full-width bar rows (guaranteed visible on mobile and desktop) */}
      <div className="space-y-2.5">
        {items.map((item) => {
          const colorMeta = getBarColorMeta(item.remainingMonths, item.isExpired);
          const rawPct =
            !item.isExpired && item.remainingMonths !== null && item.remainingMonths > 0
              ? (item.remainingMonths / maxMonths) * 100
              : 0;
          const widthPct = item.isExpired ? 0 : Math.max(6, Math.min(100, rawPct));

          const valueText =
            item.isExpired || item.remainingMonths === null || item.remainingMonths <= 0
              ? '이미 졸업'
              : item.graduationDate
                ? `${item.remainingMonths.toFixed(1)}개월 (${formatYearMonthDot(item.graduationDate)})`
                : `${item.remainingMonths.toFixed(1)}개월`;

          return (
            <button
              key={item.slug}
              type="button"
              onClick={() => onSelect(item.slug)}
              className={`block w-full text-left rounded-lg p-2.5 sm:px-3.5 sm:py-3 border transition-colors cursor-pointer ${
                item.isSelected
                  ? 'bg-[#F4EFE6] border-[#1B4332]/40'
                  : 'bg-[#FBF8F3]/60 border-[#ECE7DC] hover:bg-[#F4EFE6]/70'
              }`}
            >
              {/* Top line: name + AI badge + seasonal badge (clothing) / daily cost (gear) */}
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mb-2">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="text-sm font-bold text-[#1F2421] leading-snug break-keep">
                    {item.label}
                  </span>
                  {item.rankTag && (
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded whitespace-nowrap shrink-0 ${
                        item.isRecommended
                          ? 'bg-[#1B4332] text-[#FFFFFF]'
                          : 'bg-[#EBF3EE] text-[#1B4332]'
                      }`}
                    >
                      {item.rankTag}
                    </span>
                  )}
                  {item.seasonBadge && (
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded whitespace-nowrap shrink-0 ${
                        item.seasonBadge.tone === 'ok'
                          ? 'bg-[#EBF3EE] text-[#1B4332]'
                          : item.seasonBadge.tone === 'expired'
                            ? 'bg-[#F8ECEC] text-[#9B2C2C]'
                            : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      {item.seasonBadge.text}
                    </span>
                  )}
                </div>

                {item.dailyCostText && (
                  <span className="text-[11px] font-medium text-[#545B56] tabular-nums shrink-0">
                    {item.dailyCostText}
                  </span>
                )}
              </div>

              {/* Bottom line: thick horizontal bar (16px) + bold right-aligned months (YYYY.MM) */}
              <div className="flex items-center gap-2.5 sm:gap-3 w-full">
                <div
                  className="h-4 flex-1 min-w-0 rounded-full bg-[#E8E2D6] overflow-hidden"
                  aria-hidden="true"
                >
                  {widthPct > 0 && (
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: colorMeta.bar,
                      }}
                    />
                  )}
                </div>

                <span
                  className={`text-xs sm:text-sm font-bold tabular-nums whitespace-nowrap shrink-0 ${colorMeta.text}`}
                >
                  {valueText}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-[#6E746F] tabular-nums">
        {mode === 'clothing'
          ? '가장 오래 입히는 호수를 100% 기준으로 표시하며, 배지는 다가오는 계절 기준 예상 착용 여부입니다.'
          : '가장 오래 쓰는 모델을 100% 기준으로 표시하며, 신장·체중·권장 월령 중 가장 먼저 도달하는 시점을 기준으로 계산합니다.'}
      </p>
    </Wrapper>
  );
}
