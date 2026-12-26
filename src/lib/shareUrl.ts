import { ageMonthsToBirthDate } from './growth';
import type { ChildProfile, Sex } from '../types';

export interface ParsedShareQuery {
  child: Partial<ChildProfile> | null;
  categorySlug: string | null;
  itemSlug: string | null;
}

const VALID_CATEGORIES = new Set([
  'products-baby-strollers',
  'products-baby',
  'products-baby-clothing',
]);

export function parseShareQueryFromWindow(): ParsedShareQuery {
  if (typeof window === 'undefined') {
    return { child: null, categorySlug: null, itemSlug: null };
  }
  const params = new URLSearchParams(window.location.search);
  const g = params.get('g')?.toUpperCase();
  const mRaw = params.get('m');
  const hRaw = params.get('h');
  const wRaw = params.get('w');
  const cRaw = params.get('c')?.trim().toLowerCase() ?? null;
  const itemRaw = params.get('item')?.trim().toLowerCase() ?? null;

  const partial: Partial<ChildProfile> = {};
  if (g === 'M' || g === 'F') {
    partial.sex = g === 'M' ? ('male' as Sex) : ('female' as Sex);
  }
  if (mRaw !== null) {
    const m = Number(mRaw);
    if (Number.isFinite(m) && m >= 0 && m <= 216) {
      const rounded = Math.round(m);
      partial.ageMonths = rounded;
      partial.birthDate = ageMonthsToBirthDate(rounded);
    }
  }
  if (hRaw !== null) {
    const h = Number(hRaw);
    if (Number.isFinite(h) && h >= 40 && h <= 190) {
      partial.heightCm = Math.round(h * 10) / 10;
    }
  }
  if (wRaw !== null) {
    const w = Number(wRaw);
    if (Number.isFinite(w) && w >= 2 && w <= 95) {
      partial.weightKg = Math.round(w * 10) / 10;
    }
  }

  const hasChild = Object.keys(partial).length > 0;
  const categorySlug = cRaw && VALID_CATEGORIES.has(cRaw) ? cRaw : null;
  const itemSlug = itemRaw && /^[a-z0-9-]+$/.test(itemRaw) ? itemRaw : null;

  return {
    child: hasChild ? partial : null,
    categorySlug,
    itemSlug,
  };
}

export function buildShareUrl(
  child: ChildProfile,
  categorySlug: string,
  itemSlug: string | null
): string {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://growth-clock-xivw.vercel.app';
  const url = new URL(`/c/${categorySlug}`, origin);
  url.searchParams.set('g', child.sex === 'male' ? 'M' : 'F');
  url.searchParams.set('m', String(Math.round(child.ageMonths)));
  url.searchParams.set('h', String(child.heightCm));
  url.searchParams.set('w', String(child.weightKg));
  if (itemSlug && /^[a-z0-9-]+$/.test(itemSlug)) {
    url.searchParams.set('item', itemSlug);
  }
  return url.toString();
}

export async function copyTextSafely(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
