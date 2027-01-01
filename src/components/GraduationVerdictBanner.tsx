// 역할: 종이 줄자·캘린더 콘셉트 졸업 결론 히어로 카드, P15/P50/P85 시나리오 비교 및 즉시 행동 3버튼(졸업 카드 만들기·당근 글 복사·.ics 알림 저장) 컴포넌트
import { ArrowUpRight, CalendarPlus, Check, Copy, ImagePlus } from 'lucide-react';
import { formatKrw } from '../lib/growth';
import { resolveGenRankUrl } from '../lib/genrankLinks';
import type { ChildProfile, KdcaGrowthDataset, ProductGraduationResult } from '../types';
import { GrowthScenarioStrip } from './GrowthScenarioStrip';

interface GraduationVerdictBannerProps {
  result: ProductGraduationResult | null;
  productOptions: ProductGraduationResult[];
  child: ChildProfile;
  kdca: KdcaGrowthDataset;
  onSelectProduct: (slug: string) => void;
  measurementWeekLabel: string;
  categoryGenrankUrl: string;
  onCopyCarrotDraft: (result: ProductGraduationResult) => void;
  onDownloadIcs: (result: ProductGraduationResult) => void;
  onOpenShareCard: () => void;
  carrotCopied?: boolean;
}

function formatCalendarStamp(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}.${m}`;
}

interface RulerMetric {
  unit: string;
  label: string;
  min: number;
  max: number;
  current: number;
  limit: number;
  majorStep: number;
  minorStep: number;
}

function computeRulerMetric(result: ProductGraduationResult, child: ChildProfile): RulerMetric | null {
  const { spec, limitingFactor } = result;
  if (spec.specStatus !== 'registered') return null;

  if (limitingFactor === 'height' && spec.maxHeightCm) {
    const limit = spec.maxHeightCm;
    const current = child.heightCm;
    const min = Math.max(45, Math.floor((Math.min(current, limit) - 10) / 10) * 10);
    const max = Math.ceil((Math.max(current, limit) + 4) / 5) * 5;
    const span = Math.max(10, max - min);
    return {
      unit: 'cm',
      label: '신장 눈금자',
      min,
      max,
      current,
      limit,
      majorStep: span > 45 ? 10 : 5,
      minorStep: 1,
    };
  }

  if (limitingFactor === 'weight' && spec.maxWeightKg) {
    const limit = spec.maxWeightKg;
    const current = child.weightKg;
    const min = Math.max(2, Math.floor(Math.min(current, limit) - 3));
    const max = Math.ceil(Math.max(current, limit) + 2);
    const span = Math.max(6, max - min);
    return {
      unit: 'kg',
      label: '체중 눈금자',
      min,
      max,
      current,
      limit,
      majorStep: span > 18 ? 5 : span > 10 ? 2 : 1,
      minorStep: span > 20 ? 1 : 0.5,
    };
  }

  if (limitingFactor === 'age' && spec.maxMonths) {
    const limit = spec.maxMonths;
    const current = Math.round(child.ageMonths);
    const min = Math.max(0, Math.floor((Math.min(current, limit) - 6) / 6) * 6);
    const max = Math.ceil((Math.max(current, limit) + 6) / 6) * 6;
    const span = Math.max(12, max - min);
    return {
      unit: '개월',
      label: '월령 눈금자',
      min,
      max,
      current,
      limit,
      majorStep: span > 36 ? 12 : 6,
      minorStep: span > 36 ? 3 : 1,
    };
  }

  return null;
}

function GrowthRulerSvg({
  metric,
  isExpired,
  isSoon,
}: {
  metric: RulerMetric;
  isExpired: boolean;
  isSoon: boolean;
}) {
  const width = 320;
  const height = 66;
  const padX = 14;
  const trackW = width - padX * 2;
  const baselineY = 34;

  const span = Math.max(0.1, metric.max - metric.min);
  const toX = (val: number) =>
    padX + Math.max(0, Math.min(1, (val - metric.min) / span)) * trackW;

  const currentX = toX(metric.current);
  const limitX = toX(metric.limit);
  const barStartX = Math.min(currentX, limitX);
  const barWidth = Math.max(2, Math.abs(limitX - currentX));

  const accent = isExpired ? '#9B2C2C' : isSoon ? '#C85A32' : '#1B4332';
  const fillSoft = isExpired ? 'rgba(155,44,44,0.16)' : isSoon ? 'rgba(200,90,50,0.18)' : 'rgba(27,67,50,0.14)';

  const ticks: Array<{ val: number; major: boolean }> = [];
  const countGuard = Math.ceil(span / metric.minorStep);
  if (countGuard <= 120) {
    for (let i = 0; i <= countGuard; i++) {
      const val = Math.round((metric.min + i * metric.minorStep) * 10) / 10;
      if (val > metric.max + 0.001) break;
      const major =
        Math.abs((val - metric.min) % metric.majorStep) < 0.05 ||
        Math.abs(metric.majorStep - ((val - metric.min) % metric.majorStep)) < 0.05;
      ticks.push({ val, major });
    }
  } else {
    const step = metric.majorStep;
    for (let val = metric.min; val <= metric.max + 0.001; val += step) {
      ticks.push({ val: Math.round(val * 10) / 10, major: true });
    }
  }

  const remaining = Math.round((metric.limit - metric.current) * 10) / 10;

  // Keep top labels safely inside SVG viewBox
  const currLabelAnchor = currentX < 52 ? 'start' : currentX > width - 52 ? 'end' : 'middle';
  const limLabelAnchor = limitX > width - 58 ? 'end' : limitX < 58 ? 'start' : 'middle';
  const labelsTooClose = Math.abs(limitX - currentX) < 76;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px] text-[#545B56] tabular-nums">
        <span>{metric.label}</span>
        <span className="font-semibold" style={{ color: accent }}>
          {remaining > 0 ? `한도까지 ${remaining}${metric.unit} 여유` : `${Math.abs(remaining)}${metric.unit} 초과`}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[66px] block rounded-lg bg-[#FBF8F3] border border-[#E5DFD3]"
        role="img"
        aria-label={`${metric.label}: 현재 ${metric.current}${metric.unit}, 공식 한도 ${metric.limit}${metric.unit}`}
      >
        {/* Remaining usable span highlight */}
        <rect
          x={barStartX}
          y={baselineY - 8}
          width={barWidth}
          height={8}
          rx={2}
          fill={fillSoft}
        />

        {/* Elapsed span line */}
        <line
          x1={padX}
          y1={baselineY}
          x2={currentX}
          y2={baselineY}
          stroke={accent}
          strokeWidth={2.5}
          strokeLinecap="round"
        />

        {/* Ruler baseline */}
        <line
          x1={padX}
          y1={baselineY}
          x2={width - padX}
          y2={baselineY}
          stroke="#C9BFA9"
          strokeWidth={1}
        />

        {/* Fine 1cm / 1kg ticks */}
        {ticks.map((t, idx) => {
          const x = toX(t.val);
          return (
            <g key={`${t.val}-${idx}`}>
              <line
                x1={x}
                y1={baselineY}
                x2={x}
                y2={baselineY + (t.major ? 10 : 5)}
                stroke={t.major ? '#8A806C' : '#C9BFA9'}
                strokeWidth={t.major ? 1.1 : 0.75}
              />
              {t.major && (
                <text
                  x={x}
                  y={baselineY + 22}
                  textAnchor="middle"
                  fontSize="9.5"
                  fill="#6E746F"
                  className="tabular-nums"
                >
                  {t.val}
                </text>
              )}
            </g>
          );
        })}

        {/* Current child marker */}
        <line
          x1={currentX}
          y1={baselineY - 14}
          x2={currentX}
          y2={baselineY + 4}
          stroke={accent}
          strokeWidth={2}
        />
        <circle cx={currentX} cy={baselineY - 14} r={3.5} fill={accent} />

        {/* Limit marker */}
        <line
          x1={limitX}
          y1={baselineY - 16}
          x2={limitX}
          y2={baselineY + 10}
          stroke="#9B2C2C"
          strokeWidth={1.6}
          strokeDasharray="2.5 2"
        />

        {/* Callout labels */}
        <text
          x={currentX}
          y={labelsTooClose ? 11 : 13}
          textAnchor={labelsTooClose ? 'start' : currLabelAnchor}
          dx={labelsTooClose && currentX > width / 2 ? -60 : 0}
          fontSize="10"
          fontWeight="700"
          fill={accent}
          className="tabular-nums"
        >
          현재 {metric.current}{metric.unit}
        </text>
        <text
          x={limitX}
          y={13}
          textAnchor={limLabelAnchor}
          fontSize="10"
          fontWeight="700"
          fill="#9B2C2C"
          className="tabular-nums"
        >
          한도 {metric.limit}{metric.unit}
        </text>
      </svg>
    </div>
  );
}

export function GraduationVerdictBanner({
  result,
  productOptions,
  child,
  kdca,
  onSelectProduct,
  measurementWeekLabel,
  categoryGenrankUrl,
  onCopyCarrotDraft,
  onDownloadIcs,
  onOpenShareCard,
  carrotCopied = false,
}: GraduationVerdictBannerProps) {
  if (!result) return null;

  const isRegistered = result.spec.specStatus === 'registered';
  const isExpired = result.status === 'expired';
  const isSoon = result.status === 'soon';
  const isClothingSize = result.spec.categoryKey === 'products-baby-clothing';

  const numberColor = isExpired
    ? 'text-[#9B2C2C]'
    : isSoon
      ? 'text-[#C85A32]'
      : isRegistered
        ? 'text-[#1B4332]'
        : 'text-[#545B56]';

  const rulerMetric = computeRulerMetric(result, child);

  const calendarStamp =
    result.graduationDate && result.remainingMonths !== null && result.remainingMonths > 0
      ? formatCalendarStamp(result.graduationDate)
      : null;

  const dDayRemaining =
    isRegistered && result.remainingMonths !== null && result.remainingMonths > 0
      ? Math.max(1, Math.round(result.remainingMonths * 30.4375))
      : null;

  return (
    <section
      id="graduation-verdict-anchor"
      aria-label="선택 제품 졸업 시계"
      className="scroll-mt-16 paper-card ruler-edge-top px-4 pt-4 pb-3.5 sm:px-6 sm:pt-5 sm:pb-5 space-y-3 sm:space-y-3.5"
    >
      {/* Top row: quiet kicker + compact selector */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-xs text-[#545B56] tabular-nums min-w-0">
          <span className="font-semibold text-[#1B4332] whitespace-nowrap">
            {isClothingSize ? '표준 호수 졸업 시계' : '졸업 시계'}
          </span>
          {result.item.rank !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">AI #{result.item.rank}</span>
            </>
          )}
          {result.item.rank !== null && result.valueRank !== null && result.rankDelta !== null && result.rankDelta > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-[#2D6A4F] whitespace-nowrap">
                가성비 #{result.valueRank} (↑{result.rankDelta})
              </span>
            </>
          )}
          {isSoon && dDayRemaining !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-[#C85A32] whitespace-nowrap">D-{dDayRemaining}</span>
            </>
          )}
        </div>

        {productOptions.length > 0 && (
          <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto">
            <label htmlFor="quick-product-select" className="text-xs text-[#545B56] whitespace-nowrap shrink-0">
              {isClothingSize ? '호수' : '제품'}
            </label>
            <select
              id="quick-product-select"
              value={result.item.slug}
              onChange={(e) => onSelectProduct(e.target.value)}
              className="min-h-[44px] min-w-0 flex-1 sm:flex-none max-w-full sm:max-w-[280px] px-2.5 bg-[#FBF8F3] border border-[#D2C9B8] rounded-lg text-xs sm:text-sm font-medium text-[#1F2421] truncate cursor-pointer"
            >
              {productOptions.map((opt) => (
                <option key={opt.item.slug} value={opt.item.slug}>
                  {isClothingSize
                    ? opt.spec.name
                    : opt.item.rank !== null
                      ? `${opt.spec.name} (AI #${opt.item.rank})`
                      : `${opt.spec.name} (공식 스펙)`}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Main editorial centerpiece: oversized remaining months + paper calendar stamp */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <h1 className="text-base sm:text-lg font-bold text-[#1F2421] tracking-tight break-keep leading-snug">
            {result.spec.name}
          </h1>

          {!isRegistered ? (
            <p className="text-2xl sm:text-3xl font-bold text-[#545B56] tracking-tight">
              공식 한도 미등록
            </p>
          ) : isExpired ? (
            <p className="text-2xl sm:text-3xl font-bold text-[#9B2C2C] tracking-tight">
              {isClothingSize ? '이미 졸업 · 윗 호수 권장' : '사용 한도 초과'}
            </p>
          ) : (
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span className={`text-[clamp(2.5rem,9vw,3.6rem)] font-bold leading-none tracking-[-0.03em] ${numberColor}`}>
                {result.remainingMonths?.toFixed(1)}
              </span>
              <span className="text-sm sm:text-base font-semibold text-[#545B56]">개월 남음</span>
            </div>
          )}
        </div>

        {/* Minimal paper calendar stamp */}
        {calendarStamp && (
          <div className="shrink-0 text-right tabular-nums pl-3 border-l border-[#E5DFD3]">
            <p className="text-[11px] text-[#6E746F]">졸업 예정</p>
            <p className="text-xl sm:text-2xl font-bold text-[#1F2421] leading-tight tracking-tight">
              {calendarStamp}
            </p>
          </div>
        )}
      </div>

      {/* One-line actual cost & limiting bottleneck metadata */}
      <p className="text-xs sm:text-sm text-[#545B56] tabular-nums break-keep">
        {isClothingSize ? (
          <>
            <span>{result.limitingDetail}</span>
            <span className="mx-1.5 text-[#C9BFA9]">·</span>
            <span>KS K 0051 기준</span>
          </>
        ) : (
          <>
            <strong className="font-semibold text-[#1F2421]">
              {result.dailyCostKrw !== null
                ? `하루 ${formatKrw(result.dailyCostKrw)}`
                : '하루 비용 산출 불가'}
            </strong>
            <span className="mx-1.5 text-[#C9BFA9]">·</span>
            <span>{result.limitingDetail}</span>
          </>
        )}
      </p>

      {/* Signature Growth Ruler SVG */}
      {rulerMetric && (
        <GrowthRulerSvg metric={rulerMetric} isExpired={isExpired} isSoon={isSoon} />
      )}

      {/* P15 / P50 / P85 Growth Speed 3-Scenario Comparison (always visible, no tab switching) */}
      <GrowthScenarioStrip result={result} child={child} kdca={kdca} variant="compact" />

      {/* Instant 3-button horizontal row (>=44px touch targets, 1 line even at 360px) */}
      <div className="grid grid-cols-[1.18fr_0.96fr_1fr] gap-1.5 sm:gap-2 pt-0.5">
        <button
          type="button"
          onClick={onOpenShareCard}
          className="inline-flex items-center justify-center gap-1 sm:gap-1.5 min-h-[44px] px-1.5 sm:px-3 rounded-lg bg-[#1B4332] hover:bg-[#143326] text-[#FFFFFF] text-xs sm:text-sm font-semibold tracking-tight whitespace-nowrap transition-colors cursor-pointer"
        >
          <ImagePlus className="hidden sm:block w-4 h-4 shrink-0" strokeWidth={1.8} />
          <span>졸업 카드 만들기</span>
        </button>

        <button
          type="button"
          onClick={() => onCopyCarrotDraft(result)}
          className="inline-flex items-center justify-center gap-1 sm:gap-1.5 min-h-[44px] px-1.5 sm:px-2.5 rounded-lg bg-[#FFFFFF] border border-[#D2C9B8] hover:bg-[#F4EFE6] text-[#1F2421] text-xs sm:text-sm font-semibold tracking-tight whitespace-nowrap transition-colors cursor-pointer"
        >
          {carrotCopied ? (
            <Check className="hidden sm:block w-4 h-4 shrink-0 text-[#1B4332]" strokeWidth={2} />
          ) : (
            <Copy className="hidden sm:block w-4 h-4 shrink-0" strokeWidth={1.7} />
          )}
          <span>{carrotCopied ? '복사됨' : '당근 글 복사'}</span>
        </button>

        <button
          type="button"
          disabled={!isRegistered || result.remainingMonths === null || result.remainingMonths <= 0}
          onClick={() => onDownloadIcs(result)}
          className="inline-flex items-center justify-center gap-1 sm:gap-1.5 min-h-[44px] px-1.5 sm:px-2.5 rounded-lg bg-[#FBF8F3] border border-[#D2C9B8] hover:bg-[#F4EFE6] disabled:opacity-50 disabled:cursor-not-allowed text-[#1B4332] text-xs sm:text-sm font-semibold tracking-tight whitespace-nowrap transition-colors cursor-pointer"
        >
          <CalendarPlus className="hidden sm:block w-4 h-4 shrink-0" strokeWidth={1.7} />
          <span>.ics 알림 저장</span>
        </button>
      </div>

      {/* Quiet unboxed GenRank attribution footer */}
      <div className="paper-divider pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#545B56] tabular-nums">
        <a
          href={resolveGenRankUrl(result.spec.categoryKey, result.item.genrankUrl || categoryGenrankUrl)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-[28px] text-[#1B4332] font-medium hover:underline break-keep"
        >
          <span>
            {isClothingSize
              ? `GenRank 의류 출처 (${measurementWeekLabel})`
              : result.item.rank !== null
                ? `GenRank 출처 · AI #${result.item.rank}${result.item.aiScore > 0 ? ` (${result.item.aiScore.toFixed(1)}점)` : ''} · ${measurementWeekLabel}`
                : `GenRank 카테고리 (${measurementWeekLabel})`}
          </span>
          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
        </a>
        {result.spec.priceKrw > 0 && (
          <span className="text-[#545B56] whitespace-nowrap">정가 {formatKrw(result.spec.priceKrw)}</span>
        )}
      </div>
    </section>
  );
}
