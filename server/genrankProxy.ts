// 역할: GenRank API v2 서버 프록시, 측정 주 단위 메모리·파일 캐시, /api/rank-shift 주간 순위 변동 계산기
import fs from 'fs';
import path from 'path';

const ALLOWED_CATEGORY_SLUGS = new Set([
  'products-baby-strollers',
  'products-baby',
  'products-baby-clothing',
]);

const CATEGORY_LABELS: Record<string, string> = {
  'products-baby-strollers': '카시트·유모차',
  'products-baby': '아기띠',
  'products-baby-clothing': '유아동 의류',
};

const DEFAULT_BASE_URL = 'https://www.genrank.com/api/v2';
const SNAPSHOT_PATH = path.resolve(process.cwd(), 'data', 'genrank-snapshot.json');
const WEEKLY_CACHE_DIR = path.resolve(process.cwd(), 'data', 'weekly-cache');
const CACHE_CHECK_INTERVAL_MS = 60 * 60 * 1000; // 1시간 동안 같은 측정 주 캐시 재사용

interface CachedWeeklyEntry {
  weekKey: string;
  savedAt: string;
  checkedAtMs: number;
  mode: 'live' | 'snapshot';
  methodologyVersion: string | null;
  snapshot: Record<string, unknown>;
}

const memoryCacheByWeek = new Map<string, CachedWeeklyEntry>();
let latestMemoryEntry: CachedWeeklyEntry | null = null;

function sanitizeWeekKey(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '2026-W52';
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned || '2026-W52';
}

function getCacheFilePath(weekKey: string): string {
  const safeKey = sanitizeWeekKey(weekKey);
  const resolved = path.resolve(WEEKLY_CACHE_DIR, `${safeKey}.json`);
  if (!resolved.startsWith(WEEKLY_CACHE_DIR + path.sep)) {
    throw new Error('Invalid weekly cache path');
  }
  return resolved;
}

function readWeeklyCacheFile(weekKey: string): CachedWeeklyEntry | null {
  try {
    const filePath = getCacheFilePath(weekKey);
    if (!fs.existsSync(filePath)) return null;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as CachedWeeklyEntry;
    if (parsed && parsed.snapshot && typeof parsed.weekKey === 'string') {
      memoryCacheByWeek.set(parsed.weekKey, parsed);
      return parsed;
    }
  } catch {
    // Serverless 읽기 전용 환경 등에서는 조용히 무시
  }
  return null;
}

function writeWeeklyCacheFile(entry: CachedWeeklyEntry): void {
  memoryCacheByWeek.set(entry.weekKey, entry);
  latestMemoryEntry = entry;
  try {
    fs.mkdirSync(WEEKLY_CACHE_DIR, { recursive: true });
    fs.writeFileSync(getCacheFilePath(entry.weekKey), JSON.stringify(entry, null, 2), 'utf-8');
  } catch {
    // Serverless 읽기 전용 파일시스템에서는 메모리 캐시만 유지
  }
}

function listPreviousCacheWeek(currentWeekKey: string): CachedWeeklyEntry | null {
  const candidates = new Map<string, CachedWeeklyEntry>();
  for (const [key, val] of memoryCacheByWeek.entries()) {
    if (key !== currentWeekKey) candidates.set(key, val);
  }
  try {
    if (fs.existsSync(WEEKLY_CACHE_DIR)) {
      const files = fs.readdirSync(WEEKLY_CACHE_DIR).filter((f) => f.endsWith('.json'));
      for (const file of files) {
        const key = file.replace(/\.json$/, '');
        if (key === currentWeekKey || candidates.has(key)) continue;
        const entry = readWeeklyCacheFile(key);
        if (entry) candidates.set(entry.weekKey, entry);
      }
    }
  } catch {
    // 무시
  }
  const older = Array.from(candidates.keys())
    .filter((k) => k < currentWeekKey)
    .sort()
    .reverse();
  if (older.length > 0) return candidates.get(older[0]) ?? null;
  return null;
}

function extractIsoWeekKey(snapshot: Record<string, unknown>, weekStart?: string | null): string {
  if (weekStart && /^\d{4}-\d{2}-\d{2}/.test(weekStart)) {
    return sanitizeWeekKey(weekStart.slice(0, 10));
  }
  if (typeof snapshot.measurementWeek === 'string' && snapshot.measurementWeek.trim()) {
    return sanitizeWeekKey(snapshot.measurementWeek);
  }
  return '2026-W52';
}

export function loadLocalSnapshot(): Record<string, unknown> {
  const raw = fs.readFileSync(SNAPSHOT_PATH, 'utf-8');
  return JSON.parse(raw) as Record<string, unknown>;
}

function getSafeBaseUrl(): URL {
  const candidate = process.env.GENRANK_API_BASE_URL?.trim() || DEFAULT_BASE_URL;
  const parsed = new URL(candidate);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Unsupported GenRank API protocol');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '169.254.169.254' ||
    hostname.startsWith('10.') ||
    hostname.startsWith('192.168.') ||
    hostname.startsWith('172.16.')
  ) {
    throw new Error('Blocked private host for GenRank API base URL');
  }
  // Strict allowlist for GenRank hosts (www.genrank.com, genrank.com, subdomains)
  if (
    hostname !== 'www.genrank.com' &&
    hostname !== 'genrank.com' &&
    !hostname.endsWith('.genrank.com')
  ) {
    throw new Error('Disallowed GenRank API hostname');
  }
  return parsed;
}

export async function fetchGenRankEndpoint(
  endpointPath: string,
  queryParams: Record<string, string> = {}
): Promise<{ ok: true; data: unknown; source: 'live' } | { ok: false; status: number; reason: string }> {
  const apiKey = process.env.GENRANK_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, status: 0, reason: 'snapshot_default' };
  }

  let baseUrl: URL;
  try {
    baseUrl = getSafeBaseUrl();
  } catch {
    return { ok: false, status: 500, reason: 'invalid_base_url' };
  }

  const normalizedPath = endpointPath.replace(/^\/+/, '');
  if (normalizedPath.includes('..') || normalizedPath.includes('\\')) {
    return { ok: false, status: 400, reason: 'invalid_endpoint' };
  }
  const allowedPrefixes = [
    'categories',
    'entities',
    'runs',
    'rankings',
    'matrix',
    'citations',
    'history',
  ];
  if (!allowedPrefixes.some((p) => normalizedPath === p || normalizedPath.startsWith(`${p}/`))) {
    return { ok: false, status: 400, reason: 'invalid_endpoint' };
  }

  const url = new URL(`${baseUrl.pathname.replace(/\/+$/, '')}/${normalizedPath}`, baseUrl.origin);
  for (const [key, value] of Object.entries(queryParams)) {
    if (key === 'category' && !/^[a-z0-9-]+$/i.test(value)) continue;
    url.searchParams.set(key, value);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, status: res.status, reason: res.status === 429 ? 'rate_limited' : 'upstream_error' };
    }
    const data = await res.json();
    return { ok: true, data, source: 'live' };
  } catch {
    return { ok: false, status: 504, reason: 'network_or_timeout' };
  } finally {
    clearTimeout(timer);
  }
}

export function sanitizeCategorySlug(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const trimmed = input.trim().toLowerCase();
  if (!/^[a-z0-9-]+$/.test(trimmed)) return null;
  if (ALLOWED_CATEGORY_SLUGS.has(trimmed)) return trimmed;
  return null;
}

export interface NormalizedCategorySummary {
  slug: string;
  label: string;
  genrankUrl: string;
  autoDiscovered: boolean;
  totalPrompts: number;
}

export function normalizeLiveCategoriesPayload(raw: unknown): NormalizedCategorySummary[] | null {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  const nestedData = obj?.data && typeof obj.data === 'object' ? (obj.data as Record<string, unknown>) : null;

  const list = Array.isArray(nestedData?.categories)
    ? nestedData.categories
    : Array.isArray(obj?.categories)
      ? obj.categories
      : Array.isArray(raw)
        ? raw
        : null;

  if (!list) return null;

  const mapped: NormalizedCategorySummary[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const rawSlug = typeof rec.slug === 'string'
      ? rec.slug
      : typeof rec.key === 'string'
        ? rec.key
        : typeof rec.id === 'string'
          ? rec.id
          : '';
    const slug = rawSlug.trim().toLowerCase();
    if (!slug || !/^[a-z0-9-]+$/.test(slug)) continue;

    const label =
      typeof rec.label === 'string' && rec.label.trim()
        ? rec.label.trim()
        : typeof rec.name === 'string' && rec.name.trim()
          ? rec.name.trim()
          : slug;

    const rawUrl =
      typeof rec.genrankUrl === 'string'
        ? rec.genrankUrl
        : typeof rec.url === 'string'
          ? rec.url
          : '';
    const safeUrl =
      rawUrl && /^https:\/\/(www\.)?genrank\.com\//i.test(rawUrl)
        ? rawUrl
        : `https://www.genrank.com/ko-kr/c/${slug}`;

    const totalPrompts =
      typeof rec.totalPrompts === 'number'
        ? rec.totalPrompts
        : typeof rec.promptCount === 'number'
          ? rec.promptCount
          : typeof rec.prompt_count === 'number'
            ? rec.prompt_count
            : 0;

    mapped.push({
      slug,
      label,
      genrankUrl: safeUrl,
      autoDiscovered: !ALLOWED_CATEGORY_SLUGS.has(slug),
      totalPrompts,
    });
  }

  return mapped;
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

function parseLiveRankingsResponse(slug: string, raw: unknown): LiveCategoryRankings | null {
  if (!raw || typeof raw !== 'object') return null;
  const root = raw as Record<string, unknown>;
  const dataObj =
    root.data && typeof root.data === 'object' ? (root.data as Record<string, unknown>) : root;

  const rawList = Array.isArray(dataObj.rankings)
    ? dataObj.rankings
    : Array.isArray(dataObj.items)
      ? dataObj.items
      : null;

  if (!rawList) return null;

  const parsed: LiveGenRankItem[] = [];
  for (const entry of rawList) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const rankNum = typeof rec.rank === 'number' ? rec.rank : Number(rec.rank);
    const scoreNum = typeof rec.score === 'number' ? rec.score : Number(rec.score);
    const nameStr = typeof rec.name === 'string' ? rec.name.trim() : '';
    const slugStr =
      typeof rec.slug === 'string' && rec.slug.trim()
        ? rec.slug.trim()
        : typeof rec.id === 'string'
          ? rec.id.trim()
          : '';

    if (!nameStr || !Number.isFinite(rankNum) || rankNum <= 0) continue;

    const prevRaw = rec.previous_rank ?? rec.prev_rank ?? rec.prevRank;
    const prevNum =
      typeof prevRaw === 'number' && Number.isFinite(prevRaw)
        ? prevRaw
        : typeof prevRaw === 'string' && prevRaw.trim() !== '' && Number.isFinite(Number(prevRaw))
          ? Number(prevRaw)
          : null;

    parsed.push({
      id: typeof rec.id === 'string' || typeof rec.id === 'number' ? rec.id : undefined,
      slug: slugStr || nameStr.toLowerCase().replace(/\s+/g, '-'),
      name: nameStr,
      rank: rankNum,
      score: Number.isFinite(scoreNum) ? scoreNum : 0,
      previous_rank: prevNum,
    });
  }

  if (parsed.length === 0) return null;

  parsed.sort((a, b) => a.rank - b.rank);

  const weekStart =
    typeof dataObj.week_start === 'string' && dataObj.week_start.trim()
      ? dataObj.week_start.trim()
      : typeof root.week_start === 'string' && root.week_start.trim()
        ? root.week_start.trim()
        : null;

  const methodologyVersion =
    typeof dataObj.methodology_version === 'string' && dataObj.methodology_version.trim()
      ? dataObj.methodology_version.trim()
      : typeof root.methodology_version === 'string' && root.methodology_version.trim()
        ? root.methodology_version.trim()
        : null;

  return {
    slug,
    rankings: parsed,
    weekStart,
    methodologyVersion,
  };
}

const TARGET_RANKING_SLUGS = [
  'products-baby-strollers',
  'products-baby',
  'products-baby-clothing',
] as const;

export async function getMergedGenRankPayload(): Promise<{
  snapshot: Record<string, unknown>;
  meta: {
    mode: 'live' | 'snapshot';
    fallbackReason: string | null;
    fetchedAt: string;
    weekStart: string | null;
    methodologyVersion: string | null;
    liveRankingsCount: number;
    cacheHit?: boolean;
  };
}> {
  const now = Date.now();
  const hasApiKey = Boolean(process.env.GENRANK_API_KEY?.trim());

  // 1) 메모리 캐시가 신선하면 업스트림을 매 요청마다 부르지 않고 즉시 반환
  if (latestMemoryEntry && now - latestMemoryEntry.checkedAtMs < CACHE_CHECK_INTERVAL_MS) {
    const liveMap = latestMemoryEntry.snapshot.liveRankings as Record<string, unknown> | undefined;
    const liveCount = liveMap ? Object.keys(liveMap).length : 0;
    return {
      snapshot: latestMemoryEntry.snapshot,
      meta: {
        mode: latestMemoryEntry.mode,
        fallbackReason: latestMemoryEntry.mode === 'snapshot' ? 'snapshot_cached' : null,
        fetchedAt: latestMemoryEntry.savedAt,
        weekStart: latestMemoryEntry.weekKey,
        methodologyVersion: latestMemoryEntry.methodologyVersion,
        liveRankingsCount: liveCount,
        cacheHit: true,
      },
    };
  }

  const local = loadLocalSnapshot();
  const localWeekKey = extractIsoWeekKey(local);

  // API 키가 없는 환경에서는 로컬 스냅샷(및 기존 파일 캐시) 반환
  if (!hasApiKey) {
    const fileCached = readWeeklyCacheFile(localWeekKey);
    const entry: CachedWeeklyEntry = fileCached ?? {
      weekKey: localWeekKey,
      savedAt: typeof local.measuredAt === 'string' ? local.measuredAt : new Date(now).toISOString(),
      checkedAtMs: now,
      mode: 'snapshot',
      methodologyVersion: null,
      snapshot: local,
    };
    entry.checkedAtMs = now;
    writeWeeklyCacheFile(entry);
    return {
      snapshot: entry.snapshot,
      meta: {
        mode: 'snapshot',
        fallbackReason: 'snapshot_default',
        fetchedAt: entry.savedAt,
        weekStart: null,
        methodologyVersion: null,
        liveRankingsCount: 0,
        cacheHit: Boolean(fileCached),
      },
    };
  }

  const fetchedAt = new Date(now).toISOString();
  const settled = await Promise.allSettled(
    TARGET_RANKING_SLUGS.map(async (slug) => {
      const res = await fetchGenRankEndpoint(`categories/${slug}/rankings`, {
        language: 'ko',
        limit: '50',
      });
      if (!res.ok) {
        return { slug, ok: false as const, reason: res.reason };
      }
      const parsed = parseLiveRankingsResponse(slug, res.data);
      if (!parsed) {
        return { slug, ok: false as const, reason: 'empty_rankings' };
      }
      return { slug, ok: true as const, parsed };
    })
  );

  const liveRankings: Record<string, LiveCategoryRankings> = {};
  let weekStart: string | null = null;
  let methodologyVersion: string | null = null;
  let firstFailureReason: string | null = null;

  for (const outcome of settled) {
    if (outcome.status === 'fulfilled') {
      const val = outcome.value;
      if (val.ok) {
        liveRankings[val.slug] = val.parsed;
        if (!weekStart && val.parsed.weekStart) weekStart = val.parsed.weekStart;
        if (!methodologyVersion && val.parsed.methodologyVersion) {
          methodologyVersion = val.parsed.methodologyVersion;
        }
      } else if (!firstFailureReason) {
        firstFailureReason = val.reason;
      }
    } else if (!firstFailureReason) {
      firstFailureReason = 'network_or_timeout';
    }
  }

  const liveRankingsCount = Object.keys(liveRankings).length;

  if (liveRankingsCount === 0) {
    // 직전 파일 캐시가 있으면 우선 유지, 없으면 번들 스냅샷 폴백
    const fallbackEntry: CachedWeeklyEntry = latestMemoryEntry ?? {
      weekKey: localWeekKey,
      savedAt: typeof local.measuredAt === 'string' ? local.measuredAt : fetchedAt,
      checkedAtMs: now,
      mode: 'snapshot',
      methodologyVersion: null,
      snapshot: local,
    };
    return {
      snapshot: fallbackEntry.snapshot,
      meta: {
        mode: fallbackEntry.mode,
        fallbackReason: firstFailureReason ?? 'rankings_unavailable',
        fetchedAt,
        weekStart: fallbackEntry.mode === 'live' ? fallbackEntry.weekKey : null,
        methodologyVersion: fallbackEntry.methodologyVersion,
        liveRankingsCount: 0,
        cacheHit: false,
      },
    };
  }

  const newWeekKey = extractIsoWeekKey(local, weekStart);
  const existingForWeek = memoryCacheByWeek.get(newWeekKey) ?? readWeeklyCacheFile(newWeekKey);
  if (existingForWeek && existingForWeek.mode === 'live') {
    existingForWeek.checkedAtMs = now;
    memoryCacheByWeek.set(newWeekKey, existingForWeek);
    latestMemoryEntry = existingForWeek;
    return {
      snapshot: existingForWeek.snapshot,
      meta: {
        mode: 'live',
        fallbackReason: null,
        fetchedAt: existingForWeek.savedAt,
        weekStart: newWeekKey,
        methodologyVersion: existingForWeek.methodologyVersion,
        liveRankingsCount,
        cacheHit: true,
      },
    };
  }

  const payload = {
    ...local,
    mode: 'live',
    liveRankings,
  };

  writeWeeklyCacheFile({
    weekKey: newWeekKey,
    savedAt: fetchedAt,
    checkedAtMs: now,
    mode: 'live',
    methodologyVersion,
    snapshot: payload,
  });

  return {
    snapshot: payload,
    meta: {
      mode: 'live',
      fallbackReason: null,
      fetchedAt,
      weekStart: newWeekKey,
      methodologyVersion,
      liveRankingsCount,
      cacheHit: false,
    },
  };
}

interface RawRankingLike {
  slug: string;
  name: string;
  rank: number;
  prevRank?: number | null;
  previous_rank?: number | null;
  aiScore?: number;
  score?: number;
}

export async function getWeeklyRankShiftPayload(categorySlug?: string | null) {
  const targetSlug = sanitizeCategorySlug(categorySlug) ?? 'products-baby-strollers';
  const { snapshot, meta } = await getMergedGenRankPayload();

  const categories = Array.isArray(snapshot.categories)
    ? (snapshot.categories as Array<Record<string, unknown>>)
    : [];
  const catMeta = categories.find((c) => c.slug === targetSlug);
  const liveMap = (snapshot.liveRankings ?? {}) as Record<string, LiveCategoryRankings>;
  const liveCat = liveMap[targetSlug];

  const weekKey =
    (liveCat?.weekStart && sanitizeWeekKey(liveCat.weekStart)) ||
    (meta.weekStart && sanitizeWeekKey(meta.weekStart)) ||
    extractIsoWeekKey(snapshot);
  const measuredAt =
    typeof snapshot.measuredAt === 'string' && snapshot.measuredAt.length >= 10
      ? snapshot.measuredAt.slice(0, 10)
      : '2026-12-20';
  const genrankUrl =
    typeof catMeta?.genrankUrl === 'string' && catMeta.genrankUrl.startsWith('https://')
      ? catMeta.genrankUrl
      : `https://www.genrank.com/ko-kr/c/${targetSlug}`;
  const categoryLabel =
    typeof catMeta?.label === 'string' && catMeta.label.trim()
      ? catMeta.label.trim()
      : CATEGORY_LABELS[targetSlug] ?? targetSlug;

  const previousEntry = listPreviousCacheWeek(weekKey);
  const prevRankMap = new Map<string, number>();
  let prevTopItem: RawRankingLike | null = null;

  if (previousEntry) {
    const prevLive = (previousEntry.snapshot.liveRankings as Record<string, LiveCategoryRankings> | undefined)?.[targetSlug];
    const prevCats = Array.isArray(previousEntry.snapshot.categories)
      ? (previousEntry.snapshot.categories as Array<Record<string, unknown>>)
      : [];
    const prevCat = prevCats.find((c) => c.slug === targetSlug);
    const prevRows = (prevLive?.rankings ?? (Array.isArray(prevCat?.rankings) ? prevCat.rankings : [])) as RawRankingLike[];
    for (const row of prevRows) {
      if (row && typeof row.slug === 'string' && typeof row.rank === 'number') {
        prevRankMap.set(row.slug, row.rank);
        if (!prevTopItem || row.rank < prevTopItem.rank) prevTopItem = row;
      }
    }
  }

  const currentRows: RawRankingLike[] = liveCat?.rankings?.length
    ? liveCat.rankings.map((r) => ({
        slug: r.slug,
        name: r.name,
        rank: r.rank,
        prevRank: r.previous_rank,
        aiScore: r.score,
      }))
    : (Array.isArray(catMeta?.rankings) ? (catMeta.rankings as RawRankingLike[]) : []);

  let hasPreviousData = previousEntry !== null && prevRankMap.size > 0;
  const computed = currentRows
    .filter((r) => typeof r.rank === 'number' && Number.isFinite(r.rank))
    .sort((a, b) => a.rank - b.rank)
    .map((row) => {
      const apiPrev =
        typeof row.prevRank === 'number'
          ? row.prevRank
          : typeof row.previous_rank === 'number'
            ? row.previous_rank
            : null;
      const effectivePrev = prevRankMap.get(row.slug) ?? apiPrev;
      if (effectivePrev !== null && Number.isFinite(effectivePrev)) {
        hasPreviousData = true;
      }
      const delta = effectivePrev !== null && Number.isFinite(effectivePrev) ? effectivePrev - row.rank : null;
      return {
        slug: row.slug,
        name: row.name,
        rank: row.rank,
        prevRank: effectivePrev ?? null,
        delta,
        aiScore: typeof row.aiScore === 'number' ? row.aiScore : typeof row.score === 'number' ? row.score : 0,
      };
    });

  if (!prevTopItem && hasPreviousData) {
    const prevTopCandidate = computed
      .filter((r) => r.prevRank !== null)
      .sort((a, b) => (a.prevRank ?? 999) - (b.prevRank ?? 999))[0];
    if (prevTopCandidate) {
      prevTopItem = {
        slug: prevTopCandidate.slug,
        name: prevTopCandidate.name,
        rank: prevTopCandidate.prevRank ?? 1,
      };
    }
  }

  const currentTop = computed[0] ?? null;
  const topRisers = computed
    .filter((r) => r.delta !== null && r.delta > 0)
    .sort((a, b) => (b.delta ?? 0) - (a.delta ?? 0) || a.rank - b.rank)
    .slice(0, 3);
  const topFallers = computed
    .filter((r) => r.delta !== null && r.delta < 0)
    .sort((a, b) => (a.delta ?? 0) - (b.delta ?? 0) || a.rank - b.rank)
    .slice(0, 3);

  return {
    categorySlug: targetSlug,
    categoryLabel,
    genrankUrl,
    weekKey,
    measuredAt,
    previousWeekKey: previousEntry?.weekKey ?? null,
    sourceMode: liveCat?.rankings?.length ? ('live' as const) : ('snapshot' as const),
    hasPreviousData,
    topRisers,
    topFallers,
    prevTopSlug: prevTopItem?.slug ?? null,
    currentTopSlug: currentTop?.slug ?? null,
    prevTopName: prevTopItem?.name ?? null,
    currentTopName: currentTop?.name ?? null,
  };
}
