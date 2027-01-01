// 역할: 질병관리청 2017 성장도표 기반 성장 속도 3시나리오(P15 느림 / P50 평균 / P85 빠름) 졸업 연월·남은 개월·원/일·P50 대비 차이 비교 컴포넌트
import { useMemo } from 'react';
import { evaluateGrowthScenarios, formatKrw } from '../lib/growth';
import type { ChildProfile, KdcaGrowthDataset, ProductGraduationResult } from '../types';

interface GrowthScenarioStripProps {
  result: ProductGraduationResult;
  child: ChildProfile;
  kdca: KdcaGrowthDataset;
  variant?: 'compact' | 'detailed';
}

export function GrowthScenarioStrip({
  result,
  child,
  kdca,
  variant = 'compact',
}: GrowthScenarioStripProps) {
  const scenarios = useMemo(
    () => evaluateGrowthScenarios(result, child, kdca),
    [result, child, kdca]
  );

  if (!scenarios) return null;

  const isClothing = result.spec.categoryKey === 'products-baby-clothing';
  const isDetailed = variant === 'detailed';

  return (
    <div
      className={
        isDetailed
          ? 'paper-card p-4 sm:p-5 space-y-3'
          : 'pt-2.5 border-t border-[#EFEAE0] space-y-2'
      }
      aria-label="성장 속도 3시나리오 비교 (P15 느림 / P50 평균 / P85 빠름)"
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs text-[#545B56]">
        <span className={isDetailed ? 'text-sm font-bold text-[#1F2421]' : 'font-semibold text-[#1F2421]'}>
          성장 속도 3시나리오 비교
        </span>
        <span className="text-xs text-[#545B56] tabular-nums whitespace-nowrap">
          P50 평균 대비 차이
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
        {scenarios.map((s) => {
          const isBase = s.isBaseline;
          const isReached = s.remainingMonths !== null && s.remainingMonths <= 0;
          const monthDeltaText =
            isBase
              ? '평균 기준'
              : s.deltaMonthsVsP50 !== null
                ? s.deltaMonthsVsP50 === 0
                  ? '0개월'
                  : `${s.deltaMonthsVsP50 > 0 ? '+' : ''}${s.deltaMonthsVsP50.toFixed(1)}개월`
                : '동일';
          const costDeltaText =
            !isClothing && !isBase && s.deltaDailyCostVsP50 !== null
              ? s.deltaDailyCostVsP50 === 0
                ? '0원/일'
                : `${s.deltaDailyCostVsP50 > 0 ? '+' : ''}${s.deltaDailyCostVsP50.toLocaleString('ko-KR')}원/일`
              : null;

          return (
            <div
              key={s.percentile}
              className={`rounded-lg border px-1.5 py-2 sm:px-3 sm:py-2.5 min-w-0 tabular-nums ${
                isBase
                  ? 'bg-[#EBF3EE]/70 border-[#1B4332]/35'
                  : 'bg-[#FBF8F3] border-[#E5DFD3]'
              }`}
            >
              <p
                className={`text-xs font-semibold leading-tight tracking-tight truncate ${
                  isBase ? 'text-[#1B4332]' : 'text-[#545B56]'
                }`}
              >
                {s.shortLabel}
              </p>

              <p
                className={`mt-1 font-bold leading-tight tracking-tight whitespace-nowrap ${
                  isDetailed ? 'text-sm sm:text-base' : 'text-xs sm:text-sm'
                } ${isReached ? 'text-[#9B2C2C]' : 'text-[#1F2421]'}`}
              >
                {s.graduationYearMonth}
              </p>

              <p className="mt-0.5 text-xs text-[#1F2421] font-medium leading-snug tracking-tight whitespace-nowrap">
                {s.remainingMonths === null
                  ? '미등록'
                  : isReached
                    ? '0.0개월'
                    : `${s.remainingMonths.toFixed(1)}개월`}
              </p>

              {!isClothing && (
                <p className="mt-0.5 text-xs text-[#545B56] leading-snug tracking-tight whitespace-nowrap">
                  {s.dailyCostKrw !== null ? `${formatKrw(s.dailyCostKrw)}/일` : '—'}
                </p>
              )}

              <p
                className={`mt-1 pt-1 border-t border-[#E5DFD3]/80 text-xs font-semibold leading-tight tracking-tight break-keep ${
                  isBase
                    ? 'text-[#1B4332]'
                    : (s.deltaMonthsVsP50 ?? 0) < 0
                      ? 'text-[#9B2C2C]'
                      : (s.deltaMonthsVsP50 ?? 0) > 0
                        ? 'text-[#2D6A4F]'
                        : 'text-[#545B56]'
                }`}
              >
                {isDetailed ? s.diffLabel : (
                  <>
                    <span className="block whitespace-nowrap">{monthDeltaText}</span>
                    {costDeltaText && (
                      <span className="block whitespace-nowrap font-medium">{costDeltaText}</span>
                    )}
                  </>
                )}
              </p>
            </div>
          );
        })}
      </div>

      {isDetailed && (
        <p className="text-xs text-[#545B56] leading-[1.55] break-keep">
          질병관리청 2017 소아청소년 성장도표의 현재 월령({Math.round(child.ageMonths)}개월) 기준 P15(느림)·P50(평균)·P85(빠름) 곡선을 따라 성장할 때의 예상 졸업 시점과 하루당 실제 비용입니다.
        </p>
      )}
    </div>
  );
}
