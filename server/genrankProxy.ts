import fs from 'fs';
import path from 'path';

const ALLOWED_CATEGORY_SLUGS = new Set([
  'products-baby-strollers',
  'products-baby',
  'products-baby-clothing',
]);

const DEFAULT_BASE_URL = 'https://www.genrank.com/api/v2';
const SNAPSHOT_PATH = path.resolve(process.cwd(), 'data', 'genrank-snapshot.json');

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
  };
}> {
  const local = loadLocalSnapshot();
  const fetchedAt = new Date().toISOString();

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
    return {
      snapshot: local,
      meta: {
        mode: 'snapshot',
        fallbackReason: firstFailureReason ?? 'rankings_unavailable',
        fetchedAt,
        weekStart: null,
        methodologyVersion: null,
        liveRankingsCount: 0,
      },
    };
  }

  const payload = {
    ...local,
    mode: 'live',
    liveRankings,
  };

  return {
    snapshot: payload,
    meta: {
      mode: 'live',
      fallbackReason: null,
      fetchedAt,
      weekStart,
      methodologyVersion,
      liveRankingsCount,
    },
  };
}
