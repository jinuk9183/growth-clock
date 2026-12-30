// 역할: GenRank previous_rank 및 /api/rank-shift 응답으로 이번 주 순위 변동과 우리 아이 졸업 연월 변화를 보여 주는 카드 컴포넌트
import { ArrowDown, ArrowUp, ArrowUpRight } from 'lucide-react';
import { formatKrw, formatShortDate } from '../lib/growth';
import { resolveGenRankUrl } from '../lib/genrankLinks';
import type { ProductGraduationResult, RankShiftCategoryPayload } from '../types';

interface WeeklyRankShiftCardProps {
  shift: RankShiftCategoryPayload | null;
  categoryLabel: string;
  categorySlug: string;
  categoryGenrankUrl: string;
  measurementWeekLabel: string;
  allCategoryProducts: ProductGraduationResult[];
  onSelectProduct: (slug: string) => void;
}

export function WeeklyRankShiftCard({
  shift,
  categoryLabel,
  categorySlug,
  categoryGenrankUrl,
  measurementWeekLabel,
  allCategoryProducts,
  onSelectProduct,
}: WeeklyRankShiftCardProps) {
  const bySlug = new Map(allCategoryProducts.map((r) => [r.item.slug, r]));
  const risers = shift?.topRisers ?? [];
  const fallers = shift?.topFallers ?? [];
  const hasPreviousData = shift?.hasPreviousData ?? false;
  const weekTag = shift?.weekKey ?? measurementWeekLabel;
  const measuredDate = shift?.measuredAt ?? '';
  const sourceUrl = resolveGenRankUrl(categorySlug, shift?.genrankUrl || categoryGenrankUrl);

  // Pick the single biggest mover across risers and fallers (strictly real previous_rank diff)
  const allMovers = [...risers, ...fallers].filter((m) => m.delta !== null && m.delta !== 0);
  const leadMover =
    allMovers.length > 0
      ? [...allMovers].sort((a, b) => Math.abs(b.delta ?? 0) - Math.abs(a.delta ?? 0))[0]
      : null;

  const leadMoverEval = leadMover ? bySlug.get(leadMover.slug) : undefined;
  const leadShortName = leadMover ? leadMover.name.split(' (')[0] : '';

  const headlineText = !hasPreviousData
    ? `${weekTag} ${categoryLabel} 순위 · 비교할 이전 주 없음`
    : leadMover && leadMover.delta !== null
      ? leadMover.delta > 0
        ? `${leadShortName} ${leadMover.prevRank ?? ''}→${leadMover.rank}위 (${leadMover.delta}계단 상승)`
        : `${leadShortName} ${leadMover.prevRank ?? ''}→${leadMover.rank}위 (${Math.abs(leadMover.delta)}계단 하락)`
      : `${weekTag} ${categoryLabel} 순위 · 지난주 대비 변동 없음`;

  // Concrete real-world meaning of the biggest weekly move (computed dynamically)
  let moverMeaningLine: string | null = null;
  if (hasPreviousData && leadMover && leadMoverEval) {
    if (leadMoverEval.spec.specStatus === 'registered' && leadMoverEval.remainingMonths !== null) {
      const remStr =
        leadMoverEval.remainingMonths > 0
          ? `${leadMoverEval.remainingMonths.toFixed(1)}개월 남음`
          : '이미 한도 도달';
      const costStr =
        leadMoverEval.dailyCostKrw !== null ? ` · 하루 ${formatKrw(leadMoverEval.dailyCostKrw)}` : '';
      moverMeaningLine = `우리 아이 기준: ${leadShortName} ${remStr}${costStr}`;
    } else {
      moverMeaningLine = `${leadShortName} · 공식 사용 한도 미등록`;
    }
  }

  // Compare graduation month between last week's #1 and this week's #1 (strictly real KDCA evals)
  const prevTopRes = shift?.prevTopSlug ? bySlug.get(shift.prevTopSlug) : undefined;
  const currTopRes = shift?.currentTopSlug ? bySlug.get(shift.currentTopSlug) : undefined;

  let graduationDeltaLine = '비교할 이전 주 없음';
  if (hasPreviousData) {
    if (!shift?.prevTopSlug || !shift?.currentTopSlug) {
      graduationDeltaLine = '지난주 대비 변동 없음';
    } else if (shift.prevTopSlug === shift.currentTopSlug) {
      graduationDeltaLine = '1위 제품 변동 없음 · 지난주 대비 동일';
    } else if (
      prevTopRes?.remainingMonths !== null &&
      prevTopRes?.remainingMonths !== undefined &&
      currTopRes?.remainingMonths !== null &&
      currTopRes?.remainingMonths !== undefined
    ) {
      const diff = Math.round((currTopRes.remainingMonths - prevTopRes.remainingMonths) * 10) / 10;
      const dateStr = currTopRes.graduationDate ? formatShortDate(currTopRes.graduationDate) : '';
      if (diff === 0) {
        graduationDeltaLine = '1위 교체됐으나 졸업 연월은 동일';
      } else if (diff > 0) {
        graduationDeltaLine = `1위 교체로 졸업이 ${diff.toFixed(1)}개월 밀림${dateStr ? ` (${dateStr})` : ''}`;
      } else {
        graduationDeltaLine = `1위 교체로 졸업이 ${Math.abs(diff).toFixed(1)}개월 당겨짐${dateStr ? ` (${dateStr})` : ''}`;
      }
    } else {
      graduationDeltaLine = '1위 제품 한도 미등록으로 졸업 연월 비교 불가';
    }
  }

  return (
    <section
      aria-label="주간 순위 변동 시계"
      className="paper-card p-4 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#545B56] tabular-nums">
        <span className="font-semibold text-[#1B4332]">주간 순위 변동 시계</span>
        <a
          href={sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 text-[#1B4332] hover:underline whitespace-nowrap"
        >
          <span>
            {weekTag}
            {measuredDate && !weekTag.includes(measuredDate) ? ` · ${measuredDate}` : ''} · GenRank
          </span>
          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.7} />
        </a>
      </div>

      <div className="space-y-1">
        <h2 className="text-sm sm:text-[15px] font-bold text-[#1F2421] leading-[1.45] break-keep tabular-nums">
          {headlineText}
        </h2>
        <p className="text-xs sm:text-sm text-[#545B56] leading-[1.55] break-keep tabular-nums">
          {moverMeaningLine ?? graduationDeltaLine}
        </p>
        {moverMeaningLine && (
          <p className="text-xs text-[#6E746F] leading-[1.5] break-keep tabular-nums">
            {graduationDeltaLine}
          </p>
        )}
      </div>

      {(risers.length > 0 || fallers.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#EFEAE0]">
          {/* Risers top 3 */}
          {risers.length > 0 && (
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-semibold text-[#1B4332]">상승</p>
              <ul className="space-y-1">
                {risers.slice(0, 3).map((item) => {
                  const canJump = bySlug.has(item.slug);
                  return (
                    <li key={item.slug}>
                      <button
                        type="button"
                        disabled={!canJump}
                        onClick={() => canJump && onSelectProduct(item.slug)}
                        className="w-full flex items-center justify-between gap-2 text-left text-xs min-h-[44px] px-2.5 rounded-lg bg-[#EBF3EE]/70 hover:bg-[#EBF3EE] disabled:opacity-80 disabled:cursor-default cursor-pointer"
                      >
                        <span className="text-[#1F2421] font-medium truncate">
                          <span className="tabular-nums whitespace-nowrap">#{item.rank}</span>{' '}
                          {item.name.split(' (')[0]}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[#1B4332] font-bold tabular-nums whitespace-nowrap shrink-0">
                          <ArrowUp className="w-3.5 h-3.5" strokeWidth={2.2} />
                          <span>{item.delta}계단</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Fallers top 3 */}
          {fallers.length > 0 && (
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs font-semibold text-[#9B2C2C]">하락</p>
              <ul className="space-y-1">
                {fallers.slice(0, 3).map((item) => {
                  const canJump = bySlug.has(item.slug);
                  return (
                    <li key={item.slug}>
                      <button
                        type="button"
                        disabled={!canJump}
                        onClick={() => canJump && onSelectProduct(item.slug)}
                        className="w-full flex items-center justify-between gap-2 text-left text-xs min-h-[44px] px-2.5 rounded-lg bg-[#F8ECEC]/70 hover:bg-[#F8ECEC] disabled:opacity-80 disabled:cursor-default cursor-pointer"
                      >
                        <span className="text-[#1F2421] font-medium truncate">
                          <span className="tabular-nums whitespace-nowrap">#{item.rank}</span>{' '}
                          {item.name.split(' (')[0]}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[#9B2C2C] font-bold tabular-nums whitespace-nowrap shrink-0">
                          <ArrowDown className="w-3.5 h-3.5" strokeWidth={2.2} />
                          <span>{Math.abs(item.delta ?? 0)}계단</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

