import type { ChildProfile, GrowthLogEntry } from '../types';

const COMPARE_KEY = 'bgc_compare_slugs_v1';
const LOG_KEY = 'bgc_growth_log_v1';
const CHILD_KEY = 'bgc_child_profile_v1';

export function loadCompareSlugs(): string[] {
  try {
    const raw = localStorage.getItem(COMPARE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveCompareSlugs(slugs: string[]): void {
  try {
    localStorage.setItem(COMPARE_KEY, JSON.stringify(Array.from(new Set(slugs)).slice(0, 6)));
  } catch {
    // ignore storage quota failures
  }
}

export function loadGrowthLogs(): GrowthLogEntry[] {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveGrowthLogs(logs: GrowthLogEntry[]): void {
  try {
    localStorage.setItem(LOG_KEY, JSON.stringify(logs.slice(0, 30)));
  } catch {
    // ignore storage quota failures
  }
}

export function loadSavedChildProfile(): ChildProfile | null {
  try {
    const raw = localStorage.getItem(CHILD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ChildProfile>;
    if (
      (parsed.sex === 'male' || parsed.sex === 'female') &&
      typeof parsed.ageMonths === 'number' &&
      typeof parsed.heightCm === 'number' &&
      typeof parsed.weightKg === 'number' &&
      typeof parsed.birthDate === 'string'
    ) {
      return {
        ...(parsed as ChildProfile),
        name: typeof parsed.name === 'string' ? parsed.name.slice(0, 16) : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveChildProfile(profile: ChildProfile): void {
  try {
    localStorage.setItem(CHILD_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}
