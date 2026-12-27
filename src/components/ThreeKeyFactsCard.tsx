import { ArrowUpRight } from 'lucide-react';
import { formatKrw } from '../lib/growth';
import { resolveGenRankUrl } from '../lib/genrankLinks';
import type { GenRankCategory, ProductGraduationResult } from '../types';

interface ThreeKeyFactsCardProps {
  category: GenRankCategory;
  results: ProductGraduationResult[];
  selectedResult: ProductGraduationResult | null;
  measurementWeek: string;
  isLive?: boolean;
  onSelectProduct: (slug: string) => void;
}

export function ThreeKeyFactsCard({
  category,
  results,
  selectedResult,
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

  // Bottleneck counts across all active registered products in this category
  let heightCount = 0;
  let weightCount = 0;
  let ageCount = 0;
  for (const r of registeredActive) {
    if (r.limitingFactor === 'height') heightCount += 1;
    else if (r.limitingFactor === 'weight') weightCount += 1;
    else if (r.limitingFactor === 'age') ageCount += 1;
  }
  const totalActive = registeredActive.length;
  const topFactor =
    heightCount >= weightCount && heightCount >= ageCount
      ? { label: '신장 한도', count: heightCount }
      : weightCount >= ageCount
        ? { label: '체중 한도', count: weightCount }
        : { label: '권장 월령', count: ageCount };

  const shortest = [...registeredActive].sort(
    (a, b) => (a.remainingMonths ?? 999) - (b.remainingMonths ?? 999)
  )[0];
  const longest = [...registeredActive].sort(
    (a, b) => (b.remainingMonths ?? 0) - (a.remainingMonths ?? 0)
  )[0];

  // Cost reversal fact (gear categories with price > 0)
  const pricedActive = registeredActive.filter((r) => r.dailyCostKrw !== null);
  const topAiPriced = [...pricedActive]
    .filter((r) => r.item.rank !== null)
    .sort((a, b) => (a.item.rank ?? 999) - (b.item.rank ?? 999));

  const aiTop1 = topAiPriced[0] ?? null;
  const aiTop3 = topAiPriced.filter((r) => (r.item.rank ?? 999) <= 3);
  const priciestTop3 =
    aiTop3.length > 0
      ? [...aiTop3].sort((a, b) => (b.dailyCostKrw ?? 0) - (a.dailyCostKrw ?? 0))[0]
      : null;
  const cheapestAny =
    pricedActive.length > 0
      ? [...pricedActive].sort((a, b) => (a.dailyCostKrw ?? Infinity) - (b.dailyCostKrw ?? Infinity))[0]
      : null;

  let costRatioText = '';
  let costHeadline = '';
  let costTargetSlug: string | null = null;
  if (isClothing) {
    const rec =
      registeredActive.find((r) => (r.remainingMonths ?? 0) >= 6) ?? registeredActive[0];
    costHeadline = rec ? `${rec.spec.name.split(' ')[0]} · 약 ${rec.remainingMonths?.toFixed(1)}개월` : '호수별 차이';
    costRatioText = rec
      ? `현재 키·몸무게 기준으로 6개월 이상 여유 있게 입히는 첫 표준 호수입니다.`
      : '성장 곡선 기준으로 호수별 졸업 시점을 비교했습니다.';
    costTargetSlug = rec?.item.slug ?? null;
  } else if (aiTop1 && priciestTop3 && aiTop1.item.slug !== priciestTop3.item.slug && aiTop1.dailyCostKrw && priciestTop3.dailyCostKrw) {
    const ratio = (priciestTop3.dailyCostKrw / aiTop1.dailyCostKrw).toFixed(1);
    costHeadline = `AI #${priciestTop3.item.rank} 하루 비용 ${ratio}배`;
    costRatioText = `${priciestTop3.spec.name.split(' (')[0]}(${formatKrw(priciestTop3.dailyCostKrw)}/일) vs AI #${aiTop1.item.rank} ${aiTop1.spec.name.split(' (')[0]}(${formatKrw(aiTop1.dailyCostKrw)}/일)`;
    costTargetSlug = priciestTop3.item.slug;
  } else if (cheapestAny && priciestTop3 && cheapestAny.item.slug !== priciestTop3.item.slug && cheapestAny.dailyCostKrw && priciestTop3.dailyCostKrw) {
    const ratio = (priciestTop3.dailyCostKrw / cheapestAny.dailyCostKrw).toFixed(1);
    costHeadline = `하루 비용 최대 ${ratio}배 차이`;
    costRatioText = `${priciestTop3.spec.name.split(' (')[0]}(${formatKrw(priciestTop3.dailyCostKrw)}/일) vs ${cheapestAny.spec.name.split(' (')[0]}(${formatKrw(cheapestAny.dailyCostKrw)}/일)`;
    costTargetSlug = cheapestAny.item.slug;
  } else if (cheapestAny && cheapestAny.dailyCostKrw) {
    costHeadline = `최저 하루 ${formatKrw(cheapestAny.dailyCostKrw)}`;
    costRatioText = `${cheapestAny.spec.name.split(' (')[0]} (${cheapestAny.remainingMonths?.toFixed(1)}개월 사용 기준)`;
    costTargetSlug = cheapestAny.item.slug;
  }

  return (
    <section
      aria-label="이 계산으로 드러난 3가지 사실"
      className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm sm:text-[15px] font-bold text-[#1F2421] tracking-tight">
          이 계산으로 드러난 3가지 사실
        </h2>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#545B56] tabular-nums">
          <span>
            {isLive ? `GenRank v2 라이브 (${measurementWeek})` : `측정 주 ${measurementWeek}`}
          </span>
          <span aria-hidden="true">·</span>
          <a
            href={resolveGenRankUrl(category.slug, category.genrankUrl)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-[28px] text-[#1B4332] font-medium hover:underline"
          >
            <span>GenRank {category.label}</span>
            <ArrowUpRight className="w-3 h-3 shrink-0" strokeWidth={1.7} />
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {/* Fact 1: Cost reversal / clothing recommended */}
        <button
          type="button"
          onClick={() => costTargetSlug && onSelectProduct(costTargetSlug)}
          className="text-left min-w-0 rounded-lg border border-[#ECE7DC] bg-[#FBF8F3]/80 hover:bg-[#F4EFE6] p-3 transition-colors cursor-pointer"
        >
          <p className="text-[11px] font-semibold text-[#1B4332]">
            {isClothing ? '① 지금 살 표준 호수' : '① AI 순위 vs 하루 비용'}
          </p>
          <p className="mt-1 text-sm font-bold text-[#1F2421] tabular-nums break-keep leading-snug">
            {costHeadline || '데이터 집계 중'}
          </p>
          <p className="mt-1 text-[11px] text-[#545B56] leading-relaxed tabular-nums break-keep">
            {costRatioText}
          </p>
        </button>

        {/* Fact 2: Shortest vs longest */}
        <button
          type="button"
          onClick={() => onSelectProduct(shortest.item.slug)}
          className="text-left min-w-0 rounded-lg border border-[#ECE7DC] bg-[#FBF8F3]/80 hover:bg-[#F4EFE6] p-3 transition-colors cursor-pointer"
        >
          <p className="text-[11px] font-semibold text-[#C85A32]">
            ② 가장 빠른 졸업 vs 최장 사용
          </p>
          <p className="mt-1 text-sm font-bold text-[#1F2421] tabular-nums break-keep leading-snug">
            {shortest.remainingMonths?.toFixed(1)}개월 vs {longest.remainingMonths?.toFixed(1)}개월
          </p>
          <p className="mt-1 text-[11px] text-[#545B56] leading-relaxed tabular-nums break-keep">
            빠름: {shortest.spec.name.split(' (')[0]} · 최장: {longest.spec.name.split(' (')[0]}
          </p>
        </button>

        {/* Fact 3: Bottleneck distribution */}
        <div className="min-w-0 rounded-lg border border-[#ECE7DC] bg-[#FBF8F3]/80 p-3">
          <p className="text-[11px] font-semibold text-[#545B56]">
            ③ 먼저 막히는 병목 원인
          </p>
          <p className="mt-1 text-sm font-bold text-[#1F2421] tabular-nums break-keep leading-snug">
            {topFactor.label} 최다 ({Math.round((topFactor.count / totalActive) * 100)}%)
          </p>
          <p className="mt-1 text-[11px] text-[#545B56] leading-relaxed tabular-nums break-keep">
            신장 {heightCount} · 체중 {weightCount} · 월령 {ageCount}개
            {selectedResult?.spec.specStatus === 'registered'
              ? ` (선택: ${selectedResult.limitingDetail.replace(' 먼저 도달', '').replace(' 기준 도달', '')})`
              : ''}
          </p>
        </div>
      </div>
    </section>
  );
}
