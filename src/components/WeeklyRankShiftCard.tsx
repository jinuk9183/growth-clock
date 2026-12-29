// 역할: GenRank previous_rank 및 /api/rank-shift 응답으로 이번 주 순위 변동과 우리 아이 졸업 연월 변화를 보여 주는 카드 컴포넌트
import { ArrowDown, ArrowUp, ArrowUpRight } from 'lucide-react';
import { formatShortDate } from '../lib/growth';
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

  const leadRiser = risers[0] ?? null;
  const leadFaller = fallers[0] ?? null;

  const headlineText = !hasPreviousData
    ? `이번 주(${weekTag}) ${categoryLabel} 순위 · 비교할 이전 주 없음`
    : leadRiser && leadRiser.delta !== null
      ? `이번 주(${weekTag}) ${categoryLabel} 순위에서 ${leadRiser.name.split(' (')[0]}가 ${leadRiser.delta}계단 올랐어요`
      : leadFaller && leadFaller.delta !== null
        ? `이번 주(${weekTag}) ${categoryLabel} 순위에서 ${leadFaller.name.split(' (')[0]}가 ${Math.abs(leadFaller.delta)}계단 내려갔어요`
        : `이번 주(${weekTag}) ${categoryLabel} 순위는 지난주 대비 변동 없음`;

  // Compare graduation month between last week's #1 and this week's #1 (strictly real KDCA evals)
  const prevTopRes = shift?.prevTopSlug ? bySlug.get(shift.prevTopSlug) : undefined;
  const currTopRes = shift?.currentTopSlug ? bySlug.get(shift.currentTopSlug) : undefined;

  let graduationDeltaLine = '비교할 이전 주 없음';
  if (hasPreviousData) {
    if (!shift?.prevTopSlug || !shift?.currentTopSlug) {
      graduationDeltaLine = '지난주 대비 변동 없음';
    } else if (shift.prevTopSlug === shift.currentTopSlug) {
      graduationDeltaLine = '우리 아이 1위 졸업 연월 · 지난주 대비 변동 없음';
    } else if (
      prevTopRes?.remainingMonths !== null &&
      prevTopRes?.remainingMonths !== undefined &&
      currTopRes?.remainingMonths !== null &&
      currTopRes?.remainingMonths !== undefined
    ) {
      const diff = Math.round((currTopRes.remainingMonths - prevTopRes.remainingMonths) * 10) / 10;
      const dateStr = currTopRes.graduationDate ? formatShortDate(currTopRes.graduationDate) : '';
      if (diff === 0) {
        graduationDeltaLine = '우리 아이 1위 졸업 연월 · 지난주 대비 변동 없음';
      } else if (diff > 0) {
        graduationDeltaLine = `1위 교체로 졸업이 ${diff.toFixed(1)}개월 밀렸어요${dateStr ? ` (${dateStr})` : ''}`;
      } else {
        graduationDeltaLine = `1위 교체로 졸업이 ${Math.abs(diff).toFixed(1)}개월 당겨졌어요${dateStr ? ` (${dateStr})` : ''}`;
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
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#545B56] tabular-nums">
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
          <ArrowUpRight className="w-3 h-3 shrink-0" strokeWidth={1.7} />
        </a>
      </div>

      <div className="space-y-1">
        <h2 className="text-sm sm:text-[15px] font-bold text-[#1F2421] leading-snug break-keep tabular-nums">
          {headlineText}
        </h2>
        <p className="text-xs text-[#545B56] break-keep tabular-nums">
          {graduationDeltaLine}
        </p>
      </div>

      {(risers.length > 0 || fallers.length > 0) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1.5 border-t border-[#EFEAE0]">
          {/* Risers top 3 */}
          {risers.length > 0 && (
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] font-semibold text-[#1B4332]">상승</p>
              <ul className="space-y-1">
                {risers.slice(0, 3).map((item) => {
                  const canJump = bySlug.has(item.slug);
                  return (
                    <li key={item.slug}>
                      <button
                        type="button"
                        disabled={!canJump}
                        onClick={() => canJump && onSelectProduct(item.slug)}
                        className="w-full flex items-center justify-between gap-2 text-left text-xs min-h-[36px] px-2 rounded-md bg-[#EBF3EE]/70 hover:bg-[#EBF3EE] disabled:opacity-80 disabled:cursor-default cursor-pointer"
                      >
                        <span className="text-[#1F2421] font-medium truncate">
                          #{item.rank} {item.name.split(' (')[0]}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[#1B4332] font-bold tabular-nums shrink-0">
                          <ArrowUp className="w-3 h-3" strokeWidth={2.2} />
                          <span>{item.delta}</span>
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
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] font-semibold text-[#9B2C2C]">하락</p>
              <ul className="space-y-1">
                {fallers.slice(0, 3).map((item) => {
                  const canJump = bySlug.has(item.slug);
                  return (
                    <li key={item.slug}>
                      <button
                        type="button"
                        disabled={!canJump}
                        onClick={() => canJump && onSelectProduct(item.slug)}
                        className="w-full flex items-center justify-between gap-2 text-left text-xs min-h-[36px] px-2 rounded-md bg-[#F8ECEC]/70 hover:bg-[#F8ECEC] disabled:opacity-80 disabled:cursor-default cursor-pointer"
                      >
                        <span className="text-[#1F2421] font-medium truncate">
                          #{item.rank} {item.name.split(' (')[0]}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[#9B2C2C] font-bold tabular-nums shrink-0">
                          <ArrowDown className="w-3 h-3" strokeWidth={2.2} />
                          <span>{Math.abs(item.delta ?? 0)}</span>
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
