import type {
  ChildProfile,
  GenRankItem,
  GraduationStatus,
  GrowthAnchorPoint,
  KdcaGrowthDataset,
  LimitingFactor,
  PercentileKey,
  ProductGraduationResult,
  ProductLimitSpec,
  Sex,
} from '../types';

const PERCENTILE_LEVELS: Array<{ key: PercentileKey; value: number }> = [
  { key: 'p3', value: 3 },
  { key: 'p10', value: 10 },
  { key: 'p25', value: 25 },
  { key: 'p50', value: 50 },
  { key: 'p75', value: 75 },
  { key: 'p90', value: 90 },
  { key: 'p97', value: 97 },
];

export function interpolateAnchorRow(points: GrowthAnchorPoint[], ageMonths: number): GrowthAnchorPoint {
  if (ageMonths <= points[0].m) return points[0];
  const last = points[points.length - 1];
  if (ageMonths >= last.m) return last;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (ageMonths >= a.m && ageMonths <= b.m) {
      const t = (ageMonths - a.m) / (b.m - a.m);
      return {
        m: ageMonths,
        p3: a.p3 + (b.p3 - a.p3) * t,
        p10: a.p10 + (b.p10 - a.p10) * t,
        p25: a.p25 + (b.p25 - a.p25) * t,
        p50: a.p50 + (b.p50 - a.p50) * t,
        p75: a.p75 + (b.p75 - a.p75) * t,
        p90: a.p90 + (b.p90 - a.p90) * t,
        p97: a.p97 + (b.p97 - a.p97) * t,
      };
    }
  }
  return last;
}

export function valueAtPercentile(row: GrowthAnchorPoint, percentile: number): number {
  const clamped = Math.max(1, Math.min(99, percentile));
  if (clamped <= 3) {
    const slope = (row.p10 - row.p3) / 7;
    return Math.max(0.5, row.p3 - (3 - clamped) * slope * 0.7);
  }
  if (clamped >= 97) {
    const slope = (row.p97 - row.p90) / 7;
    return row.p97 + (clamped - 97) * slope * 0.7;
  }

  for (let i = 0; i < PERCENTILE_LEVELS.length - 1; i++) {
    const low = PERCENTILE_LEVELS[i];
    const high = PERCENTILE_LEVELS[i + 1];
    if (clamped >= low.value && clamped <= high.value) {
      const t = (clamped - low.value) / (high.value - low.value);
      return row[low.key] + (row[high.key] - row[low.key]) * t;
    }
  }
  return row.p50;
}

export function estimatePercentile(
  points: GrowthAnchorPoint[],
  ageMonths: number,
  measuredValue: number
): number {
  const row = interpolateAnchorRow(points, ageMonths);
  if (measuredValue <= row.p3) {
    const span = Math.max(0.1, row.p10 - row.p3);
    const est = 3 - ((row.p3 - measuredValue) / span) * 7;
    return Math.max(1, Math.round(est * 10) / 10);
  }
  if (measuredValue >= row.p97) {
    const span = Math.max(0.1, row.p97 - row.p90);
    const est = 97 + ((measuredValue - row.p97) / span) * 7;
    return Math.min(99, Math.round(est * 10) / 10);
  }

  for (let i = 0; i < PERCENTILE_LEVELS.length - 1; i++) {
    const low = PERCENTILE_LEVELS[i];
    const high = PERCENTILE_LEVELS[i + 1];
    const vLow = row[low.key];
    const vHigh = row[high.key];
    if (measuredValue >= vLow && measuredValue <= vHigh) {
      const t = (measuredValue - vLow) / Math.max(0.01, vHigh - vLow);
      const pct = low.value + (high.value - low.value) * t;
      return Math.round(pct * 10) / 10;
    }
  }
  return 50;
}

/**
 * Predicts the age in months (0~216) at which a child following the given percentile curve
 * crosses `limitValue`. Returns null if not reached by 18 years (216 months).
 */
export function findCrossingAgeMonths(
  points: GrowthAnchorPoint[],
  percentile: number,
  limitValue: number
): number | null {
  const maxMonth = points[points.length - 1].m;
  const startVal = valueAtPercentile(interpolateAnchorRow(points, 0), percentile);
  if (limitValue <= startVal) return 0;

  let prevM = 0;
  let prevV = startVal;
  for (let m = 0.5; m <= maxMonth; m += 0.5) {
    const currV = valueAtPercentile(interpolateAnchorRow(points, m), percentile);
    if (currV >= limitValue) {
      const t = (limitValue - prevV) / Math.max(0.001, currV - prevV);
      return Math.round((prevM + t * 0.5) * 10) / 10;
    }
    prevM = m;
    prevV = currV;
  }
  return null;
}

export function buildProjectedCurve(
  points: GrowthAnchorPoint[],
  percentile: number,
  maxAgeMonths: number
): Array<{ m: number; value: number }> {
  const out: Array<{ m: number; value: number }> = [];
  const step = maxAgeMonths <= 72 ? 2 : 6;
  for (let m = 0; m <= maxAgeMonths; m += step) {
    const row = interpolateAnchorRow(points, m);
    out.push({ m, value: Math.round(valueAtPercentile(row, percentile) * 10) / 10 });
  }
  if (out[out.length - 1]?.m !== maxAgeMonths) {
    out.push({
      m: maxAgeMonths,
      value: Math.round(valueAtPercentile(interpolateAnchorRow(points, maxAgeMonths), percentile) * 10) / 10,
    });
  }
  return out;
}

export function birthDateToAgeMonths(birthDateStr: string, reference = new Date()): number {
  const parsed = new Date(birthDateStr);
  if (Number.isNaN(parsed.getTime())) return 12;
  const diffDays = (reference.getTime() - parsed.getTime()) / (1000 * 60 * 60 * 24);
  const months = diffDays / 30.4375;
  return Math.max(0, Math.min(216, Math.round(months * 10) / 10));
}

export function ageMonthsToBirthDate(ageMonths: number, reference = new Date()): string {
  const d = new Date(reference.getTime() - ageMonths * 30.4375 * 24 * 60 * 60 * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addMonthsToDate(months: number, from = new Date()): Date {
  const d = new Date(from.getTime() + months * 30.4375 * 24 * 60 * 60 * 1000);
  return d;
}

export function formatKoreanAge(months: number): string {
  const rounded = Math.max(0, Math.round(months * 10) / 10);
  if (rounded < 36) {
    return `${Math.round(rounded)}개월`;
  }
  const years = Math.floor(rounded / 12);
  const rem = Math.round(rounded - years * 12);
  if (rem === 0) return `만 ${years}세 (${Math.round(rounded)}개월)`;
  return `만 ${years}세 ${rem}개월`;
}

export function formatShortDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}년 ${m}월`;
}

export function formatKrw(value: number): string {
  return `${Math.round(value).toLocaleString('ko-KR')}원`;
}

export function evaluateProductGraduation(
  item: GenRankItem,
  spec: ProductLimitSpec,
  child: ChildProfile,
  kdca: KdcaGrowthDataset
): ProductGraduationResult {
  const heightSeries = kdca.heightCm[child.sex as Sex];
  const weightSeries = kdca.weightKg[child.sex as Sex];

  if (spec.specStatus === 'unregistered' || (!spec.maxHeightCm && !spec.maxWeightKg && !spec.maxMonths)) {
    return {
      item,
      spec,
      status: 'unregistered',
      remainingMonths: null,
      graduationAgeMonths: null,
      graduationDate: null,
      dailyCostKrw: null,
      limitingFactor: 'none',
      limitingDetail: '제조사 공식 신장·체중 상한 미등록',
      heightGradMonths: null,
      weightGradMonths: null,
      ageGradMonths: null,
      valueRank: null,
      durationRank: null,
      rankDelta: null,
    };
  }

  const heightPct = estimatePercentile(heightSeries, child.ageMonths, child.heightCm);
  const weightPct = estimatePercentile(weightSeries, child.ageMonths, child.weightKg);

  const heightGradMonths = spec.maxHeightCm
    ? findCrossingAgeMonths(heightSeries, heightPct, spec.maxHeightCm)
    : null;
  const weightGradMonths = spec.maxWeightKg
    ? findCrossingAgeMonths(weightSeries, weightPct, spec.maxWeightKg)
    : null;
  const ageGradMonths = spec.maxMonths ?? null;

  const candidates: Array<{ factor: LimitingFactor; age: number; detail: string }> = [];
  if (heightGradMonths !== null && spec.maxHeightCm !== null) {
    candidates.push({
      factor: 'height',
      age: heightGradMonths,
      detail: `신장 한도 ${spec.maxHeightCm}cm 먼저 도달`,
    });
  }
  if (weightGradMonths !== null && spec.maxWeightKg !== null) {
    candidates.push({
      factor: 'weight',
      age: weightGradMonths,
      detail: `체중 한도 ${spec.maxWeightKg}kg 먼저 도달`,
    });
  }
  if (ageGradMonths !== null) {
    candidates.push({
      factor: 'age',
      age: ageGradMonths,
      detail: `권장 월령 ${ageGradMonths}개월 기준 도달`,
    });
  }

  candidates.sort((a, b) => a.age - b.age);
  const earliest = candidates[0] ?? null;

  if (!earliest) {
    return {
      item,
      spec,
      status: 'unregistered',
      remainingMonths: null,
      graduationAgeMonths: null,
      graduationDate: null,
      dailyCostKrw: null,
      limitingFactor: 'none',
      limitingDetail: '한도 미등록',
      heightGradMonths,
      weightGradMonths,
      ageGradMonths,
      valueRank: null,
      durationRank: null,
      rankDelta: null,
    };
  }

  const rawRemaining = earliest.age - child.ageMonths;
  const remainingMonths = Math.round(rawRemaining * 10) / 10;
  const graduationDate = addMonthsToDate(Math.max(0, remainingMonths));

  let status: GraduationStatus = 'safe';
  if (remainingMonths <= 0) status = 'expired';
  else if (remainingMonths <= 6) status = 'soon';

  const dailyCostKrw =
    spec.priceKrw > 0 && remainingMonths > 0.5
      ? Math.round(spec.priceKrw / (remainingMonths * 30.4375))
      : null;

  return {
    item,
    spec,
    status,
    remainingMonths,
    graduationAgeMonths: Math.round(earliest.age * 10) / 10,
    graduationDate,
    dailyCostKrw,
    limitingFactor: earliest.factor,
    limitingDetail: earliest.detail,
    heightGradMonths,
    weightGradMonths,
    ageGradMonths,
    valueRank: null,
    durationRank: null,
    rankDelta: null,
  };
}

export function rankProductsWithReversal(results: ProductGraduationResult[]): ProductGraduationResult[] {
  // Rank by daily cost (lowest KRW/day first) among active registered products
  const costSorted = results
    .filter((r) => r.dailyCostKrw !== null && r.remainingMonths !== null && r.remainingMonths > 0)
    .sort((a, b) => (a.dailyCostKrw ?? Infinity) - (b.dailyCostKrw ?? Infinity));

  const costRankMap = new Map<string, number>();
  costSorted.forEach((r, idx) => costRankMap.set(r.item.slug, idx + 1));

  // Rank by remaining duration (longest first)
  const durationSorted = results
    .filter((r) => r.remainingMonths !== null)
    .sort((a, b) => (b.remainingMonths ?? -999) - (a.remainingMonths ?? -999));

  const durationRankMap = new Map<string, number>();
  durationSorted.forEach((r, idx) => durationRankMap.set(r.item.slug, idx + 1));

  return results.map((r) => {
    const valueRank = costRankMap.get(r.item.slug) ?? null;
    const durationRank = durationRankMap.get(r.item.slug) ?? null;
    const rankDelta = valueRank !== null && r.item.rank !== null ? r.item.rank - valueRank : null;
    return {
      ...r,
      valueRank,
      durationRank,
      rankDelta,
    };
  });
}

export interface CategoryGapSummary {
  headline: string;
  subline: string;
  ratioLabel: string;
  highestSlug: string;
  lowestSlug: string;
}

/**
 * Computes a concrete, newsworthy numeric headline purely from live evaluated results.
 * Never uses hardcoded numbers or model names.
 */
export function computeCategoryGapSummary(
  categorySlug: string,
  categoryLabel: string,
  results: ProductGraduationResult[]
): CategoryGapSummary | null {
  const active = results.filter(
    (r) =>
      r.spec.specStatus === 'registered' &&
      r.remainingMonths !== null &&
      r.remainingMonths > 0
  );
  if (active.length < 2) return null;

  const shortName = (name: string) => name.split(' (')[0].trim();

  if (categorySlug === 'products-baby-clothing') {
    const sorted = [...active].sort(
      (a, b) => (a.remainingMonths ?? 0) - (b.remainingMonths ?? 0)
    );
    const shortest = sorted[0];
    const longest = sorted[sorted.length - 1];
    const ratio = (longest.remainingMonths! / Math.max(0.5, shortest.remainingMonths!)).toFixed(1);
    return {
      headline: `같은 KS 표준 호수인데 착용 기간 최대 ${ratio}배 차이`,
      subline: `${shortName(shortest.spec.name)} ${shortest.remainingMonths!.toFixed(1)}개월 vs ${shortName(longest.spec.name)} ${longest.remainingMonths!.toFixed(1)}개월`,
      ratioLabel: `${ratio}배`,
      highestSlug: longest.item.slug,
      lowestSlug: shortest.item.slug,
    };
  }

  const priced = active.filter((r) => r.dailyCostKrw !== null && r.dailyCostKrw > 0);
  if (priced.length >= 2) {
    const sorted = [...priced].sort((a, b) => (b.dailyCostKrw ?? 0) - (a.dailyCostKrw ?? 0));
    const priciest = sorted[0];
    const cheapest = sorted[sorted.length - 1];
    const ratio = (priciest.dailyCostKrw! / cheapest.dailyCostKrw!).toFixed(1);
    const subjectLabel = categoryLabel.includes('유모차') ? '카시트·유모차' : categoryLabel;
    return {
      headline: `같은 AI 추천 ${subjectLabel}인데 하루 실제 비용 최대 ${ratio}배 차이`,
      subline: `${shortName(priciest.spec.name)} ${priciest.remainingMonths!.toFixed(1)}개월·하루 ${formatKrw(priciest.dailyCostKrw!)} vs ${shortName(cheapest.spec.name)} ${cheapest.remainingMonths!.toFixed(1)}개월·하루 ${formatKrw(cheapest.dailyCostKrw!)}`,
      ratioLabel: `${ratio}배`,
      highestSlug: priciest.item.slug,
      lowestSlug: cheapest.item.slug,
    };
  }

  const sorted = [...active].sort((a, b) => (a.remainingMonths ?? 0) - (b.remainingMonths ?? 0));
  const shortest = sorted[0];
  const longest = sorted[sorted.length - 1];
  const ratio = (longest.remainingMonths! / Math.max(0.5, shortest.remainingMonths!)).toFixed(1);
  return {
    headline: `${categoryLabel} 사용 기간 최대 ${ratio}배 차이`,
    subline: `${shortName(shortest.spec.name)} ${shortest.remainingMonths!.toFixed(1)}개월 vs ${shortName(longest.spec.name)} ${longest.remainingMonths!.toFixed(1)}개월`,
    ratioLabel: `${ratio}배`,
    highestSlug: longest.item.slug,
    lowestSlug: shortest.item.slug,
  };
}

export interface GrowthScenarioItem {
  percentile: 15 | 50 | 85;
  label: string;
  shortLabel: string;
  isBaseline: boolean;
  status: GraduationStatus;
  remainingMonths: number | null;
  graduationDate: Date | null;
  graduationYearMonth: string;
  dailyCostKrw: number | null;
  deltaMonthsVsP50: number | null;
  deltaDailyCostVsP50: number | null;
  diffLabel: string;
}

/**
 * Computes P15 (slow), P50 (average), and P85 (fast) graduation & daily-cost scenarios
 * for a given product using the existing KDCA 2017 growth chart functions.
 * Guarantees no NaN or negative remaining months in display outputs.
 */
export function evaluateGrowthScenarios(
  result: ProductGraduationResult,
  child: ChildProfile,
  kdca: KdcaGrowthDataset
): GrowthScenarioItem[] | null {
  if (result.spec.specStatus !== 'registered') return null;

  const hSeries = kdca.heightCm[child.sex];
  const wSeries = kdca.weightKg[child.sex];
  const ageMonths = Number.isFinite(child.ageMonths) ? Math.max(0, Math.min(216, child.ageMonths)) : 14;
  const hRow = interpolateAnchorRow(hSeries, ageMonths);
  const wRow = interpolateAnchorRow(wSeries, ageMonths);

  const defs: Array<{ percentile: 15 | 50 | 85; label: string; shortLabel: string }> = [
    { percentile: 15, label: 'P15 느림', shortLabel: 'P15 느림' },
    { percentile: 50, label: 'P50 평균', shortLabel: 'P50 평균' },
    { percentile: 85, label: 'P85 빠름', shortLabel: 'P85 빠름' },
  ];

  const evaluated = defs.map((def) => {
    const hVal = valueAtPercentile(hRow, def.percentile);
    const wVal = valueAtPercentile(wRow, def.percentile);
    const syntheticChild: ChildProfile = {
      ...child,
      ageMonths,
      heightCm: Number.isFinite(hVal) ? Math.round(hVal * 10) / 10 : child.heightCm,
      weightKg: Number.isFinite(wVal) ? Math.round(wVal * 10) / 10 : child.weightKg,
    };
    const ev = evaluateProductGraduation(result.item, result.spec, syntheticChild, kdca);
    const safeRem =
      ev.remainingMonths !== null && Number.isFinite(ev.remainingMonths)
        ? Math.max(0, Math.round(ev.remainingMonths * 10) / 10)
        : null;
    const safeCost =
      ev.dailyCostKrw !== null && Number.isFinite(ev.dailyCostKrw) && ev.dailyCostKrw > 0
        ? Math.round(ev.dailyCostKrw)
        : null;
    return { def, ev, safeRem, safeCost };
  });

  const p50 = evaluated[1];
  const p50Rem = p50.safeRem;
  const p50Cost = p50.safeCost;

  return evaluated.map(({ def, ev, safeRem, safeCost }) => {
    const isBaseline = def.percentile === 50;
    const graduationYearMonth =
      ev.graduationDate && safeRem !== null && safeRem > 0
        ? `${ev.graduationDate.getFullYear()}.${String(ev.graduationDate.getMonth() + 1).padStart(2, '0')}`
        : safeRem === 0
          ? '한도 도달'
          : '미등록';

    const deltaMonthsVsP50 =
      !isBaseline && safeRem !== null && p50Rem !== null
        ? Math.round((safeRem - p50Rem) * 10) / 10
        : isBaseline
          ? 0
          : null;

    const deltaDailyCostVsP50 =
      !isBaseline && safeCost !== null && p50Cost !== null
        ? Math.round(safeCost - p50Cost)
        : isBaseline
          ? 0
          : null;

    let diffLabel = '기준';
    if (!isBaseline) {
      const parts: string[] = [];
      if (deltaMonthsVsP50 !== null) {
        parts.push(
          deltaMonthsVsP50 === 0
            ? '0개월'
            : `${deltaMonthsVsP50 > 0 ? '+' : ''}${deltaMonthsVsP50.toFixed(1)}개월`
        );
      }
      if (deltaDailyCostVsP50 !== null) {
        parts.push(
          deltaDailyCostVsP50 === 0
            ? '0원/일'
            : `${deltaDailyCostVsP50 > 0 ? '+' : ''}${deltaDailyCostVsP50.toLocaleString('ko-KR')}원/일`
        );
      }
      diffLabel = parts.length > 0 ? parts.join(' / ') : '동일';
    }

    return {
      percentile: def.percentile,
      label: def.label,
      shortLabel: def.shortLabel,
      isBaseline,
      status: ev.status,
      remainingMonths: safeRem,
      graduationDate: ev.graduationDate,
      graduationYearMonth,
      dailyCostKrw: safeCost,
      deltaMonthsVsP50,
      deltaDailyCostVsP50,
      diffLabel,
    };
  });
}


