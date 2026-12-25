import { useMemo } from 'react';
import { addMonthsToDate, estimatePercentile, findCrossingAgeMonths, formatShortDate } from '../lib/growth';
import type { ChildProfile, KdcaGrowthDataset, ProductGraduationResult } from '../types';

interface LifespanTimelineChartProps {
  mode: 'clothing' | 'gear';
  results: ProductGraduationResult[];
  child: ChildProfile;
  kdca: KdcaGrowthDataset;
  selectedSlug: string | null;
  recommendedSlug?: string | null;
  onSelect: (slug: string) => void;
}

interface TimelineBarItem {
  slug: string;
  label: string;
  subLabel: string;
  startDate: Date;
  endDate: Date;
  isExpired: boolean;
  isSoon: boolean;
  isRecommended: boolean;
  isSelected: boolean;
  remainingMonths: number | null;
  rankTag: string | null;
  rawResult: ProductGraduationResult;
}

const SEASON_STYLE = [
  { name: '겨울', months: [12, 1, 2], bg: 'rgba(71, 96, 114, 0.085)' },
  { name: '봄', months: [3, 4, 5], bg: 'rgba(45, 106, 79, 0.055)' },
  { name: '여름', months: [6, 7, 8], bg: 'rgba(217, 160, 91, 0.08)' },
  { name: '가을', months: [9, 10, 11], bg: 'rgba(200, 90, 50, 0.065)' },
] as const;

function seasonBgForMonth(month1to12: number): string {
  const hit = SEASON_STYLE.find((s) => (s.months as readonly number[]).includes(month1to12));
  return hit ? hit.bg : 'transparent';
}

function monthDiff(from: Date, to: Date): number {
  return (to.getTime() - from.getTime()) / (1000 * 60 * 60 * 24 * 30.4375);
}

function extractSizeNumber(slug: string): number {
  const m = slug.match(/kids-size-(\d+)/);
  return m ? Number(m[1]) : 999;
}

export function LifespanTimelineChart({
  mode,
  results,
  child,
  kdca,
  selectedSlug,
  recommendedSlug = null,
  onSelect,
}: LifespanTimelineChartProps) {
  const timeline = useMemo(() => {
    const now = new Date();
    const startYear = now.getFullYear();
    const axisStart = new Date(startYear, 0, 1);

    let items: TimelineBarItem[] = [];

    if (mode === 'clothing') {
      const heightSeries = kdca.heightCm[child.sex];
      const heightPct = estimatePercentile(heightSeries, child.ageMonths, child.heightCm);
      const sorted = [...results].sort(
        (a, b) => extractSizeNumber(a.item.slug) - extractSizeNumber(b.item.slug)
      );

      items = sorted.map((res) => {
        const sizeNum = extractSizeNumber(res.item.slug);
        const lowerCm = res.spec.maxHeightCm ? Math.max(45, res.spec.maxHeightCm - 10) : null;
        const enterAge = lowerCm !== null ? findCrossingAgeMonths(heightSeries, heightPct, lowerCm) : null;
        const enterMonthsFromNow = enterAge !== null ? enterAge - child.ageMonths : 0;
        const startDate =
          res.status === 'expired'
            ? now
            : enterMonthsFromNow > 0
              ? addMonthsToDate(enterMonthsFromNow, now)
              : now;
        const endDate =
          res.graduationDate && res.remainingMonths !== null && res.remainingMonths > 0
            ? res.graduationDate
            : now;

        return {
          slug: res.item.slug,
          label: `${sizeNum}호`,
          subLabel: res.spec.subType.replace('신장 ', '').split(' · ')[0],
          startDate,
          endDate,
          isExpired: res.status === 'expired',
          isSoon: res.status === 'soon',
          isRecommended: res.item.slug === recommendedSlug,
          isSelected: res.item.slug === selectedSlug,
          remainingMonths: res.remainingMonths,
          rankTag: res.item.slug === recommendedSlug ? '추천' : null,
          rawResult: res,
        };
      });
    } else {
      // Gear mode: combine AI top 3 + Best daily cost top 3 (deduped, max 6 active registered models)
      const registered = results.filter(
        (r) =>
          r.spec.specStatus === 'registered' &&
          r.remainingMonths !== null &&
          r.graduationDate !== null
      );

      const aiTop = [...registered]
        .filter((r) => r.item.rank !== null)
        .sort((a, b) => (a.item.rank ?? 999) - (b.item.rank ?? 999))
        .slice(0, 3);

      const valueTop = [...registered]
        .filter((r) => r.dailyCostKrw !== null)
        .sort((a, b) => (a.dailyCostKrw ?? Infinity) - (b.dailyCostKrw ?? Infinity))
        .slice(0, 3);

      const pickedMap = new Map<string, ProductGraduationResult>();
      for (const r of aiTop) pickedMap.set(r.item.slug, r);
      for (const r of valueTop) pickedMap.set(r.item.slug, r);
      if (pickedMap.size < 6) {
        for (const r of registered) {
          if (pickedMap.size >= 6) break;
          pickedMap.set(r.item.slug, r);
        }
      }

      const picked = [...pickedMap.values()]
        .slice(0, 6)
        .sort((a, b) => (b.remainingMonths ?? -999) - (a.remainingMonths ?? -999));

      items = picked.map((res) => ({
        slug: res.item.slug,
        label: res.spec.name,
        subLabel:
          res.dailyCostKrw !== null
            ? `하루 ${Math.round(res.dailyCostKrw).toLocaleString('ko-KR')}원`
            : res.limitingDetail,
        startDate: now,
        endDate:
          res.graduationDate && res.remainingMonths !== null && res.remainingMonths > 0
            ? res.graduationDate
            : now,
        isExpired: res.status === 'expired',
        isSoon: res.status === 'soon',
        isRecommended: false,
        isSelected: res.item.slug === selectedSlug,
        remainingMonths: res.remainingMonths,
        rankTag: res.item.rank !== null ? `AI #${res.item.rank}` : '공식 스펙',
        rawResult: res,
      }));
    }

    // Choose horizontal span: at least 2026..2030 (or currentYear+4), up to max graduation year (capped +8 yrs)
    const maxEndYear = Math.max(
      startYear + 4,
      ...items.map((it) => it.endDate.getFullYear())
    );
    const endYear = Math.min(startYear + 8, maxEndYear + 1);
    const axisEnd = new Date(endYear, 0, 1);
    const totalMonths = Math.max(12, monthDiff(axisStart, axisEnd));

    const pctAt = (d: Date) => {
      const m = monthDiff(axisStart, d);
      return Math.max(0, Math.min(100, (m / totalMonths) * 100));
    };

    // Build quarterly seasonal bands across the entire span
    const seasonBands: Array<{ key: string; left: number; width: number; bg: string; isWinter: boolean }> = [];
    for (let y = startYear; y < endYear; y++) {
      const quarters = [
        { q: 'Q1', start: new Date(y, 0, 1), end: new Date(y, 2, 1), month: 1, isWinter: true },
        { q: 'spring', start: new Date(y, 2, 1), end: new Date(y, 5, 1), month: 4, isWinter: false },
        { q: 'summer', start: new Date(y, 5, 1), end: new Date(y, 8, 1), month: 7, isWinter: false },
        { q: 'fall', start: new Date(y, 8, 1), end: new Date(y, 11, 1), month: 10, isWinter: false },
        { q: 'Q4w', start: new Date(y, 11, 1), end: new Date(y + 1, 0, 1), month: 12, isWinter: true },
      ];
      for (const band of quarters) {
        const left = pctAt(band.start);
        const right = pctAt(band.end);
        if (right > left) {
          seasonBands.push({
            key: `${y}-${band.q}`,
            left,
            width: right - left,
            bg: seasonBgForMonth(band.month),
            isWinter: band.isWinter,
          });
        }
      }
    }

    const years: Array<{ year: number; left: number }> = [];
    for (let y = startYear; y <= endYear; y++) {
      years.push({ year: y, left: pctAt(new Date(y, 0, 1)) });
    }

    const todayPct = pctAt(now);
    // Next winter highlight band (upcoming Dec 1 ~ Feb 28)
    const nextWinterStart =
      now.getMonth() === 11
        ? new Date(now.getFullYear(), 11, 1)
        : new Date(now.getFullYear(), 11, 1);
    const nextWinterLabelLeft = Math.min(92, pctAt(new Date(nextWinterStart.getFullYear() + 1, 0, 15)));

    return {
      items,
      seasonBands,
      years,
      todayPct,
      nextWinterLabelLeft,
      pctAt,
      startYear,
      endYear,
    };
  }, [mode, results, child, kdca, selectedSlug, recommendedSlug]);

  if (timeline.items.length === 0) return null;

  return (
    <section
      aria-label="계절 띠 포함 수명 타임라인 바"
      className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl p-4 sm:p-6 space-y-4"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between pb-3 border-b border-[#E5DFD3]">
        <div>
          <p className="text-xs text-[#545B56] mb-0.5 tabular-nums">
            {timeline.startYear}년 ~ {timeline.endYear}년 계절 타임라인 · 막대를 누르면 위 결론이 바뀝니다
          </p>
          <h2 className="text-lg font-semibold text-[#1F2421] tracking-tight">
            {mode === 'clothing'
              ? '표준 호수별 착용 구간 (다음 겨울까지 입히나요?)'
              : 'AI 상위 · 가성비 상위 모델 수명 타임라인'}
          </h2>
        </div>

        {/* Season band legend */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#545B56] shrink-0">
          {SEASON_STYLE.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1">
              <span
                className="inline-block w-3 h-3 rounded-[2px] border border-[#E5DFD3]"
                style={{ backgroundColor: s.bg }}
              />
              <span>{s.name}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Responsive timeline track (no horizontal scroll on mobile) */}
      <div className="space-y-2.5">
        {/* Year axis header */}
        <div className="flex items-center gap-2 sm:gap-4">
          <div className="hidden sm:block sm:w-44 shrink-0 text-[11px] text-[#6E746F]">
            {mode === 'clothing' ? '표준 호수' : '모델명'}
          </div>
          <div className="relative flex-1 h-6">
            {timeline.years.slice(0, -1).map((yt) => (
              <span
                key={yt.year}
                className="absolute top-0 text-[10px] sm:text-[11px] font-medium text-[#545B56] tabular-nums -translate-x-1"
                style={{ left: `${yt.left}%` }}
              >
                {String(yt.year).slice(2)}년
              </span>
            ))}
            <span
              className="absolute bottom-0 text-[10px] font-semibold text-[#476072] -translate-x-1/2 whitespace-nowrap"
              style={{ left: `${timeline.nextWinterLabelLeft}%` }}
            >
              다음 겨울
            </span>
          </div>
        </div>

        {/* Bars */}
        <div className="relative space-y-2">
          {timeline.items.map((item) => {
            const leftPct = timeline.pctAt(item.startDate);
            const rightPct = timeline.pctAt(item.endDate);
            const rawWidth = Math.max(0, rightPct - leftPct);
            const barWidth = item.isExpired ? 0 : Math.max(2.2, rawWidth);
            const barColor = item.isRecommended || item.isSelected
              ? '#1B4332'
              : item.isSoon
                ? '#C85A32'
                : '#2D6A4F';

            const dateStr = item.isExpired
              ? '이미 졸업'
              : `${formatShortDate(item.endDate)}까지`;

            return (
              <button
                key={item.slug}
                type="button"
                onClick={() => onSelect(item.slug)}
                className={`w-full text-left flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4 p-2 sm:p-1.5 rounded-lg transition-colors cursor-pointer ${
                  item.isSelected ? 'bg-[#F4EFE6]/90' : 'hover:bg-[#FBF8F3]'
                }`}
              >
                {/* Row label */}
                <div className="flex items-baseline justify-between gap-2 sm:block sm:w-44 shrink-0 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs sm:text-sm font-semibold text-[#1F2421] truncate">
                      {item.label}
                    </span>
                    {item.rankTag && (
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                          item.isRecommended
                            ? 'bg-[#1B4332] text-[#FFFFFF]'
                            : 'bg-[#EBF3EE] text-[#1B4332]'
                        }`}
                      >
                        {item.rankTag}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#6E746F] tabular-nums truncate shrink-0">
                    {dateStr}
                  </div>
                </div>

                {/* Seasonal bar track */}
                <div className="relative flex-1 h-7 rounded bg-[#FBF8F3] border border-[#E5DFD3] overflow-hidden">
                  {/* Seasonal background bands */}
                  {timeline.seasonBands.map((band) => (
                    <div
                      key={band.key}
                      className="absolute inset-y-0"
                      style={{
                        left: `${band.left}%`,
                        width: `${band.width}%`,
                        backgroundColor: band.bg,
                      }}
                      aria-hidden="true"
                    />
                  ))}

                  {/* Year divider hairlines */}
                  {timeline.years.slice(1, -1).map((yt) => (
                    <div
                      key={`line-${yt.year}`}
                      className="absolute inset-y-0 w-px bg-[#D2C9B8]/70"
                      style={{ left: `${yt.left}%` }}
                      aria-hidden="true"
                    />
                  ))}

                  {/* Today vertical marker */}
                  <div
                    className="absolute inset-y-0 w-[1.5px] bg-[#1F2421]/60 z-10"
                    style={{ left: `${timeline.todayPct}%` }}
                    aria-hidden="true"
                  />

                  {/* Active lifespan bar */}
                  {!item.isExpired ? (
                    <div
                      className="absolute top-1.5 bottom-1.5 rounded-[3px] z-20 transition-all duration-200"
                      style={{
                        left: `${Math.min(97.5, leftPct)}%`,
                        width: `${Math.min(100 - Math.min(97.5, leftPct), barWidth)}%`,
                        backgroundColor: barColor,
                      }}
                    />
                  ) : (
                    <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-medium text-[#9B2C2C] z-20">
                      종료됨
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-[11px] text-[#6E746F] tabular-nums">
        검은 세로선 = 오늘 ({formatShortDate(new Date())}) ·{' '}
        {mode === 'clothing'
          ? '각 막대는 해당 호수의 최소~최대 신장(KS K 0051) 통과 예상 기간입니다.'
          : '막대는 오늘부터 신장·체중·권장 월령 중 가장 먼저 도달하는 시점까지의 사용 기간입니다.'}
      </p>
    </section>
  );
}
