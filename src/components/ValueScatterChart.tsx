import { useMemo } from 'react';
import { formatKrw } from '../lib/growth';
import type { ProductGraduationResult } from '../types';

interface ValueScatterChartProps {
  results: ProductGraduationResult[];
  selectedSlug: string | null;
  onSelect: (slug: string) => void;
  embedded?: boolean;
}

const CHART_W = 640;
const CHART_H = 270;
const PAD = { top: 24, right: 28, bottom: 42, left: 52 };
const PLOT_W = CHART_W - PAD.left - PAD.right;
const PLOT_H = CHART_H - PAD.top - PAD.bottom;

export function ValueScatterChart({ results, selectedSlug, onSelect, embedded = false }: ValueScatterChartProps) {
  const data = useMemo(() => {
    const points = results.filter(
      (r) =>
        r.item.rank !== null &&
        r.dailyCostKrw !== null &&
        r.remainingMonths !== null &&
        r.remainingMonths > 0
    );

    if (points.length < 2) return null;

    const costs = points.map((p) => p.dailyCostKrw ?? 0);
    const ranks = points.map((p) => p.item.rank ?? 1);

    const minCostRaw = Math.min(...costs);
    const maxCostRaw = Math.max(...costs);
    const costPad = Math.max(200, (maxCostRaw - minCostRaw) * 0.14);
    const minX = Math.max(0, Math.floor((minCostRaw - costPad) / 100) * 100);
    const maxX = Math.ceil((maxCostRaw + costPad) / 100) * 100;

    const maxRank = Math.max(4, Math.max(...ranks));

    const sortedCosts = [...costs].sort((a, b) => a - b);
    const medianCost = sortedCosts[Math.floor(sortedCosts.length / 2)];
    const medianRank = Math.ceil((1 + maxRank) / 2);

    const xScale = (c: number) => PAD.left + ((c - minX) / Math.max(100, maxX - minX)) * PLOT_W;
    // Y axis: #1 at top, maxRank at bottom
    const yScale = (r: number) =>
      PAD.top + ((r - 0.5) / Math.max(1, maxRank)) * PLOT_H;

    const xTicks: number[] = [];
    const tickCount = 4;
    for (let i = 0; i <= tickCount; i++) {
      xTicks.push(Math.round((minX + ((maxX - minX) * i) / tickCount) / 50) * 50);
    }

    const yTicks: number[] = [];
    for (let r = 1; r <= maxRank; r += maxRank > 7 ? 2 : 1) {
      yTicks.push(r);
    }

    return {
      points,
      minX,
      maxX,
      maxRank,
      medianCost,
      medianRank,
      xScale,
      yScale,
      xTicks,
      yTicks,
    };
  }, [results]);

  if (!data) {
    return (
      <div className="py-8 text-center text-xs sm:text-sm text-[#6E746F]">
        현재 성장 수치 기준으로 하루당 비용 비교가 가능한 AI 집계 모델이 부족합니다.
      </div>
    );
  }

  const selectedPoint =
    data.points.find((p) => p.item.slug === selectedSlug) ?? null;

  const midX = data.xScale(data.medianCost);
  const midY = data.yScale(data.medianRank);

  const Wrapper = embedded ? 'div' : 'section';
  const wrapperClass = embedded
    ? 'space-y-2.5'
    : 'bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl p-4 sm:p-5 space-y-2.5';

  return (
    <Wrapper
      aria-label="AI 추천 순위 대 하루당 진짜 비용 산점도 차트"
      className={wrapperClass}
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between pb-2.5 border-b border-[#E5DFD3]">
        <div>
          <p className="text-[11px] sm:text-xs text-[#545B56] mb-0.5">
            X축 하루당 비용(원/일) · Y축 GenRank AI 순위(#1이 위) · 점을 눌러 비교하세요
          </p>
          <h2 className="text-base sm:text-lg font-semibold text-[#1F2421] tracking-tight">
            AI 추천 순위 vs 하루당 진짜 비용 (사분면)
          </h2>
        </div>
        <span className="text-[11px] text-[#6E746F] tabular-nums shrink-0">
          집계 모델 {data.points.length}개 표시
        </span>
      </div>

      <div className="w-full chart-paper-grid border border-[#E5DFD3] rounded-lg p-1.5 sm:p-2.5 overflow-hidden">
        <svg
          viewBox={`0 0 ${CHART_W} ${CHART_H}`}
          className="w-full max-h-[320px] h-auto block mx-auto"
          role="img"
          aria-label="AI 추천 순위 대비 하루당 비용 사분면 산점도"
        >
          {/* Subtle quadrant tints */}
          <rect
            x={PAD.left}
            y={PAD.top}
            width={Math.max(0, midX - PAD.left)}
            height={Math.max(0, midY - PAD.top)}
            fill="rgba(27, 67, 50, 0.05)"
          />
          <rect
            x={midX}
            y={PAD.top}
            width={Math.max(0, CHART_W - PAD.right - midX)}
            height={Math.max(0, midY - PAD.top)}
            fill="rgba(200, 90, 50, 0.045)"
          />

          {/* Quadrant corner labels */}
          <text x={PAD.left + 8} y={PAD.top + 16} fontSize="10" fontWeight="600" fill="#1B4332">
            AI 상위 · 저비용 (추천)
          </text>
          <text
            x={CHART_W - PAD.right - 8}
            y={PAD.top + 16}
            fontSize="10"
            fontWeight="600"
            fill="#C85A32"
            textAnchor="end"
          >
            AI 상위 · 고비용 (주의)
          </text>
          <text
            x={PAD.left + 8}
            y={CHART_H - PAD.bottom - 8}
            fontSize="10"
            fill="#2D6A4F"
          >
            숨은 가성비
          </text>
          <text
            x={CHART_W - PAD.right - 8}
            y={CHART_H - PAD.bottom - 8}
            fontSize="10"
            fill="#868C87"
            textAnchor="end"
          >
            비교 후순위
          </text>

          {/* Grid lines */}
          {data.xTicks.map((t, i) => {
            const x = data.xScale(t);
            return (
              <g key={`x-${i}-${t}`}>
                <line x1={x} x2={x} y1={PAD.top} y2={CHART_H - PAD.bottom} stroke="#ECE7DC" strokeWidth="1" />
                <text
                  x={x}
                  y={CHART_H - PAD.bottom + 18}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#545B56"
                  className="tabular-nums"
                >
                  {t.toLocaleString('ko-KR')}원
                </text>
              </g>
            );
          })}
          {data.yTicks.map((r) => {
            const y = data.yScale(r);
            return (
              <g key={`y-${r}`}>
                <line x1={PAD.left} x2={CHART_W - PAD.right} y1={y} y2={y} stroke="#ECE7DC" strokeWidth="1" />
                <text
                  x={PAD.left - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill="#545B56"
                  className="tabular-nums"
                >
                  #{r}
                </text>
              </g>
            );
          })}

          {/* Median divider lines */}
          <line
            x1={midX}
            x2={midX}
            y1={PAD.top}
            y2={CHART_H - PAD.bottom}
            stroke="#9BA89E"
            strokeWidth="1.2"
            strokeDasharray="4 4"
          />
          <line
            x1={PAD.left}
            x2={CHART_W - PAD.right}
            y1={midY}
            y2={midY}
            stroke="#9BA89E"
            strokeWidth="1.2"
            strokeDasharray="4 4"
          />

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

          {/* Axis titles */}
          <text
            x={PAD.left + PLOT_W / 2}
            y={CHART_H - 10}
            textAnchor="middle"
            fontSize="11"
            fill="#545B56"
          >
            하루당 진짜 비용 (원/일 · 왼쪽일수록 저렴)
          </text>
          <text
            x={PAD.left}
            y={PAD.top - 10}
            fontSize="10"
            fill="#6E746F"
          >
            AI 순위 (#1 위쪽)
          </text>

          {/* Interactive plotted points */}
          {data.points.map((pt) => {
            const cx = data.xScale(pt.dailyCostKrw ?? 0);
            const cy = data.yScale(pt.item.rank ?? 1);
            const isSelected = pt.item.slug === selectedSlug;
            const isHighCost = (pt.dailyCostKrw ?? 0) > data.medianCost;
            const dotColor = isSelected ? '#1B4332' : isHighCost ? '#C85A32' : '#2D6A4F';
            const shortName = pt.spec.name.split(' (')[0].slice(0, 10);
            const placeLeft = cx > CHART_W - PAD.right - 95;

            return (
              <g
                key={pt.item.slug}
                role="button"
                tabIndex={0}
                aria-label={`${pt.spec.name} AI ${pt.item.rank}위 하루 ${formatKrw(pt.dailyCostKrw ?? 0)}`}
                onClick={() => onSelect(pt.item.slug)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(pt.item.slug);
                  }
                }}
                className="cursor-pointer outline-none"
              >
                {/* Larger invisible touch target for mobile tap friendliness */}
                <circle cx={cx} cy={cy} r="16" fill="transparent" />
                {isSelected && (
                  <circle cx={cx} cy={cy} r="11" fill="rgba(27, 67, 50, 0.16)" />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 7 : 5.5}
                  fill={dotColor}
                  stroke="#FFFFFF"
                  strokeWidth="1.8"
                />
                {isSelected && (
                  <text
                    x={placeLeft ? cx - 12 : cx + 12}
                    y={cy + 4}
                    textAnchor={placeLeft ? 'end' : 'start'}
                    fontSize="11"
                    fontWeight="700"
                    fill="#1F2421"
                  >
                    {shortName}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected point readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#545B56] tabular-nums">
        {selectedPoint ? (
          <p className="text-[#1F2421]">
            선택됨: <strong className="font-semibold">{selectedPoint.spec.name}</strong> ·{' '}
            <span className="text-[#1B4332] font-semibold">
              AI #{selectedPoint.item.rank}
              {selectedPoint.item.aiScore > 0 ? ` (${selectedPoint.item.aiScore.toFixed(1)}점)` : ''}
            </span>{' '}
            · 하루 <strong className="font-semibold">{formatKrw(selectedPoint.dailyCostKrw ?? 0)}</strong> ·{' '}
            남은 기간 {selectedPoint.remainingMonths?.toFixed(1)}개월
          </p>
        ) : (
          <p>차트 안의 점을 탭하면 위 졸업 결론 배너와 성장곡선이 즉시 전환됩니다.</p>
        )}
        <span className="text-[11px] text-[#6E746F]">
          중앙선 기준: 하루 {formatKrw(data.medianCost)} / AI #{data.medianRank}
        </span>
      </div>
    </Wrapper>
  );
}
