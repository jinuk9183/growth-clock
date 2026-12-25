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
  const allowedPrefixes = ['categories', 'rankings', 'matrix', 'citations', 'history'];
  if (!allowedPrefixes.some((p) => normalizedPath === p || normalizedPath.startsWith(`${p}/`))) {
    return { ok: false, status: 400, reason: 'invalid_endpoint' };
  }

  const url = new URL(`${baseUrl.pathname.replace(/\/+$/, '')}/${normalizedPath}`, baseUrl.origin);
  for (const [key, value] of Object.entries(queryParams)) {
    if (key === 'category' && !/^[a-z0-9-]+$/i.test(value)) continue;
    url.searchParams.set(key, value);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'X-API-Key': apiKey,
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

export async function getMergedGenRankPayload(): Promise<{
  snapshot: Record<string, unknown>;
  meta: {
    mode: 'live' | 'snapshot';
    fallbackReason: string | null;
    fetchedAt: string;
  };
}> {
  const local = loadLocalSnapshot();
  const liveAttempt = await fetchGenRankEndpoint('categories', { locale: 'ko-kr' });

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

  // When live API responds, return snapshot merged with live categories metadata
  // while keeping our schema consistent.
  const payload = {
    ...local,
    mode: 'live',
    liveCategoriesPayload: liveAttempt.data,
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
