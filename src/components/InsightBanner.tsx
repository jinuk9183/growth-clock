// 역할: 체급별(10%/우리 아이/90%) 졸업 속도 역전 비교 및 신품 vs 중고 손익분기 D-Day 슬라이더 반전 발견 카드 컴포넌트
import { useMemo, useState } from 'react';
import { ArrowUpRight, Check, Download, Share2 } from 'lucide-react';
import {
  addMonthsToDate,
  estimatePercentile,
  evaluateProductGraduation,
  findCrossingAgeMonths,
  formatKrw,
  formatShortDate,
  interpolateAnchorRow,
  valueAtPercentile,
} from '../lib/growth';
import { resolveGenRankUrl } from '../lib/genrankLinks';
import { copyTextSafely } from '../lib/shareUrl';
import type {
  ChildProfile,
  GenRankCategory,
  KdcaGrowthDataset,
  ProductGraduationResult,
} from '../types';

interface InsightBannerProps {
  category: GenRankCategory;
  results: ProductGraduationResult[];
  selectedResult: ProductGraduationResult | null;
  child: ChildProfile;
  kdca: KdcaGrowthDataset;
  measurementWeek: string;
  isLive?: boolean;
  onJumpToBetterValue: (slug: string) => void;
  onNotify: (msg: string) => void;
}

type PctScenario = 'mine' | 'p10' | 'p90';

function evaluateAtPercentile(
  base: ProductGraduationResult,
  child: ChildProfile,
  kdca: KdcaGrowthDataset,
  targetPct: number | null
): ProductGraduationResult {
  if (targetPct === null) return base;
  const hRow = interpolateAnchorRow(kdca.heightCm[child.sex], child.ageMonths);
  const wRow = interpolateAnchorRow(kdca.weightKg[child.sex], child.ageMonths);
  const syntheticChild: ChildProfile = {
    ...child,
    heightCm: Math.round(valueAtPercentile(hRow, targetPct) * 10) / 10,
    weightKg: Math.round(valueAtPercentile(wRow, targetPct) * 10) / 10,
  };
  return evaluateProductGraduation(base.item, base.spec, syntheticChild, kdca);
}

function estimateFullLifespanMonthsP50(
  result: ProductGraduationResult,
  child: ChildProfile,
  kdca: KdcaGrowthDataset
): number {
  const heightSeries = kdca.heightCm[child.sex];
  const weightSeries = kdca.weightKg[child.sex];
  const ages: number[] = [];
  if (result.spec.maxHeightCm) {
    const hAge = findCrossingAgeMonths(heightSeries, 50, result.spec.maxHeightCm);
    if (hAge !== null) ages.push(hAge);
  }
  if (result.spec.maxWeightKg) {
    const wAge = findCrossingAgeMonths(weightSeries, 50, result.spec.maxWeightKg);
    if (wAge !== null) ages.push(wAge);
  }
  if (result.spec.maxMonths) {
    ages.push(result.spec.maxMonths);
  }
  if (ages.length === 0) return 36;
  const endAge = Math.min(...ages);
  const startAge = result.spec.minMonths ?? 0;
  return Math.max(6, Math.round((endAge - startAge) * 10) / 10);
}

async function downloadShareCardPng(opts: {
  title: string;
  productName: string;
  verdict: string;
  detailLine: string;
  subLine: string;
  weekLabel: string;
}): Promise<boolean> {
  try {
    const canvas = document.createElement('canvas');
    const w = 1080;
    const h = 580;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    // Ivory paper background
    ctx.fillStyle = '#FBF8F3';
    ctx.fillRect(0, 0, w, h);

    // Subtle paper card surface
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E5DFD3';
    ctx.lineWidth = 3;
    ctx.fillRect(48, 48, w - 96, h - 96);
    ctx.strokeRect(48, 48, w - 96, h - 96);

    // Top ruler ticks
    ctx.strokeStyle = '#C9BFA9';
    for (let x = 64; x < w - 64; x += 16) {
      const major = (x - 64) % 80 === 0;
      ctx.lineWidth = major ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(x, 48);
      ctx.lineTo(x, major ? 70 : 60);
      ctx.stroke();
    }

    ctx.fillStyle = '#1B4332';
    ctx.font = '700 26px Pretendard, -apple-system, sans-serif';
    ctx.fillText('몇 달 더 쓰나요? · 아이 성장 졸업 시계', 88, 126);

    ctx.fillStyle = '#545B56';
    ctx.font = '500 24px Pretendard, -apple-system, sans-serif';
    ctx.fillText(opts.title, 88, 174);

    ctx.fillStyle = '#1F2421';
    ctx.font = '700 38px Pretendard, -apple-system, sans-serif';
    ctx.fillText(opts.productName.slice(0, 28), 88, 240);

    ctx.fillStyle = '#1B4332';
    ctx.font = '700 44px Pretendard, -apple-system, sans-serif';
    ctx.fillText(opts.verdict.slice(0, 26), 88, 326);

    ctx.fillStyle = '#545B56';
    ctx.font = '500 25px Pretendard, -apple-system, sans-serif';
    ctx.fillText(opts.detailLine.slice(0, 42), 88, 388);
    ctx.fillText(opts.subLine.slice(0, 46), 88, 430);

    // Footer divider & attribution
    ctx.strokeStyle = '#E5DFD3';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(88, 468);
    ctx.lineTo(w - 88, 468);
    ctx.stroke();

    ctx.fillStyle = '#6E746F';
    ctx.font = '500 20px Pretendard, -apple-system, sans-serif';
    ctx.fillText(`출처: 질병관리청 2017 성장도표 × GenRank.com (${opts.weekLabel})`, 88, 504);

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'growth-clock-share.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch {
    return false;
  }
}

export function InsightBanner({
  category,
  results,
  selectedResult,
  child,
  kdca,
  measurementWeek,
  isLive = false,
  onJumpToBetterValue,
  onNotify,
}: InsightBannerProps) {
  const [scenario, setScenario] = useState<PctScenario>('p90');
  const [usedRatioPct, setUsedRatioPct] = useState<number>(50);
  const [copied, setCopied] = useState(false);

  const myHeightPct = useMemo(
    () => estimatePercentile(kdca.heightCm[child.sex], child.ageMonths, child.heightCm),
    [kdca, child]
  );
  const myWeightPct = useMemo(
    () => estimatePercentile(kdca.weightKg[child.sex], child.ageMonths, child.weightKg),
    [kdca, child]
  );

  // Top AI-ranked registered items for percentile speed reversal comparison
  const topAiRegistered = useMemo(() => {
    const active = results.filter(
      (r) => r.spec.specStatus === 'registered' && r.remainingMonths !== null && r.remainingMonths > 0
    );
    const ranked = [...active]
      .filter((r) => r.item.rank !== null)
      .sort((a, b) => (a.item.rank ?? 999) - (b.item.rank ?? 999));
    return (ranked.length >= 2 ? ranked : active).slice(0, 4);
  }, [results]);

  const scenarioComparisons = useMemo(() => {
    const targetPct = scenario === 'p10' ? 10 : scenario === 'p90' ? 90 : null;
    return topAiRegistered.map((base) => {
      const targetEval = evaluateAtPercentile(base, child, kdca, targetPct);
      const baseRem = base.remainingMonths ?? 0;
      const targetRem = targetEval.remainingMonths ?? 0;
      const diffMonths = Math.round((targetRem - baseRem) * 10) / 10;
      const dailyDiff =
        base.dailyCostKrw !== null && targetEval.dailyCostKrw !== null
          ? targetEval.dailyCostKrw - base.dailyCostKrw
          : null;
      return { base, targetEval, diffMonths, dailyDiff };
    });
  }, [topAiRegistered, scenario, child, kdca]);

  const maxMonthsBar = useMemo(() => {
    let max = 12;
    for (const c of scenarioComparisons) {
      max = Math.max(max, c.base.remainingMonths ?? 0, c.targetEval.remainingMonths ?? 0);
    }
    return max;
  }, [scenarioComparisons]);

  // Concrete dynamic headline showing max percentile gap across top AI items
  const discoveryOneHeadline = useMemo(() => {
    if (scenarioComparisons.length === 0) return '같은 AI 추천 제품인데 체급별 졸업 시점 비교';
    if (scenario === 'mine') {
      const priced = scenarioComparisons.filter((c) => c.base.dailyCostKrw !== null);
      if (priced.length >= 2) {
        const sorted = [...priced].sort(
          (a, b) => (b.base.dailyCostKrw ?? 0) - (a.base.dailyCostKrw ?? 0)
        );
        const hi = sorted[0].base;
        const lo = sorted[sorted.length - 1].base;
        const ratio = (hi.dailyCostKrw! / lo.dailyCostKrw!).toFixed(1);
        return `AI 상위권 하루 비용 최대 ${ratio}배 차이 (${hi.spec.name.split(' (')[0]} ${formatKrw(hi.dailyCostKrw!)} vs ${lo.spec.name.split(' (')[0]} ${formatKrw(lo.dailyCostKrw!)})`;
      }
    }
    const biggest = [...scenarioComparisons].sort(
      (a, b) => Math.abs(b.diffMonths) - Math.abs(a.diffMonths)
    )[0];
    if (biggest && biggest.diffMonths !== 0) {
      const name = biggest.base.spec.name.split(' (')[0];
      const pctLabel = scenario === 'p10' ? '작은 아이(10%)' : '큰 아이(90%)';
      const dir = biggest.diffMonths < 0 ? '빨리' : '오래';
      return `${pctLabel}는 ${name} 졸업이 ${Math.abs(biggest.diffMonths).toFixed(1)}개월 더 ${dir} 와요`;
    }
    return '같은 AI 추천 제품인데 체급별 졸업 시점 비교';
  }, [scenarioComparisons, scenario]);

  // Biggest AI rank vs actual daily-cost value rank reversal (computed dynamically)
  const topReversal = useMemo(() => {
    const candidates = results.filter(
      (r) =>
        r.item.rank !== null &&
        r.valueRank !== null &&
        r.rankDelta !== null &&
        r.rankDelta > 0 &&
        r.dailyCostKrw !== null
    );
    if (candidates.length === 0) return null;
    return [...candidates].sort((a, b) => (b.rankDelta ?? 0) - (a.rankDelta ?? 0))[0];
  }, [results]);

  // Break-even D-Day target product (selected priced registered item, or fallback top priced AI item)
  const breakEvenTarget = useMemo(() => {
    if (
      selectedResult &&
      selectedResult.spec.specStatus === 'registered' &&
      selectedResult.spec.priceKrw > 0 &&
      selectedResult.remainingMonths !== null &&
      selectedResult.remainingMonths > 0
    ) {
      return selectedResult;
    }
    return (
      topAiRegistered.find((r) => r.spec.priceKrw > 0 && r.remainingMonths !== null && r.remainingMonths > 0) ??
      null
    );
  }, [selectedResult, topAiRegistered]);

  const breakEvenCalc = useMemo(() => {
    if (!breakEvenTarget || breakEvenTarget.remainingMonths === null) return null;
    const price = breakEvenTarget.spec.priceKrw;
    const ratio = usedRatioPct / 100;
    const usedPrice = Math.round(price * ratio);
    const fullMonthsP50 = estimateFullLifespanMonthsP50(breakEvenTarget, child, kdca);
    const breakEvenMonths = Math.round(fullMonthsP50 * (1 - ratio) * 10) / 10;
    const remaining = breakEvenTarget.remainingMonths;
    const favorNew = remaining >= breakEvenMonths;
    const breakEvenDate = addMonthsToDate(breakEvenMonths);
    const newDaily = Math.round(price / Math.max(15, remaining * 30.4375));
    const usedDaily = Math.round(usedPrice / Math.max(15, remaining * 30.4375));

    return {
      price,
      usedPrice,
      fullMonthsP50,
      breakEvenMonths,
      remaining,
      favorNew,
      breakEvenDate,
      newDaily,
      usedDaily,
    };
  }, [breakEvenTarget, usedRatioPct, child, kdca]);

  const shareText = useMemo(() => {
    if (!breakEvenTarget || !breakEvenCalc) return '';
    const verdict = breakEvenCalc.favorNew
      ? `신품 유리 (${breakEvenCalc.remaining.toFixed(1)}개월 남음 ≥ 손익분기 ${breakEvenCalc.breakEvenMonths.toFixed(1)}개월)`
      : `중고 유리 (${breakEvenCalc.remaining.toFixed(1)}개월 남음 < 손익분기 ${breakEvenCalc.breakEvenMonths.toFixed(1)}개월)`;
    return [
      `[반전 데이터 발견] ${breakEvenTarget.spec.name}`,
      `• 신품 정가 ${formatKrw(breakEvenCalc.price)} vs 가정 중고(${usedRatioPct}%) ${formatKrw(breakEvenCalc.usedPrice)}`,
      `• 결론: ${verdict}`,
      `• 하루 비용: 신품 ${formatKrw(breakEvenCalc.newDaily)} vs 중고 ${formatKrw(breakEvenCalc.usedDaily)}`,
      `• 기준: ${child.sex === 'male' ? '남아' : '여아'} ${Math.round(child.ageMonths)}개월 · ${child.heightCm}cm · ${child.weightKg}kg`,
      `• 출처: 질병관리청 2017 성장도표 × GenRank (${measurementWeek})`,
    ].join('\n');
  }, [breakEvenTarget, breakEvenCalc, usedRatioPct, child, measurementWeek]);

  const handleShareText = async () => {
    if (!shareText) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: '몇 달 더 쓰나요? 반전 발견', text: shareText });
        return;
      } catch {
        // Fallback to clipboard copy if user cancels or share unavailable
      }
    }
    const ok = await copyTextSafely(shareText);
    if (ok) {
      setCopied(true);
      onNotify('반전 데이터 발견 요약을 복사했습니다.');
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      onNotify('복사에 실패했습니다. 브라우저 권한을 확인해 주세요.');
    }
  };

  const handleShareImage = async () => {
    if (!breakEvenTarget || !breakEvenCalc) return;
    const verdict = breakEvenCalc.favorNew
      ? `${breakEvenCalc.breakEvenMonths.toFixed(1)}개월+ · 신품 구매 유리`
      : `${breakEvenCalc.breakEvenMonths.toFixed(1)}개월 미만 · 중고 구매 유리`;
    const ok = await downloadShareCardPng({
      title: `신품 vs 중고(가정 ${usedRatioPct}%) 손익분기 D-Day`,
      productName: breakEvenTarget.spec.name,
      verdict,
      detailLine: `우리 아이 남은 기간 ${breakEvenCalc.remaining.toFixed(1)}개월 · 손익분기 ${formatShortDate(breakEvenCalc.breakEvenDate)}`,
      subLine: `하루 비용: 신품 ${formatKrw(breakEvenCalc.newDaily)} / 중고 ${formatKrw(breakEvenCalc.usedDaily)}`,
      weekLabel: measurementWeek,
    });
    onNotify(ok ? '공유용 PNG 이미지를 저장했습니다.' : '이미지 생성에 실패했습니다.');
  };

  if (topAiRegistered.length === 0) return null;

  return (
    <section
      aria-label="반전 데이터 발견"
      className="space-y-3"
    >
      {/* Discovery 1: Percentile graduation speed reversal + 3-source data fusion */}
      <div className="paper-card p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-semibold text-[#1B4332] break-keep">
              3종 공식 데이터 교차 결합 · 질병관리청 2017 성장도표 × 제조사 한도 × GenRank AI 주간 순위
            </p>
            <h2 className="text-sm sm:text-base font-bold text-[#1F2421] tracking-tight break-keep leading-[1.45] tabular-nums">
              {discoveryOneHeadline}
            </h2>
            {topReversal && (
              <button
                type="button"
                onClick={() => onJumpToBetterValue(topReversal.item.slug)}
                className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-md bg-[#EBF3EE] border border-[#1B4332]/25 text-xs font-semibold text-[#1B4332] hover:bg-[#DFECE4] tabular-nums text-left cursor-pointer"
              >
                <span className="whitespace-nowrap">
                  AI #{topReversal.item.rank} → 실제 가성비 #{topReversal.valueRank}위 (↑{topReversal.rankDelta})
                </span>
                <span className="text-[#1F2421] font-medium truncate max-w-[200px]">
                  {topReversal.spec.name.split(' (')[0]}
                </span>
              </button>
            )}
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 bg-[#F4EFE6] rounded-lg shrink-0 self-start"
            role="group"
            aria-label="성장 백분위 비교 토글"
          >
            {([
              { id: 'p10', label: '작은 아이 10%' },
              { id: 'mine', label: `우리 아이 ${Math.round((myHeightPct + myWeightPct) / 2)}%` },
              { id: 'p90', label: '큰 아이 90%' },
            ] as Array<{ id: PctScenario; label: string }>).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={scenario === opt.id}
                onClick={() => setScenario(opt.id)}
                className={`min-h-[44px] sm:min-h-[36px] px-2.5 text-[11px] sm:text-xs font-semibold rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                  scenario === opt.id
                    ? 'bg-[#FFFFFF] text-[#1B4332] border border-[#E5DFD3]'
                    : 'text-[#545B56] hover:text-[#1F2421]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          {scenarioComparisons.map(({ base, targetEval, diffMonths, dailyDiff }) => {
            const baseRem = Math.max(0, base.remainingMonths ?? 0);
            const targetRem = Math.max(0, targetEval.remainingMonths ?? 0);
            const baseW = Math.min(100, Math.round((baseRem / maxMonthsBar) * 100));
            const targetW = Math.min(100, Math.round((targetRem / maxMonthsBar) * 100));
            const faster = diffMonths < 0;

            return (
              <button
                key={base.item.slug}
                type="button"
                onClick={() => onJumpToBetterValue(base.item.slug)}
                className="w-full text-left py-2 border-b border-[#EFEAE0] last:border-b-0 hover:bg-[#FBF8F3] rounded-md px-1 -mx-1 transition-colors cursor-pointer"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs tabular-nums">
                  <span className="font-semibold text-[#1F2421] truncate max-w-[65%]">
                    {base.item.rank !== null ? `AI #${base.item.rank} · ` : ''}
                    {base.spec.name.split(' (')[0]}
                  </span>
                  <span className="font-bold text-[#1F2421] whitespace-nowrap">
                    {targetRem > 0 ? `${targetRem.toFixed(1)}개월` : '한도 초과'}
                    {scenario !== 'mine' && diffMonths !== 0 && (
                      <span
                        className={`ml-1.5 font-semibold ${
                          faster ? 'text-[#C85A32]' : 'text-[#2D6A4F]'
                        }`}
                      >
                        ({diffMonths > 0 ? `+${diffMonths}` : diffMonths}개월)
                      </span>
                    )}
                  </span>
                </div>

                <div className="mt-1.5 space-y-1">
                  {/* Comparison bar */}
                  <div className="h-2.5 w-full rounded bg-[#F4EFE6] overflow-hidden relative">
                    <div
                      className="h-full rounded transition-all duration-200"
                      style={{
                        width: `${Math.max(4, baseW)}%`,
                        backgroundColor: 'rgba(138, 128, 108, 0.3)',
                      }}
                    />
                    <div
                      className="h-full rounded absolute top-0 left-0 transition-all duration-200"
                      style={{
                        width: `${Math.max(targetRem > 0 ? 4 : 0, targetW)}%`,
                        backgroundColor:
                          scenario === 'mine'
                            ? '#1B4332'
                            : faster
                              ? '#C85A32'
                              : '#2D6A4F',
                      }}
                    />
                  </div>
                </div>

                <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#545B56] tabular-nums">
                  <span>
                    우리 아이 {baseRem.toFixed(1)}개월
                    {base.dailyCostKrw !== null ? ` (${formatKrw(base.dailyCostKrw)}/일)` : ''}
                  </span>
                  {scenario !== 'mine' && targetEval.dailyCostKrw !== null && (
                    <span className={dailyDiff && dailyDiff > 0 ? 'text-[#9B2C2C] font-medium' : 'text-[#2D6A4F] font-medium'}>
                      하루 {formatKrw(targetEval.dailyCostKrw)}
                      {dailyDiff !== null && dailyDiff !== 0
                        ? ` (${dailyDiff > 0 ? `+${formatKrw(dailyDiff)}` : formatKrw(dailyDiff)})`
                        : ''}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#545B56] tabular-nums">
          <span>
            {isLive ? `GenRank v2 라이브 (${measurementWeek})` : `측정 주 ${measurementWeek}`} · 질병관리청 곡선 계산
          </span>
          <a
            href={resolveGenRankUrl(category.slug, category.genrankUrl)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-[28px] font-medium text-[#1B4332] hover:underline"
          >
            <span>GenRank {category.label}</span>
            <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
          </a>
        </div>
      </div>

      {/* Discovery 2: New vs Used break-even D-Day slider */}
      {breakEvenTarget && breakEvenCalc && (
        <div className="paper-card p-4 sm:p-5 space-y-3.5">
          <div className="space-y-0.5">
            <p className="text-[11px] font-semibold text-[#1B4332]">반전 발견 02</p>
            <h2 className="text-sm sm:text-base font-bold text-[#1F2421] tracking-tight break-keep">
              신품 구매 vs 당근 중고 손익분기 D-Day
            </h2>
            <p className="text-xs text-[#545B56] truncate">
              기준 제품: {breakEvenTarget.spec.name} (정가 {formatKrw(breakEvenCalc.price)})
            </p>
          </div>

          {/* Crisp verdict line */}
          <div
            className={`rounded-lg px-3.5 py-3 border ${
              breakEvenCalc.favorNew
                ? 'bg-[#EBF3EE] border-[#1B4332]/25 text-[#1B4332]'
                : 'bg-[#FAF0EC] border-[#E5B8A5] text-[#9B2C2C]'
            }`}
          >
            <p className="text-sm sm:text-[15px] font-bold tabular-nums break-keep leading-snug">
              {breakEvenCalc.breakEvenMonths.toFixed(1)}개월 이상 쓸 거면 신품, 미만이면 중고 이득
            </p>
            <p className="mt-1 text-xs text-[#1F2421] tabular-nums break-keep">
              우리 아이 남은 기간 <strong>{breakEvenCalc.remaining.toFixed(1)}개월</strong> →{' '}
              <strong>{breakEvenCalc.favorNew ? '신품 구매 유리' : '당근 중고 유리'}</strong>
              <span className="mx-1.5 text-[#C9BFA9]">·</span>
              손익분기 {formatShortDate(breakEvenCalc.breakEvenDate)}
            </p>
          </div>

          {/* Adjustable ratio slider (user-controlled assumption, never fabricated) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs tabular-nums">
              <label htmlFor="used-ratio-slider" className="font-medium text-[#1F2421]">
                가정 중고 시세 비율 (직접 조정)
              </label>
              <span className="font-bold text-[#1B4332]">
                {usedRatioPct}% · 약 {formatKrw(breakEvenCalc.usedPrice)}
              </span>
            </div>
            <input
              id="used-ratio-slider"
              type="range"
              min={30}
              max={80}
              step={5}
              value={usedRatioPct}
              onChange={(e) => setUsedRatioPct(Number(e.target.value))}
              className="ruler-slider"
            />
            <div className="flex items-center justify-between text-[11px] text-[#6E746F] tabular-nums">
              <span>30% (저렴한 중고)</span>
              <span>신품 {formatKrw(breakEvenCalc.newDaily)}/일 vs 중고 {formatKrw(breakEvenCalc.usedDaily)}/일</span>
              <span>80% (고가 중고)</span>
            </div>
          </div>

          <p className="text-[11px] text-[#6E746F] tabular-nums leading-relaxed break-keep">
            산식: P50 전체 수명({breakEvenCalc.fullMonthsP50.toFixed(1)}개월) × (1 − 가정 중고 비율 {usedRatioPct}%). 실제 중고가는 상태·연식에 따라 직접 확인해 슬라이더를 맞춰 보세요.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleShareText()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-lg bg-[#1B4332] hover:bg-[#143326] text-[#FFFFFF] text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5" strokeWidth={2} />
              ) : (
                <Share2 className="w-3.5 h-3.5" strokeWidth={1.7} />
              )}
              <span>{copied ? '복사됨' : '텍스트로 공유'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShareImage()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-lg bg-[#FBF8F3] border border-[#D2C9B8] hover:bg-[#F4EFE6] text-[#1F2421] text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" strokeWidth={1.7} />
              <span>이미지로 저장</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
