import { useMemo, useState } from 'react';
import {
  buildProjectedCurve,
  estimatePercentile,
  findCrossingAgeMonths,
  formatKoreanAge,
  formatShortDate,
} from '../lib/growth';
import type { ChildProfile, KdcaGrowthDataset, ProductGraduationResult } from '../types';

interface GrowthCurveChartProps {
  kdca: KdcaGrowthDataset;
  child: ChildProfile;
  selectedResult: ProductGraduationResult | null;
  embedded?: boolean;
}

const CHART_W = 640;
const CHART_H = 255;
const PAD = { top: 20, right: 48, bottom: 34, left: 46 };
const PLOT_W = CHART_W - PAD.left - PAD.right;
const PLOT_H = CHART_H - PAD.top - PAD.bottom;

export function GrowthCurveChart({ kdca, child, selectedResult, embedded = false }: GrowthCurveChartProps) {
  const defaultMetric: 'height' | 'weight' =
    selectedResult?.limitingFactor === 'height'
      ? 'height'
      : selectedResult?.limitingFactor === 'weight'
        ? 'weight'
        : selectedResult?.spec.maxHeightCm && !selectedResult?.spec.maxWeightKg
          ? 'height'
          : 'weight';

  const [metricOverride, setMetricOverride] = useState<'height' | 'weight' | null>(null);
  const metric = metricOverride ?? defaultMetric;

  const chartData = useMemo(() => {
    const series = metric === 'height' ? kdca.heightCm[child.sex] : kdca.weightKg[child.sex];
    const measured = metric === 'height' ? child.heightCm : child.weightKg;
    const limitValue =
      metric === 'height'
        ? (selectedResult?.spec.maxHeightCm ?? null)
        : (selectedResult?.spec.maxWeightKg ?? null);
    const pct = estimatePercentile(series, child.ageMonths, measured);

    // Choose readable chart horizon based on child age and product limit
    const maxAge =
      selectedResult?.spec.categoryKey === 'products-baby-clothing' && child.ageMonths > 48
        ? Math.min(144, Math.max(96, Math.ceil((child.ageMonths + 36) / 12) * 12))
        : Math.max(60, Math.min(120, Math.ceil(Math.max(child.ageMonths + 24, selectedResult?.graduationAgeMonths ?? 54) / 12) * 12));

    const visibleAnchors = series.filter((pt) => pt.m <= maxAge);
    const lastAnchor = visibleAnchors[visibleAnchors.length - 1];
    const maxValFromAnchors = lastAnchor ? lastAnchor.p97 : 100;
    const rawMin = visibleAnchors[0] ? visibleAnchors[0].p3 : 0;
    const rawMax = Math.max(maxValFromAnchors, measured * 1.08, limitValue ? limitValue * 1.12 : 0);

    const minY = Math.max(0, Math.floor(rawMin / (metric === 'height' ? 10 : 2)) * (metric === 'height' ? 10 : 2));
    const maxY = Math.ceil(rawMax / (metric === 'height' ? 10 : 2)) * (metric === 'height' ? 10 : 2);

    const xScale = (m: number) => PAD.left + (Math.min(maxAge, Math.max(0, m)) / maxAge) * PLOT_W;
    const yScale = (v: number) => PAD.top + PLOT_H - ((v - minY) / Math.max(1, maxY - minY)) * PLOT_H;

    const makePath = (pts: Array<{ m: number; v: number }>) =>
      pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(p.m).toFixed(1)} ${yScale(p.v).toFixed(1)}`).join(' ');

    const projected = buildProjectedCurve(series, pct, maxAge).map((p) => ({ m: p.m, v: p.value }));
    const crossingMonth = limitValue !== null ? findCrossingAgeMonths(series, pct, limitValue) : null;

    // Shaded p25~p75 band path
    const upperPts = visibleAnchors.map((pt) => `${xScale(pt.m).toFixed(1)},${yScale(pt.p75).toFixed(1)}`);
    const lowerPts = [...visibleAnchors].reverse().map((pt) => `${xScale(pt.m).toFixed(1)},${yScale(pt.p25).toFixed(1)}`);
    const bandPath = `M ${upperPts.join(' L ')} L ${lowerPts.join(' L ')} Z`;

    const yTicks: number[] = [];
    const yStep = metric === 'height' ? (maxY - minY > 80 ? 20 : 10) : maxY - minY > 24 ? 5 : 4;
    for (let y = minY; y <= maxY; y += yStep) yTicks.push(y);

    const xTicks: number[] = [];
    const xStep = maxAge <= 60 ? 12 : 24;
    for (let x = 0; x <= maxAge; x += xStep) xTicks.push(x);

    return {
      series,
      visibleAnchors,
      measured,
      limitValue,
      pct,
      maxAge,
      minY,
      maxY,
      xScale,
      yScale,
      makePath,
      projected,
      crossingMonth,
      bandPath,
      yTicks,
      xTicks,
    };
  }, [kdca, child, metric, selectedResult]);

  const unit = metric === 'height' ? 'cm' : 'kg';
  const heightPct = estimatePercentile(kdca.heightCm[child.sex], child.ageMonths, child.heightCm);
  const weightPct = estimatePercentile(kdca.weightKg[child.sex], child.ageMonths, child.weightKg);

  const Wrapper = embedded ? 'div' : 'section';
  const wrapperClass = embedded
    ? ''
    : 'bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl p-4 sm:p-5';

  return (
    <Wrapper
      aria-label="소아청소년 성장곡선 및 졸업 예상 교차점 차트"
      className={wrapperClass}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-3">
        <div className="min-w-0">
          <p className="text-[11px] sm:text-xs text-[#545B56] mb-0.5 tabular-nums">
            2017 소아청소년 성장도표 · {child.sex === 'male' ? '남아' : '여아'} · 신장 {heightPct}백분위 / 체중 {weightPct}백분위
          </p>
          <h2 className="text-base sm:text-lg font-semibold text-[#1F2421] tracking-tight break-keep">
            {selectedResult
              ? `${selectedResult.spec.name} 졸업 예상 곡선`
              : '우리 아이 현재 성장 위치'}
          </h2>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F4EFE6] rounded-lg shrink-0 self-start">
          <button
            type="button"
            onClick={() => setMetricOverride('height')}
            className={`min-h-[36px] px-3.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              metric === 'height'
                ? 'bg-[#FFFFFF] text-[#1B4332] border border-[#E5DFD3]'
                : 'text-[#545B56] hover:text-[#1F2421]'
            }`}
          >
            신장(cm)
          </button>
          <button
            type="button"
            onClick={() => setMetricOverride('weight')}
            className={`min-h-[36px] px-3.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              metric === 'weight'
                ? 'bg-[#FFFFFF] text-[#1B4332] border border-[#E5DFD3]'
                : 'text-[#545B56] hover:text-[#1F2421]'
            }`}
          >
            체중(kg)
          </button>
        </div>
      </div>

      {/* Responsive SVG growth journal chart */}
      <div className="w-full chart-paper-grid border border-[#E5DFD3] rounded-lg p-1.5 sm:p-2.5 overflow-hidden">
        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          className="w-full max-h-[320px] h-auto block mx-auto"
          role="img"
          aria-label={`${child.sex === 'male' ? '남아' : '여아'} ${metric === 'height' ? '신장' : '체중'} 백분위 성장곡선 차트`}
        >
          {/* Y grid lines & labels */}
          {chartData.yTicks.map((tick) => {
            const y = chartData.yScale(tick);
            return (
              <g key={`y-${tick}`}>
                <line
                  x1={PAD.left}
                  x2={CHART_W - PAD.right}
                  y1={y}
                  y2={y}
                  stroke="#E5DFD3"
                  strokeWidth="1"
                />
                <text
                  x={PAD.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#6E746F"
                  className="tabular-nums"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* X ticks & ruler marks */}
          {chartData.xTicks.map((tick) => {
            const x = chartData.xScale(tick);
            return (
              <g key={`x-${tick}`}>
                <line
                  x1={x}
                  x2={x}
                  y1={PAD.top}
                  y2={CHART_H - PAD.bottom}
                  stroke="#ECE7DC"
                  strokeWidth="1"
                />
                <line
                  x1={x}
                  x2={x}
                  y1={CHART_H - PAD.bottom}
                  y2={CHART_H - PAD.bottom + 6}
                  stroke="#1F2421"
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={CHART_H - PAD.bottom + 20}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#545B56"
                  className="tabular-nums"
                >
                  {tick === 0 ? '출생' : `${tick}개월`}
                </text>
              </g>
            );
          })}

          {/* Axes */}
          <line
            x1={PAD.left}
            x2={CHART_W - PAD.right}
            y1={CHART_H - PAD.bottom}
            y2={CHART_H - PAD.bottom}
            stroke="#1F2421"
            strokeWidth="1.2"
          />
          <line
            x1={PAD.left}
            x2={PAD.left}
            y1={PAD.top}
            y2={CHART_H - PAD.bottom}
            stroke="#1F2421"
            strokeWidth="1.2"
          />

          {/* Shaded IQR band (p25~p75) */}
          <path d={chartData.bandPath} fill="rgba(27, 67, 50, 0.06)" />

          {/* KDCA reference percentile curves */}
          <path
            d={chartData.makePath(chartData.visibleAnchors.map((pt) => ({ m: pt.m, v: pt.p97 })))}
            fill="none"
            stroke="#C9BFA9"
            strokeWidth="1"
          />
          <path
            d={chartData.makePath(chartData.visibleAnchors.map((pt) => ({ m: pt.m, v: pt.p50 })))}
            fill="none"
            stroke="#9BA89E"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />
          <path
            d={chartData.makePath(chartData.visibleAnchors.map((pt) => ({ m: pt.m, v: pt.p3 })))}
            fill="none"
            stroke="#C9BFA9"
            strokeWidth="1"
          />

          {/* Reference end labels placed cleanly in right margin */}
          {(() => {
            const last = chartData.visibleAnchors[chartData.visibleAnchors.length - 1];
            if (!last) return null;
            const endX = chartData.xScale(last.m) + 6;
            const rawY97 = chartData.yScale(last.p97);
            const rawY50 = chartData.yScale(last.p50);
            const rawY3 = chartData.yScale(last.p3);
            const minGap = 12;
            const y97 = rawY97;
            const y50 = Math.max(y97 + minGap, rawY50);
            const y3 = Math.max(y50 + minGap, rawY3);
            return (
              <g fontSize="10" fill="#6E746F" className="tabular-nums">
                <text x={endX} y={y97} textAnchor="start" dominantBaseline="middle">
                  97%
                </text>
                <text x={endX} y={y50} textAnchor="start" dominantBaseline="middle">
                  50%
                </text>
                <text x={endX} y={y3} textAnchor="start" dominantBaseline="middle">
                  3%
                </text>
              </g>
            );
          })()}

          {/* Product limit horizontal line */}
          {chartData.limitValue !== null && (
            <g>
              <line
                x1={PAD.left}
                x2={CHART_W - PAD.right}
                y1={chartData.yScale(chartData.limitValue)}
                y2={chartData.yScale(chartData.limitValue)}
                stroke="#C85A32"
                strokeWidth="1.8"
                strokeDasharray="6 5"
              />
              <text
                x={PAD.left + 8}
                y={Math.max(PAD.top + 12, chartData.yScale(chartData.limitValue) - 6)}
                fontSize="11"
                fontWeight="600"
                fill="#C85A32"
                className="tabular-nums"
              >
                제품 한도 {chartData.limitValue}
                {unit}
              </text>
            </g>
          )}

          {/* Child projected curve following current percentile */}
          <path
            d={chartData.makePath(chartData.projected)}
            fill="none"
            stroke="#1B4332"
            strokeWidth="2.5"
          />

          {/* Current child measurement point */}
          <g>
            <circle
              cx={chartData.xScale(child.ageMonths)}
              cy={chartData.yScale(chartData.measured)}
              r="7"
              fill="rgba(27, 67, 50, 0.16)"
            />
            <circle
              cx={chartData.xScale(child.ageMonths)}
              cy={chartData.yScale(chartData.measured)}
              r="4.5"
              fill="#1B4332"
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
            <text
              x={Math.min(CHART_W - PAD.right - 64, chartData.xScale(child.ageMonths) + 10)}
              y={Math.min(CHART_H - PAD.bottom - 8, chartData.yScale(chartData.measured) + 4)}
              fontSize="11"
              fontWeight="600"
              fill="#1B4332"
              className="tabular-nums"
            >
              현재 {chartData.measured}
              {unit}
            </text>
          </g>

          {/* Crossing point (graduation estimate) */}
          {chartData.limitValue !== null &&
            chartData.crossingMonth !== null &&
            chartData.crossingMonth <= chartData.maxAge && (
              <g>
                <line
                  x1={chartData.xScale(chartData.crossingMonth)}
                  x2={chartData.xScale(chartData.crossingMonth)}
                  y1={chartData.yScale(chartData.limitValue)}
                  y2={CHART_H - PAD.bottom}
                  stroke="#C85A32"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={chartData.xScale(chartData.crossingMonth)}
                  cy={chartData.yScale(chartData.limitValue)}
                  r="5.5"
                  fill="#FFFFFF"
                  stroke={chartData.crossingMonth <= child.ageMonths ? '#9B2C2C' : '#C85A32'}
                  strokeWidth="2.5"
                />
                <text
                  x={Math.max(
                    PAD.left + 40,
                    Math.min(CHART_W - PAD.right - 8, chartData.xScale(chartData.crossingMonth))
                  )}
                  y={Math.max(PAD.top + 14, chartData.yScale(chartData.limitValue) - 10)}
                  textAnchor={chartData.crossingMonth > chartData.maxAge * 0.72 ? 'end' : 'middle'}
                  fontSize="11"
                  fontWeight="700"
                  fill={chartData.crossingMonth <= child.ageMonths ? '#9B2C2C' : '#C85A32'}
                  className="tabular-nums"
                >
                  졸업 {Math.round(chartData.crossingMonth)}개월
                </text>
              </g>
            )}

          {/* Earliest recommended age limit marker (when age arrives before height/weight limit) */}
          {selectedResult &&
            selectedResult.limitingFactor === 'age' &&
            selectedResult.ageGradMonths !== null &&
            selectedResult.ageGradMonths <= chartData.maxAge && (
              <g>
                <line
                  x1={chartData.xScale(selectedResult.ageGradMonths)}
                  x2={chartData.xScale(selectedResult.ageGradMonths)}
                  y1={PAD.top + 8}
                  y2={CHART_H - PAD.bottom}
                  stroke="#1B4332"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
                <text
                  x={Math.max(
                    PAD.left + 44,
                    Math.min(CHART_W - PAD.right - 8, chartData.xScale(selectedResult.ageGradMonths))
                  )}
                  y={PAD.top + 12}
                  textAnchor={selectedResult.ageGradMonths > chartData.maxAge * 0.72 ? 'end' : 'middle'}
                  fontSize="10"
                  fontWeight="700"
                  fill="#1B4332"
                  className="tabular-nums"
                >
                  권장 {Math.round(selectedResult.ageGradMonths)}개월
                </text>
              </g>
            )}

          {/* Unit label */}
          <text x={PAD.left} y={PAD.top - 9} fontSize="11" fill="#6E746F">
            단위: {unit}
          </text>
        </svg>
      </div>

      {/* Plain-language legend & crossing summary */}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-[#545B56]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-4 h-[2px] bg-[#1B4332]" />
            <span>우리 아이 예상 곡선 ({chartData.pct}백분위)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-4 h-[2px] border-t border-dashed border-[#9BA89E]" />
            <span>또래 중앙값(50%)</span>
          </span>
          {chartData.limitValue !== null && (
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-4 h-[2px] border-t-2 border-dashed border-[#C85A32]" />
              <span>선택 제품 상한</span>
            </span>
          )}
        </div>
        {selectedResult && selectedResult.spec.specStatus === 'registered' && (() => {
          const earliestLabel =
            selectedResult.graduationDate && selectedResult.remainingMonths !== null && selectedResult.remainingMonths > 0
              ? `${formatShortDate(selectedResult.graduationDate)} (${selectedResult.limitingDetail.replace(' 먼저 도달', '').replace(' 기준 도달', '')})`
              : selectedResult.remainingMonths !== null && selectedResult.remainingMonths <= 0
                ? `이미 초과 (${selectedResult.limitingDetail.replace(' 먼저 도달', '').replace(' 기준 도달', '')})`
                : selectedResult.limitingDetail;

          const secondaryParts: string[] = [];
          if (selectedResult.limitingFactor !== 'height' && selectedResult.spec.maxHeightCm && selectedResult.heightGradMonths !== null) {
            secondaryParts.push(`신장 한도 ${selectedResult.spec.maxHeightCm}cm은 ${formatKoreanAge(selectedResult.heightGradMonths)}`);
          }
          if (selectedResult.limitingFactor !== 'weight' && selectedResult.spec.maxWeightKg && selectedResult.weightGradMonths !== null) {
            secondaryParts.push(`체중 한도 ${selectedResult.spec.maxWeightKg}kg은 ${formatKoreanAge(selectedResult.weightGradMonths)}`);
          }
          if (selectedResult.limitingFactor !== 'age' && selectedResult.spec.maxMonths) {
            secondaryParts.push(`권장 월령 ${selectedResult.spec.maxMonths}개월`);
          }

          return (
            <p className="text-[#1F2421] font-medium tabular-nums break-keep">
              먼저 오는 졸업: {earliestLabel}
              {secondaryParts.length > 0 ? ` · ${secondaryParts.join(' · ')}` : ''}
            </p>
          );
        })()}
      </div>
    </Wrapper>
  );
}
