#!/usr/bin/env node
/**
 * GenRank.com API v2 주간 스냅샷 수집 스크립트
 * 실행: GENRANK_API_KEY=... npm run fetch:snapshot
 * - /categories 목록에서 아기띠·유아가구·장난감 관련 키를 자동 탐색해 병합합니다.
 * - /rankings, /matrix, /citations, /history 데이터를 data/genrank-snapshot.json에 저장합니다.
 * - API 키 미설정·429·네트워크 오류 시 기존 스냅샷을 안전하게 유지하고 종료합니다.
 */

import fs from 'fs';
import path from 'path';

const BASE_URL = (process.env.GENRANK_API_BASE_URL || 'https://www.genrank.com/api/v2').replace(/\/+$/, '');
const API_KEY = (process.env.GENRANK_API_KEY || '').trim();
const SNAPSHOT_FILE = path.resolve(process.cwd(), 'data', 'genrank-snapshot.json');

const CORE_SLUGS = ['products-baby-strollers', 'products-baby', 'products-baby-clothing'];
const DISCOVERY_KEYWORDS = ['baby', 'stroller', 'carseat', 'carrier', 'kids', 'toy', '유아', '아기띠', '유아가구', '장난감'];

function getIsoWeekLabel(date = new Date()) {
  const temp = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((temp.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

async function fetchJson(endpoint, params = {}) {
  const parsed = new URL(`${BASE_URL}/${endpoint}`);
  if (
    parsed.hostname !== 'www.genrank.com' &&
    parsed.hostname !== 'genrank.com' &&
    !parsed.hostname.endsWith('.genrank.com')
  ) {
    throw new Error(`허용되지 않은 호스트입니다: ${parsed.hostname}`);
  }
  for (const [k, v] of Object.entries(params)) {
    parsed.searchParams.set(k, v);
  }
  const res = await fetch(parsed.toString(), {
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 429) {
    throw new Error('HTTP_429_RATE_LIMITED');
  }
  if (!res.ok) {
    throw new Error(`HTTP_${res.status}`);
  }
  return res.json();
}

async function main() {
  const existing = JSON.parse(fs.readFileSync(SNAPSHOT_FILE, 'utf-8'));

  if (!API_KEY) {
    console.log('[fetch-snapshot] GENRANK_API_KEY가 설정되지 않아 기존 스냅샷을 유지합니다.');
    console.log(`[fetch-snapshot] 현재 측정 주: ${existing.measurementWeek}`);
    return;
  }

  console.log(`[fetch-snapshot] GenRank API v2 동기화 시작 (${BASE_URL})`);

  try {
    const categoriesRes = await fetchJson('categories', { language: 'ko' });
    const rawList = Array.isArray(categoriesRes?.data?.categories)
      ? categoriesRes.data.categories
      : Array.isArray(categoriesRes?.categories)
        ? categoriesRes.categories
        : Array.isArray(categoriesRes)
          ? categoriesRes
          : [];

    const discoveredSlugs = rawList
      .filter((item) => {
        const text = `${item.slug ?? item.key ?? ''} ${item.name ?? ''} ${item.label ?? ''}`.toLowerCase();
        return DISCOVERY_KEYWORDS.some((kw) => text.includes(kw));
      })
      .map((item) => String(item.slug ?? item.key ?? '').trim().toLowerCase())
      .filter((s) => s && /^[a-z0-9-]+$/.test(s));

    const targetSlugs = Array.from(new Set([...CORE_SLUGS, ...discoveredSlugs]));
    console.log(`[fetch-snapshot] 탐색된 카테고리 키: ${targetSlugs.join(', ')}`);

    const updatedCategories = [];
    for (const slug of targetSlugs) {
      if (!/^[a-z0-9-]+$/.test(slug)) continue;
      const existingCat = (existing.categories || []).find((c) => c.slug === slug);
      try {
        const [rankings, matrix, citations, history] = await Promise.all([
          fetchJson(`categories/${slug}/rankings`, { language: 'ko' }),
          fetchJson(`categories/${slug}/matrix`, { language: 'ko' }),
          fetchJson(`categories/${slug}/citations`, { language: 'ko' }),
          fetchJson(`categories/${slug}/history`, { language: 'ko' }),
        ]);

        updatedCategories.push({
          ...(existingCat || {
            slug,
            label: slug,
            genrankUrl: `https://www.genrank.com/ko-kr/c/${slug}`,
            autoDiscovered: !CORE_SLUGS.includes(slug),
          }),
          rankings: rankings?.items ?? rankings?.rankings ?? existingCat?.rankings ?? [],
          matrix: matrix?.rows ?? matrix?.matrix ?? existingCat?.matrix ?? [],
          citations: citations?.summary ? { ...existingCat?.citations, ...citations.summary } : (existingCat?.citations ?? {}),
          history: history?.weeks ?? history?.history ?? existingCat?.history ?? [],
        });
      } catch (catErr) {
        console.warn(`[fetch-snapshot] ${slug} 갱신 실패 (${catErr.message}), 기존 데이터 보존`);
        if (existingCat) updatedCategories.push(existingCat);
      }
    }

    const nextSnapshot = {
      ...existing,
      measurementWeek: getIsoWeekLabel(new Date()),
      measuredAt: new Date().toISOString(),
      mode: 'live-snapshot',
      categories: updatedCategories.length > 0 ? updatedCategories : existing.categories,
    };

    fs.writeFileSync(SNAPSHOT_FILE, JSON.stringify(nextSnapshot, null, 2) + '\n', 'utf-8');
    console.log(`[fetch-snapshot] 스냅샷 갱신 완료: ${nextSnapshot.measurementWeek}`);
  } catch (err) {
    console.warn(`[fetch-snapshot] API 호출 중단 (${err.message}). 기존 스냅샷을 무중단 유지합니다.`);
  }
}

main();
