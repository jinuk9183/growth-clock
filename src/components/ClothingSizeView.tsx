import { ArrowUpRight, CalendarPlus, Check } from 'lucide-react';
import { formatShortDate } from '../lib/growth';
import { resolveGenRankUrl } from '../lib/genrankLinks';
import type {
  ChildProfile,
  ClothingBrandMeta,
  ClothingBrandsDataset,
  GenRankCategory,
  GenRankItem,
  LiveGenRankItem,
  ProductGraduationResult,
} from '../types';

export interface LiveClothingBrandEntry {
  item: GenRankItem;
  meta: ClothingBrandMeta | null;
  live: LiveGenRankItem;
}

interface ClothingSizeViewProps {
  category: GenRankCategory;
  sizeResults: ProductGraduationResult[];
  recommendedSlug: string | null;
  selectedSlug: string | null;
  onSelectSize: (slug: string) => void;
  onDownloadIcs: (result: ProductGraduationResult) => void;
  child: ChildProfile;
  clothingBrands: ClothingBrandsDataset;
  liveBrands?: LiveClothingBrandEntry[] | null;
  liveWeekStart?: string | null;
  measurementWeek: string;
  measurementWeekLabel?: string;
  engines: string[];
}

const SIZE_ORDER_REGEX = /kids-size-(\d+)/;

function extractSizeNumber(slug: string): number {
  const m = slug.match(SIZE_ORDER_REGEX);
  return m ? Number(m[1]) : 999;
}

export function ClothingSizeView({
  category,
  sizeResults,
  recommendedSlug,
  selectedSlug,
  onSelectSize,
  onDownloadIcs,
  child,
  clothingBrands,
  liveBrands = null,
  liveWeekStart = null,
  measurementWeek,
  measurementWeekLabel,
  engines,
}: ClothingSizeViewProps) {
  const weekDisplay = liveWeekStart ?? measurementWeekLabel ?? measurementWeek;
  const clothingCategoryUrl = resolveGenRankUrl('products-baby-clothing', category.genrankUrl);
  const orderedSizes = [...sizeResults].sort(
    (a, b) => extractSizeNumber(a.item.slug) - extractSizeNumber(b.item.slug)
  );

  const selectedSize =
    orderedSizes.find((r) => r.item.slug === selectedSlug) ??
    orderedSizes.find((r) => r.item.slug === recommendedSlug) ??
    orderedSizes[0] ??
    null;

  const recommendedSize =
    orderedSizes.find((r) => r.item.slug === recommendedSlug) ?? null;

  const matrixBySlug = new Map(category.matrix.map((row) => [row.slug, row]));

  return (
    <div className="space-y-6">
      {/* 1. Standard Size Calculator (80 ~ 140호) */}
      <section
        aria-label="유아동 의류 표준 호수별 착용 가능 기간 계산기"
        className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between pb-3 border-b border-[#E5DFD3]">
          <div className="space-y-1">
            <p className="text-xs text-[#545B56]">
              한국 KS 아동복 치수 기준(KS K 0051) · 질병관리청 2017 소아청소년 성장도표
            </p>
            <h2 className="text-lg sm:text-xl font-semibold text-[#1F2421] tracking-tight">
              표준 호수별 졸업 시계 (80·90·100·110·120·130·140호)
            </h2>
          </div>

          {recommendedSize && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EBF3EE] border border-[#1B4332]/25 text-xs font-semibold text-[#1B4332] self-start sm:self-auto whitespace-nowrap tabular-nums">
              <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span>
                지금 살 추천 호수: {extractSizeNumber(recommendedSize.item.slug)}호
              </span>
            </div>
          )}
        </div>

        {/* Recommendation rationale line */}
        {recommendedSize && (
          <p className="text-xs sm:text-sm text-[#545B56] leading-relaxed break-keep tabular-nums">
            현재 키 <strong className="text-[#1F2421]">{child.heightCm}cm</strong> · 몸무게{' '}
            <strong className="text-[#1F2421]">{child.weightKg}kg</strong> 기준으로 최소 6개월 이상 여유 있게 입힐 수 있는 가장 알맞은 표준 호수는{' '}
            <strong className="text-[#1B4332] font-semibold">
              {extractSizeNumber(recommendedSize.item.slug)}호
            </strong>
            {recommendedSize.graduationDate && recommendedSize.remainingMonths !== null
              ? ` (${formatShortDate(recommendedSize.graduationDate)}까지 · 약 ${recommendedSize.remainingMonths.toFixed(1)}개월 착용 예상)`
              : ''}
            입니다. 아래 호수를 눌러 위 그래프와 졸업 결론을 바로 확인하세요.
          </p>
        )}

        {/* Quick 7-size segmented selector strip */}
        <div
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
          role="radiogroup"
          aria-label="표준 호수 선택"
        >
          {orderedSizes.map((res) => {
            const sizeNum = extractSizeNumber(res.item.slug);
            const isSelected = res.item.slug === selectedSize?.item.slug;
            const isRec = res.item.slug === recommendedSlug;
            return (
              <button
                key={res.item.slug}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onSelectSize(res.item.slug)}
                className={`min-h-[44px] px-3.5 rounded-lg border text-sm font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer inline-flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#1B4332] text-[#FFFFFF] border-[#1B4332]'
                    : isRec
                      ? 'bg-[#EBF3EE] text-[#1B4332] border-[#1B4332]/40 hover:bg-[#DCE9E1]'
                      : 'bg-[#FBF8F3] text-[#1F2421] border-[#D2C9B8] hover:bg-[#F4EFE6]'
                }`}
              >
                <span>{sizeNum}호</span>
                {isRec && (
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                      isSelected ? 'bg-[#FFFFFF]/20 text-[#FFFFFF]' : 'bg-[#1B4332] text-[#FFFFFF]'
                    }`}
                  >
                    추천
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* All 7 standard sizes ledger grid */}
        <div className="divide-y divide-[#EFEAE0] border border-[#E5DFD3] rounded-lg overflow-hidden">
          {orderedSizes.map((res) => {
            const sizeNum = extractSizeNumber(res.item.slug);
            const isSelected = res.item.slug === selectedSize?.item.slug;
            const isRec = res.item.slug === recommendedSlug;
            const isExpired = res.status === 'expired';
            const isSoon = res.status === 'soon';
            const statusColor = isExpired
              ? 'text-[#9B2C2C]'
              : isSoon
                ? 'text-[#C85A32]'
                : 'text-[#2D6A4F]';

            return (
              <div
                key={res.item.slug}
                id={`product-row-${res.item.slug}`}
                onClick={() => onSelectSize(res.item.slug)}
                className={`p-3.5 sm:px-5 sm:py-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between cursor-pointer transition-colors ${
                  isSelected ? 'bg-[#F4EFE6]/80' : 'bg-[#FFFFFF] hover:bg-[#FBF8F3]'
                }`}
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="w-16 shrink-0 tabular-nums">
                    <span className="text-base sm:text-lg font-bold text-[#1F2421]">
                      {sizeNum}호
                    </span>
                    {isRec && (
                      <div className="text-[11px] font-semibold text-[#1B4332]">
                        지금 추천
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-medium text-[#1F2421] tabular-nums">
                      표준 신장 {res.spec.subType.replace('신장 ', '').split(' · ')[0]}
                      <span className="text-[#6E746F] mx-1.5">·</span>
                      <span className="text-[#545B56]">
                        {res.spec.subType.split(' · ')[1] ?? ''}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6E746F] mt-0.5 tabular-nums">
                      {isExpired
                        ? '현재 신장·체중 기준 표준 상한 초과'
                        : res.limitingDetail}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 tabular-nums pl-[76px] sm:pl-0">
                  <div className="sm:text-right">
                    <div className={`text-sm sm:text-base font-bold ${statusColor}`}>
                      {isExpired
                        ? '이미 졸업'
                        : res.graduationDate
                          ? `${formatShortDate(res.graduationDate)}까지`
                          : '확인 불가'}
                    </div>
                    <div className="text-[11px] text-[#545B56]">
                      {isExpired
                        ? '윗 호수 권장'
                        : `딱 ${res.remainingMonths?.toFixed(1)}개월 남음`}
                    </div>
                  </div>

                  {!isExpired && res.remainingMonths !== null && res.remainingMonths > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDownloadIcs(res);
                      }}
                      aria-label={`${sizeNum}호 졸업 30일 전 일정 추가`}
                      className="min-h-[36px] px-2.5 inline-flex items-center gap-1 text-[11px] font-medium bg-[#FFFFFF] border border-[#D2C9B8] text-[#1F2421] hover:bg-[#F4EFE6] rounded-md whitespace-nowrap cursor-pointer"
                    >
                      <CalendarPlus className="w-3.5 h-3.5" strokeWidth={1.6} />
                      <span className="hidden sm:inline">일정 추가</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <p className="text-[11px] text-[#6E746F] leading-relaxed">
          기준 출처: 한국산업표준 KS K 0051 아동복 치수 기준 및 국내 제조사 통용 표기(호칭 신장 ±5cm, 체중은 참고 범위) ·{' '}
          <a
            href="https://www.data.go.kr/data/15076588/fileData.do"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-[#1B4332]"
          >
            질병관리청 2017 성장도표 (공공데이터포털 15076588)
          </a>
          . 내의·실내복은 정사이즈, 아우터·두꺼운 겨울옷은 한 치수 여유 선택이 일반적입니다.
        </p>
      </section>

      {/* 2. GenRank AI Recommended Brand Candidates directly below selected size */}
      <section
        aria-label="선택 호수 구매용 GenRank AI 추천 브랜드 후보군"
        className="space-y-3"
      >
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-end sm:justify-between pb-3 border-b border-[#1F2421]">
          <div>
            <p className="text-xs text-[#545B56] tabular-nums mb-0.5">
              {liveBrands && liveBrands.length > 0
                ? `GenRank v2 라이브 (${weekDisplay} 기준) · 출처: GenRank.com (유아동 의류)`
                : `측정 주 ${weekDisplay} · 출처: GenRank.com (유아동 의류)`}
            </p>
            <h2 className="text-lg sm:text-xl font-semibold text-[#1F2421] tracking-tight break-keep">
              {selectedSize
                ? `${extractSizeNumber(selectedSize.item.slug)}호 고를 때 참고할 GenRank AI 추천 브랜드`
                : 'GenRank AI 추천 브랜드 후보군'}
            </h2>
          </div>

          <a
            href={clothingCategoryUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 min-h-[44px] text-xs font-medium text-[#1B4332] hover:underline whitespace-nowrap shrink-0"
          >
            <span>GenRank 의류 출처 ({weekDisplay})</span>
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {(liveBrands && liveBrands.length > 0
            ? liveBrands.map((entry) => ({
                item: entry.item,
                meta: entry.meta,
                isLive: true,
              }))
            : category.rankings.map((item) => ({
                item,
                meta: clothingBrands.brands[item.slug] ?? null,
                isLive: false,
              }))
          ).map(({ item, meta, isLive }) => {
            const matrixRow = !isLive ? matrixBySlug.get(item.slug) : undefined;
            const brandName = meta?.brandName ?? item.name;
            const brandEn = meta?.brandEn ?? (item.name !== item.slug ? item.slug : '');
            const fitLabel = meta?.fitLabel ?? '실측 미등록';
            const fitNote =
              meta?.fitNote ?? '공식 통합 사이즈표 미확인 — 구매처 상세 실측표 확인이 필요합니다.';
            const rankDelta =
              item.prevRank !== null && item.rank !== null ? item.prevRank - item.rank : null;

            return (
              <article
                key={`${isLive ? 'live' : 'snap'}-${item.slug}`}
                className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#1B4332] text-[#FFFFFF] text-[11px] font-semibold tabular-nums whitespace-nowrap">
                          AI #{item.rank}
                        </span>
                        {item.aiScore > 0 && (
                          <span className="text-xs font-semibold text-[#1B4332] tabular-nums">
                            {item.aiScore.toFixed(1)}점
                          </span>
                        )}
                        <span className="text-xs text-[#6E746F]">
                          {meta?.categoryLabel ?? '유아동 의류'}
                        </span>
                      </div>
                      <div className="mt-1.5">
                        <h3 className="text-base font-bold text-[#1F2421] leading-snug">
                          {brandName}
                        </h3>
                        {brandEn && (
                          <p className="text-xs font-normal text-[#6E746F] mt-0.5">
                            {brandEn}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      {isLive ? (
                        <>
                          <div className="text-[11px] text-[#6E746F]">지난주 대비</div>
                          <div
                            className={`text-sm font-bold ${
                              rankDelta === null || rankDelta === 0
                                ? 'text-[#545B56]'
                                : rankDelta > 0
                                  ? 'text-[#2D6A4F]'
                                  : 'text-[#C85A32]'
                            }`}
                          >
                            {rankDelta === null
                              ? '신규/유지'
                              : rankDelta === 0
                                ? '변동 없음'
                                : rankDelta > 0
                                  ? `▲ ${rankDelta}위`
                                  : `▼ ${Math.abs(rankDelta)}위`}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="text-[11px] text-[#6E746F]">AI 6곳 편차</div>
                          <div className="text-sm font-bold text-[#1F2421]">
                            {matrixRow ? `±${matrixRow.spread}위` : '편차 미집계'}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Per-engine mini rank breakdown from /matrix */}
                  {matrixRow && (
                    <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] text-[#545B56] tabular-nums">
                      {engines.map((engine) => {
                        const val = matrixRow.scores[engine];
                        if (!val) return null;
                        const shortEngine = engine
                          .replace('Google AI Overview', 'Google AI')
                          .replace('Naver AI Briefing', 'Naver AI');
                        return (
                          <span
                            key={engine}
                            className={`px-2 py-0.5 rounded border border-[#EFEAE0] bg-[#FBF8F3] ${
                              val === 1 ? 'text-[#1B4332] font-semibold' : ''
                            }`}
                          >
                            {shortEngine} #{val}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {/* Honest fit / sizing status */}
                  <div className="pt-2 border-t border-[#EFEAE0] space-y-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-[#6E746F]">핏/사이즈 성향</span>
                      <span
                        className={`font-semibold ${
                          meta?.fitStatus === 'registered'
                            ? 'text-[#1B4332]'
                            : 'text-[#6E746F]'
                        }`}
                      >
                        {fitLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6E746F] leading-relaxed break-keep">
                      {fitNote}
                    </p>
                  </div>
                </div>

                {/* Links footer */}
                <div className="pt-2 border-t border-[#F0EBE1] flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                  <a
                    href={resolveGenRankUrl('products-baby-clothing', item.genrankUrl || clothingCategoryUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 min-h-[44px] font-medium text-[#1B4332] hover:underline whitespace-nowrap"
                  >
                    <span>GenRank 출처 #{item.rank} ({weekDisplay})</span>
                    <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                  </a>

                  {meta?.officialSizeUrl ? (
                    <a
                      href={meta.officialSizeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 min-h-[44px] text-[#545B56] hover:text-[#1B4332] hover:underline whitespace-nowrap"
                    >
                      <span>{meta.officialSizeLabel ?? '공식 사이즈 가이드'}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                    </a>
                  ) : (
                    <span className="text-[#868C87]">공식 통합 사이즈표 미등록</span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
