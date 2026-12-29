export type Sex = 'male' | 'female';

export type PercentileKey = 'p3' | 'p10' | 'p25' | 'p50' | 'p75' | 'p90' | 'p97';

export interface GrowthAnchorPoint {
  m: number;
  p3: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  p97: number;
}

export interface KdcaGrowthDataset {
  title: string;
  version: string;
  ageUnit: string;
  rangeMonths: [number, number];
  percentiles: number[];
  notes: string;
  sources: Array<{ label: string; url: string }>;
  heightCm: Record<Sex, GrowthAnchorPoint[]>;
  weightKg: Record<Sex, GrowthAnchorPoint[]>;
}

export interface ProductLimitSpec {
  slug: string;
  name: string;
  brand: string;
  categoryKey: string;
  subType: string;
  maxHeightCm: number | null;
  maxWeightKg: number | null;
  minMonths: number | null;
  maxMonths: number | null;
  priceKrw: number;
  specStatus: 'registered' | 'unregistered';
  specNote: string;
  officialSourceLabel: string;
  officialSourceUrl: string | null;
}

export interface ProductLimitsDataset {
  updatedAt: string;
  policyNote: string;
  products: Record<string, ProductLimitSpec>;
}

export interface GenRankItem {
  rank: number | null;
  slug: string;
  name: string;
  brand: string;
  aiScore: number;
  mentionShare: number;
  prevRank: number | null;
  genrankUrl: string;
  isLiveMatched?: boolean;
}

export interface LiveGenRankItem {
  id?: string | number;
  slug: string;
  name: string;
  rank: number;
  score: number;
  previous_rank: number | null;
}

export interface LiveCategoryRankings {
  slug: string;
  rankings: LiveGenRankItem[];
  weekStart: string | null;
  methodologyVersion: string | null;
}

export interface SnapshotMeta {
  mode: 'live' | 'snapshot';
  fallbackReason: string | null;
  fetchedAt: string;
  weekStart: string | null;
  methodologyVersion: string | null;
  liveRankingsCount: number;
}

export interface GenRankMatrixRow {
  slug: string;
  name: string;
  scores: Record<string, number>;
  spread: number;
}

export interface GenRankCitationSource {
  domain: string;
  share: number;
  mentionsLimitRatio: number;
  note: string;
}

export interface GenRankHistoryPoint {
  week: string;
  topSlug: string;
  topName: string;
  topScore: number;
  limitMentionRatio: number;
}

export interface GenRankCategory {
  slug: string;
  label: string;
  genrankUrl: string;
  autoDiscovered: boolean;
  totalPrompts: number;
  limitMentionRatio: number;
  rankings: GenRankItem[];
  matrix: GenRankMatrixRow[];
  citations: {
    totalCitations: number;
    mentionsLimitCount: number;
    mentionsLimitRatio: number;
    topSources: GenRankCitationSource[];
  };
  history: GenRankHistoryPoint[];
}

export interface GenRankSnapshot {
  schemaVersion: string;
  source: string;
  measurementWeek: string;
  measuredAt: string;
  mode: string;
  engines: string[];
  categories: GenRankCategory[];
  liveRankings?: Record<string, LiveCategoryRankings>;
}

export interface ChildProfile {
  name?: string;
  sex: Sex;
  ageMonths: number;
  birthDate: string;
  heightCm: number;
  weightKg: number;
}

export interface RankShiftItem {
  slug: string;
  name: string;
  rank: number;
  prevRank: number | null;
  delta: number | null; // positive = moved up (e.g. 3 -> 2 = +1)
  aiScore: number;
}

export interface RankShiftCategoryPayload {
  categorySlug: string;
  categoryLabel: string;
  genrankUrl: string;
  weekKey: string;
  measuredAt: string;
  previousWeekKey: string | null;
  sourceMode: 'live' | 'snapshot';
  hasPreviousData: boolean;
  topRisers: RankShiftItem[];
  topFallers: RankShiftItem[];
  prevTopSlug: string | null;
  currentTopSlug: string | null;
  prevTopName: string | null;
  currentTopName: string | null;
}

export type GraduationStatus = 'safe' | 'soon' | 'expired' | 'unregistered';

export type LimitingFactor = 'height' | 'weight' | 'age' | 'none';

export interface ProductGraduationResult {
  item: GenRankItem;
  spec: ProductLimitSpec;
  status: GraduationStatus;
  remainingMonths: number | null;
  graduationAgeMonths: number | null;
  graduationDate: Date | null;
  dailyCostKrw: number | null;
  limitingFactor: LimitingFactor;
  limitingDetail: string;
  heightGradMonths: number | null;
  weightGradMonths: number | null;
  ageGradMonths: number | null;
  valueRank: number | null;
  durationRank: number | null;
  rankDelta: number | null;
}

export interface GrowthLogEntry {
  id: string;
  recordedAt: string;
  sex: Sex;
  ageMonths: number;
  heightCm: number;
  weightKg: number;
  heightPercentile: number;
  weightPercentile: number;
  memo: string;
  heightDiffCm?: number | null;
  weightDiffKg?: number | null;
  graduationShiftMonths?: number | null;
  trackedProductName?: string | null;
}

export interface ClothingBrandMeta {
  slug: string;
  brandName: string;
  brandEn: string;
  categoryLabel: string;
  fitStatus: 'registered' | 'unregistered';
  fitLabel: string;
  fitNote: string;
  officialSizeUrl: string | null;
  officialSizeLabel: string | null;
}

export interface ClothingBrandsDataset {
  updatedAt: string;
  standardNote: string;
  brands: Record<string, ClothingBrandMeta>;
}

