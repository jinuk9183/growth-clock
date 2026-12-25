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

export async function getMergedGenRankPayload(): Promise<{
  snapshot: Record<string, unknown>;
  meta: {
    mode: 'live' | 'snapshot';
    fallbackReason: string | null;
    fetchedAt: string;
  };
}> {
  const local = loadLocalSnapshot();
  const liveAttempt = await fetchGenRankEndpoint('categories', { language: 'ko' });

  if (!liveAttempt.ok) {
    return {
      snapshot: local,
      meta: {
        mode: 'snapshot',
        fallbackReason: liveAttempt.reason,
        fetchedAt: new Date().toISOString(),
      },
    };
  }

  const normalizedCategories = normalizeLiveCategoriesPayload(liveAttempt.data);
  const payload = {
    ...local,
    mode: 'live',
    liveCategoriesPayload: normalizedCategories ?? liveAttempt.data,
  };
  return {
    snapshot: payload,
    meta: {
      mode: 'live',
      fallbackReason: null,
      fetchedAt: new Date().toISOString(),
    },
  };
}
