// 역할: 최장·최단 수명, AI #1 vs #2 하루 비용 배수, P90 최단 졸업 TOP 1 실계산 요약 카드 컴포넌트
import { ArrowUpRight } from 'lucide-react';
import {
  computeCategoryGapSummary,
  evaluateProductGraduation,
  formatKrw,
  interpolateAnchorRow,
  valueAtPercentile,
} from '../lib/growth';
import { resolveGenRankUrl } from '../lib/genrankLinks';
import type {
  ChildProfile,
  GenRankCategory,
  KdcaGrowthDataset,
  ProductGraduationResult,
} from '../types';

interface ThreeKeyFactsCardProps {
  category: GenRankCategory;
  results: ProductGraduationResult[];
  child: ChildProfile;
  kdca: KdcaGrowthDataset;
  measurementWeek: string;
  isLive?: boolean;
  onSelectProduct: (slug: string) => void;
}

export function ThreeKeyFactsCard({
  category,
  results,
  child,
  kdca,
  measurementWeek,
  isLive = false,
  onSelectProduct,
}: ThreeKeyFactsCardProps) {
  const registeredActive = results.filter(
    (r) =>
      r.spec.specStatus === 'registered' &&
      r.remainingMonths !== null &&
      r.remainingMonths > 0
  );

  if (registeredActive.length === 0) return null;

  const isClothing = category.slug === 'products-baby-clothing';
  const gapSummary = computeCategoryGapSummary(category.slug, category.label, results);

  // Fact 1: Longest vs Shortest lifespan
  const shortest = [...registeredActive].sort(
    (a, b) => (a.remainingMonths ?? 999) - (b.remainingMonths ?? 999)
  )[0];
  const longest = [...registeredActive].sort(
    (a, b) => (b.remainingMonths ?? 0) - (a.remainingMonths ?? 0)
  )[0];

  // Fact 2: AI #1 vs #2 daily cost multiple
  const rankedPriced = [...registeredActive]
    .filter((r) => r.item.rank !== null && r.dailyCostKrw !== null)
    .sort((a, b) => (a.item.rank ?? 999) - (b.item.rank ?? 999));

  const ai1 = rankedPriced.find((r) => r.item.rank === 1) ?? rankedPriced[0] ?? null;
  const ai2 =
    rankedPriced.find((r) => r.item.rank === 2 && r.item.slug !== ai1?.item.slug) ??
    rankedPriced.find((r) => r.item.slug !== ai1?.item.slug) ??
    null;

  let costHeadline = '';
  let costDetail = '';
  let costTargetSlug: string | null = null;
  if (isClothing) {
    const rec =
      registeredActive.find((r) => (r.remainingMonths ?? 0) >= 6) ?? registeredActive[0];
    costHeadline = rec ? `${rec.spec.name.split(' ')[0]} 권장` : '표준 호수';
    costDetail = rec ? `약 ${rec.remainingMonths?.toFixed(1)}개월 여유 있게 착용` : 'KS K 0051 기준';
    costTargetSlug = rec?.item.slug ?? null;
  } else if (ai1 && ai2 && ai1.dailyCostKrw && ai2.dailyCostKrw) {
    const higher = ai2.dailyCostKrw >= ai1.dailyCostKrw ? ai2 : ai1;
    const lower = ai2.dailyCostKrw >= ai1.dailyCostKrw ? ai1 : ai2;
    const multiple = (higher.dailyCostKrw! / lower.dailyCostKrw!).toFixed(1);
    costHeadline = `AI #${higher.item.rank} · #${lower.item.rank} ${multiple}배`;
    costDetail = `${higher.spec.name.split(' (')[0]}(${formatKrw(higher.dailyCostKrw!)}/일) vs ${lower.spec.name.split(' (')[0]}(${formatKrw(lower.dailyCostKrw!)}/일)`;
    costTargetSlug = higher.item.slug;
  } else if (ai1 && ai1.dailyCostKrw) {
    costHeadline = `AI #${ai1.item.rank} 하루 ${formatKrw(ai1.dailyCostKrw)}`;
    costDetail = `${ai1.spec.name.split(' (')[0]} (${ai1.remainingMonths?.toFixed(1)}개월 기준)`;
    costTargetSlug = ai1.item.slug;
  }

  // Fact 3: Fastest graduating AI-ranked item at 90th percentile
  const hRow90 = interpolateAnchorRow(kdca.heightCm[child.sex], child.ageMonths);
  const wRow90 = interpolateAnchorRow(kdca.weightKg[child.sex], child.ageMonths);
  const p90Child: ChildProfile = {
    ...child,
    heightCm: Math.round(valueAtPercentile(hRow90, 90) * 10) / 10,
    weightKg: Math.round(valueAtPercentile(wRow90, 90) * 10) / 10,
  };

  const aiPool = results.filter((r) => r.spec.specStatus === 'registered' && r.item.rank !== null);
  const p90Pool = (aiPool.length > 0 ? aiPool : registeredActive)
    .map((r) => evaluateProductGraduation(r.item, r.spec, p90Child, kdca))
    .filter((r) => r.remainingMonths !== null)
    .sort((a, b) => (a.remainingMonths ?? 999) - (b.remainingMonths ?? 999));

  const fastestP90 = p90Pool[0] ?? null;

  return (
    <section
      aria-label="핵심 계산 사실 3가지"
      className="paper-card p-4 sm:p-5 space-y-3"
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-bold text-[#1F2421] tracking-tight">
            {gapSummary ? gapSummary.headline : '핵심 계산 사실 3가지'}
          </h2>
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#545B56] tabular-nums">
            <span>{isLive ? `최신 주 자동 반영 (${measurementWeek})` : `측정 주 ${measurementWeek}`}</span>
            <span aria-hidden="true">·</span>
            <a
              href={resolveGenRankUrl(category.slug, category.genrankUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-[28px] text-[#1B4332] font-medium hover:underline whitespace-nowrap"
            >
              <span>GenRank {category.label}</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
            </a>
          </div>
        </div>
        {gapSummary && (
          <p className="text-xs sm:text-sm text-[#545B56] tabular-nums leading-[1.55] break-keep">
            {gapSummary.subline}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#EFEAE0]">
        {/* Fact 1: Longest vs Shortest */}
        <button
          type="button"
          onClick={() => onSelectProduct(longest.item.slug)}
          className="text-left py-3 md:py-1 md:pr-4 hover:bg-[#FBF8F3] transition-colors cursor-pointer min-w-0"
        >
          <p className="text-[11px] font-semibold text-[#1B4332]">01. 최장 수명 vs 최단 수명</p>
          <p className="mt-1 text-base font-bold text-[#1F2421] tabular-nums break-keep leading-snug">
            {longest.remainingMonths?.toFixed(1)}개월 vs {shortest.remainingMonths?.toFixed(1)}개월
          </p>
          <p className="mt-1 text-[11px] text-[#545B56] tabular-nums break-keep leading-relaxed">
            최장: {longest.spec.name.split(' (')[0]} · 최단: {shortest.spec.name.split(' (')[0]}
          </p>
        </button>

        {/* Fact 2: AI #1 vs #2 daily cost multiple */}
        <button
          type="button"
          onClick={() => costTargetSlug && onSelectProduct(costTargetSlug)}
          className="text-left py-3 md:py-1 md:px-4 hover:bg-[#FBF8F3] transition-colors cursor-pointer min-w-0"
        >
          <p className="text-[11px] font-semibold text-[#1B4332]">
            {isClothing ? '02. 6개월+ 여유 추천 호수' : '02. AI #1 vs #2 하루 비용 배수'}
          </p>
          <p className="mt-1 text-base font-bold text-[#1F2421] tabular-nums break-keep leading-snug">
            {costHeadline || '집계 중'}
          </p>
          <p className="mt-1 text-[11px] text-[#545B56] tabular-nums break-keep leading-relaxed">
            {costDetail}
          </p>
        </button>

        {/* Fact 3: Fastest graduating AI top item at P90 */}
        <button
          type="button"
          onClick={() => fastestP90 && onSelectProduct(fastestP90.item.slug)}
          className="text-left py-3 md:py-1 md:pl-4 hover:bg-[#FBF8F3] transition-colors cursor-pointer min-w-0"
        >
          <p className="text-[11px] font-semibold text-[#C85A32]">
            03. 큰 아이(90%) 최단 졸업 TOP 1
          </p>
          <p className="mt-1 text-base font-bold text-[#1F2421] tabular-nums break-keep leading-snug">
            {fastestP90
              ? fastestP90.remainingMonths !== null && fastestP90.remainingMonths > 0
                ? `${fastestP90.remainingMonths.toFixed(1)}개월 남음`
                : '이미 한도 초과'
              : '해당 없음'}
          </p>
          <p className="mt-1 text-[11px] text-[#545B56] tabular-nums break-keep leading-relaxed">
            {fastestP90
              ? `${fastestP90.item.rank !== null ? `AI #${fastestP90.item.rank} · ` : ''}${fastestP90.spec.name.split(' (')[0]} (${fastestP90.limitingDetail.replace(' 먼저 도달', '').replace(' 기준 도달', '')})`
              : '등록된 AI 상위 모델 없음'}
          </p>
        </button>
      </div>
    </section>
  );
}
