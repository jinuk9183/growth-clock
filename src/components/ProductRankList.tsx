import { ArrowDown, ArrowUp, ArrowUpRight, Bookmark, CalendarPlus, Check, ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';
import { formatKrw, formatShortDate } from '../lib/growth';
import { resolveGenRankUrl } from '../lib/genrankLinks';
import type { GraduationStatus, ProductGraduationResult } from '../types';

export type SortMode = 'dailyCost' | 'remainingMonths' | 'aiRank';

const DEFAULT_VISIBLE_COUNT = 3;

interface ProductRankListProps {
  results: ProductGraduationResult[];
  sortMode: SortMode;
  onChangeSort: (mode: SortMode) => void;
  selectedSlug: string | null;
  onSelectProduct: (slug: string) => void;
  compareSlugs: string[];
  onToggleCompare: (slug: string) => void;
  onDownloadIcs: (result: ProductGraduationResult) => void;
  onShowAlternatives: (result: ProductGraduationResult) => void;
  onOpenDetail: (slug: string) => void;
  showAll: boolean;
  onToggleShowAll: () => void;
  isSearching?: boolean;
  measurementWeekLabel: string;
  categoryGenrankUrl: string;
}

const STATUS_META: Record<GraduationStatus, { label: string; colorClass: string; barColor: string }> = {
  safe: { label: '여유', colorClass: 'text-[#2D6A4F]', barColor: '#2D6A4F' },
  soon: { label: '임박', colorClass: 'text-[#C85A32]', barColor: '#C85A32' },
  expired: { label: '만료', colorClass: 'text-[#9B2C2C]', barColor: '#9B2C2C' },
  unregistered: { label: '한도 미등록', colorClass: 'text-[#6E746F]', barColor: '#D2C9B8' },
};

export function ProductRankList({
  results,
  sortMode,
  onChangeSort,
  selectedSlug,
  onSelectProduct,
  compareSlugs,
  onToggleCompare,
  onDownloadIcs,
  onShowAlternatives,
  onOpenDetail,
  showAll,
  onToggleShowAll,
  isSearching = false,
  measurementWeekLabel,
  categoryGenrankUrl,
}: ProductRankListProps) {
  const maxRemaining = Math.max(
    12,
    ...results.map((r) => (r.remainingMonths !== null && r.remainingMonths > 0 ? r.remainingMonths : 0))
  );

  const canCollapse = !isSearching && results.length > DEFAULT_VISIBLE_COUNT;
  const isCollapsed = canCollapse && !showAll;

  // Build visible slice preserving true sorted rank index (always include selected product if outside top 6)
  const visibleEntries = results.map((result, originalIndex) => ({ result, originalIndex }));
  let displayedEntries = visibleEntries;
  if (isCollapsed) {
    const topSlice = visibleEntries.slice(0, DEFAULT_VISIBLE_COUNT);
    if (selectedSlug && !topSlice.some((e) => e.result.item.slug === selectedSlug)) {
      const selectedEntry = visibleEntries.find((e) => e.result.item.slug === selectedSlug);
      if (selectedEntry) {
        displayedEntries = [...topSlice.slice(0, DEFAULT_VISIBLE_COUNT - 1), selectedEntry];
      } else {
        displayedEntries = topSlice;
      }
    } else {
      displayedEntries = topSlice;
    }
  }

  return (
    <section aria-label="AI 추천 순위 vs 실제 사용 기간 비교 목록">
      {/* Header & Sort segmented bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between pb-3 border-b border-[#1F2421]">
        <div>
          <p className="text-xs text-[#545B56] mb-0.5 tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span>
              {isCollapsed
                ? `총 ${results.length}개 중 상위 ${displayedEntries.length}개 표시`
                : `총 ${results.length}개 모델`}
            </span>
            <span aria-hidden="true">·</span>
            <a
              href={resolveGenRankUrl(results[0]?.spec.categoryKey, categoryGenrankUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-[#1B4332] font-medium hover:underline"
            >
              <span>GenRank 출처 ({measurementWeekLabel})</span>
              <ArrowUpRight className="w-3 h-3" strokeWidth={1.6} />
            </a>
          </p>
          <h2 className="text-lg sm:text-xl font-semibold text-[#1F2421] tracking-tight">
            AI 추천 순위와 하루당 진짜 비용 비교
          </h2>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F4EFE6] rounded-lg self-start shrink-0 overflow-x-auto no-scrollbar max-w-full">
          {(
            [
              { id: 'dailyCost', label: '원/일 낮은 순' },
              { id: 'remainingMonths', label: '오래 쓰는 순' },
              { id: 'aiRank', label: 'AI 추천 순' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeSort(opt.id)}
              className={`min-h-[38px] px-3 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                sortMode === opt.id
                  ? 'bg-[#FFFFFF] text-[#1B4332] border border-[#E5DFD3]'
                  : 'text-[#545B56] hover:text-[#1F2421]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Product rows (journal ledger layout, zero cookie-cutter stat boxes) */}
      <div className="divide-y divide-[#E5DFD3] bg-[#FFFFFF] border-x border-b border-[#E5DFD3] rounded-b-xl">
        {displayedEntries.map(({ result, originalIndex: idx }) => {
          const isSelected = result.item.slug === selectedSlug;
          const isCompared = compareSlugs.includes(result.item.slug);
          const meta = STATUS_META[result.status];
          const progressPct =
            result.remainingMonths !== null && result.remainingMonths > 0
              ? Math.min(100, Math.max(4, (result.remainingMonths / maxRemaining) * 100))
              : 0;

          const limitLabels = [
            result.spec.maxHeightCm ? `최대 ${result.spec.maxHeightCm}cm` : null,
            result.spec.maxWeightKg ? `최대 ${result.spec.maxWeightKg}kg` : null,
            result.spec.maxMonths ? `권장 ${result.spec.maxMonths}개월` : null,
          ].filter(Boolean);

          return (
            <article
              key={result.item.slug}
              id={`product-row-${result.item.slug}`}
              onClick={() => onSelectProduct(result.item.slug)}
              className={`p-4 sm:p-5 transition-colors cursor-pointer ${
                isSelected ? 'bg-[#F4EFE6]/70' : 'hover:bg-[#FBF8F3]'
              }`}
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-5">
                {/* Left column: Re-ordered rank + AI rank delta + Product identity */}
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div className="w-14 shrink-0 text-left tabular-nums">
                    <div className="text-lg font-bold text-[#1F2421] leading-none">
                      {idx + 1}위
                    </div>
                    <div className="mt-1 text-[11px] text-[#545B56] whitespace-nowrap">
                      {result.item.rank !== null ? `AI #${result.item.rank}` : 'AI 미집계'}
                    </div>
                    {result.item.rank !== null && result.item.aiScore > 0 && (
                      <div className="text-[10px] text-[#1B4332] font-medium whitespace-nowrap">
                        {result.item.aiScore.toFixed(1)}점
                      </div>
                    )}
                    {sortMode !== 'aiRank' && result.rankDelta !== null && result.rankDelta !== 0 && (
                      <div
                        className={`mt-0.5 inline-flex items-center text-[11px] font-medium whitespace-nowrap ${
                          result.rankDelta > 0 ? 'text-[#2D6A4F]' : 'text-[#C85A32]'
                        }`}
                      >
                        {result.rankDelta > 0 ? (
                          <ArrowUp className="w-3 h-3" strokeWidth={2} />
                        ) : (
                          <ArrowDown className="w-3 h-3" strokeWidth={2} />
                        )}
                        {Math.abs(result.rankDelta)}계단
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#545B56]">
                      <span>{result.spec.brand}</span>
                      <span aria-hidden="true">·</span>
                      <span>{result.spec.subType}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${meta.colorClass}`}>{meta.label}</span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <h3 className="text-base font-semibold text-[#1F2421] break-keep">
                        {result.spec.name}
                      </h3>
                      {result.item.rank !== null ? (
                        <a
                          href={resolveGenRankUrl(result.spec.categoryKey, result.item.genrankUrl || categoryGenrankUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`${result.spec.name} GenRank 출처 (측정 주 ${measurementWeekLabel})`}
                          className="inline-flex items-center gap-0.5 min-h-[28px] px-1.5 rounded bg-[#EBF3EE] border border-[#1B4332]/20 text-[11px] font-medium text-[#1B4332] hover:underline whitespace-nowrap"
                        >
                          <span>GenRank 출처</span>
                          <ArrowUpRight className="w-3 h-3 shrink-0" strokeWidth={1.6} />
                        </a>
                      ) : (
                        <a
                          href={resolveGenRankUrl(result.spec.categoryKey, categoryGenrankUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-0.5 min-h-[28px] px-1.5 rounded bg-[#F4EFE6] border border-[#E5DFD3] text-[11px] text-[#545B56] hover:text-[#1B4332] hover:underline whitespace-nowrap"
                        >
                          <span>GenRank 카테고리</span>
                          <ArrowUpRight className="w-3 h-3 shrink-0" strokeWidth={1.6} />
                        </a>
                      )}
                    </div>

                    <p className="mt-1 text-xs text-[#545B56] tabular-nums">
                      참고가 {formatKrw(result.spec.priceKrw)} ·{' '}
                      {limitLabels.length > 0 ? limitLabels.join(' / ') : '공식 한도 미등록'}
                    </p>

                    {/* Ruler-style remaining duration bar */}
                    {result.spec.specStatus === 'registered' && (
                      <div className="mt-2.5 max-w-md">
                        <div className="h-1.5 w-full bg-[#EFEAE0] rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-200"
                            style={{
                              width: `${progressPct}%`,
                              backgroundColor: meta.barColor,
                            }}
                          />
                        </div>
                        <p className="mt-1 text-[11px] text-[#6E746F]">
                          {result.limitingDetail}
                          {result.graduationDate && result.remainingMonths !== null && result.remainingMonths > 0
                            ? ` · 예상 졸업 ${formatShortDate(result.graduationDate)} (${Math.round(result.graduationAgeMonths ?? 0)}개월)`
                            : ''}
                        </p>
                      </div>
                    )}
                    {result.spec.specStatus === 'unregistered' && (
                      <p className="mt-2 text-[11px] text-[#6E746F]">
                        {result.spec.specNote}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right column: Graduation year-month #1 largest, remaining months & KRW/day below */}
                <div className="pt-3 border-t border-[#EFEAE0] lg:border-t-0 lg:pt-0 lg:w-56 lg:text-right shrink-0 tabular-nums">
                  <div className="text-[11px] text-[#6E746F]">예상 졸업 시점</div>
                  <div className={`text-lg sm:text-xl font-bold leading-tight mt-0.5 ${meta.colorClass}`}>
                    {result.spec.specStatus === 'unregistered' || result.remainingMonths === null
                      ? '한도 미등록'
                      : result.remainingMonths <= 0
                        ? '사용 종료'
                        : result.graduationDate
                          ? `${formatShortDate(result.graduationDate)}까지`
                          : `${result.remainingMonths.toFixed(1)}개월`}
                  </div>
                  <div className="mt-1 text-xs text-[#545B56]">
                    {result.spec.specStatus === 'unregistered' || result.remainingMonths === null
                      ? '공식 신장·체중 상한 미확인'
                      : result.remainingMonths <= 0
                        ? '한도 초과 · 교체 대안 확인'
                        : `${result.remainingMonths.toFixed(1)}개월 남음${
                            result.dailyCostKrw !== null ? ` · 하루 ${formatKrw(result.dailyCostKrw)}` : ''
                          }`}
                  </div>
                </div>
              </div>

              {/* 1-click actions row */}
              <div
                className="mt-3 pt-3 border-t border-[#F0EBE1] flex flex-wrap items-center gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => onToggleCompare(result.item.slug)}
                  className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    isCompared
                      ? 'bg-[#1B4332] text-[#FFFFFF] border-[#1B4332]'
                      : 'bg-[#FFFFFF] text-[#1F2421] border-[#D2C9B8] hover:bg-[#F4EFE6]'
                  }`}
                >
                  {isCompared ? <Check className="w-3.5 h-3.5" strokeWidth={2} /> : <Bookmark className="w-3.5 h-3.5" strokeWidth={1.6} />}
                  <span>{isCompared ? '비교함 담김' : '비교함 담기'}</span>
                </button>

                {result.remainingMonths !== null && result.remainingMonths > 0 && (
                  <button
                    type="button"
                    onClick={() => onDownloadIcs(result)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium rounded-lg border border-[#D2C9B8] bg-[#FFFFFF] text-[#1F2421] hover:bg-[#F4EFE6] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>졸업일·D-90 알림 저장</span>
                  </button>
                )}

                {(result.status === 'soon' || result.status === 'expired') && (
                  <button
                    type="button"
                    onClick={() => onShowAlternatives(result)}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium rounded-lg border border-[#C85A32]/40 bg-[#FAF0EC] text-[#C85A32] hover:bg-[#F5E4DC] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <span>졸업 더 늦은 대안 보기</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onOpenDetail(result.item.slug)}
                  className="inline-flex items-center gap-1 min-h-[44px] px-2.5 text-xs text-[#545B56] hover:text-[#1B4332] whitespace-nowrap cursor-pointer ml-auto"
                >
                  <span>상세 기준 보기</span>
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.6} />
                </button>
              </div>
            </article>
          );
        })}

        {canCollapse && (
          <div className="p-3 sm:p-4 bg-[#FBF8F3]/70 flex justify-center">
            <button
              type="button"
              aria-expanded={showAll}
              onClick={onToggleShowAll}
              className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 w-full sm:w-auto rounded-lg border border-[#D2C9B8] bg-[#FFFFFF] hover:bg-[#F4EFE6] text-sm font-semibold text-[#1B4332] transition-colors tabular-nums cursor-pointer"
            >
              {showAll ? (
                <>
                  <span>상위 {DEFAULT_VISIBLE_COUNT}개만 접어두기</span>
                  <ChevronUp className="w-4 h-4" strokeWidth={1.8} />
                </>
              ) : (
                <>
                  <span>전체 {results.length}개 펼쳐보기</span>
                  <ChevronDown className="w-4 h-4" strokeWidth={1.8} />
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
