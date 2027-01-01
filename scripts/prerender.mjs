#!/usr/bin/env node
/**
 * SSG 프리렌더 스크립트 (scripts/prerender.mjs)
 * - 홈(/), 카테고리별(/c/:slug), 제품별(/item/:slug) 정적 HTML을 dist/에 생성합니다.
 * - 기본 기준(남아 14개월 · 79.5cm · 10.6kg)으로 질병관리청 2017 성장도표 교차점을 실제 계산해
 *   <div id="root"> 상단에 졸업 연월·남은 개월·하루 비용·병목 기준·새 사실 3가지·졸업 뒤 할 일을 삽입합니다.
 * - 페이지마다 고유 <title>, <meta name="description">, og:title, og:description, og:image, canonical을 삽입합니다.
 * - sitemap.xml 과 robots.txt 를 함께 생성합니다 (noindex 금지).
 */

import fs from 'fs';
import path from 'path';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const SITE_URL = (process.env.SITE_URL || 'https://growth-clock-xivw.vercel.app').replace(/\/+$/, '');
const KDCA_DATA_URL = 'https://www.data.go.kr/data/15076588/fileData.do';
const KDCA_HOME_URL = 'https://knhanes.kdca.go.kr/knhanes/grtcht/main.do';
const USE_MOMENT_COPY =
  '내일 유모차·카시트·아기띠를 결제하거나 당근에서 중고로 사기 전날 밤, 우리 아이 키·몸무게로 몇 달 더 쓸 수 있는지와 하루당 실제 비용을 10초 만에 견주는 부모를 위해 만들었습니다.';
const GENRANK_CATEGORY_URLS = {
  'products-baby-strollers': 'https://www.genrank.com/ko-kr/c/products-baby-strollers',
  'products-baby': 'https://www.genrank.com/ko-kr/c/products-baby',
  'products-baby-clothing': 'https://www.genrank.com/ko-kr/c/products-baby-clothing',
};

function getMeasurementLabel(snapshot) {
  const liveWeeks = Object.values(snapshot.liveRankings || {})
    .map((entry) => entry && entry.weekStart)
    .filter(Boolean)
    .sort()
    .reverse();
  if (snapshot.weekStart && String(snapshot.weekStart).trim()) {
    return String(snapshot.weekStart).trim();
  }
  if (liveWeeks.length > 0) {
    return String(liveWeeks[0]).trim();
  }
  const week = String(snapshot.measurementWeek || '2026-W52').trim();
  const datePart = typeof snapshot.measuredAt === 'string' && snapshot.measuredAt.length >= 10
    ? snapshot.measuredAt.slice(0, 10)
    : '2026-12-20';
  return week.includes(datePart) ? week : `${week} · ${datePart}`;
}

function getCategoryGenRankUrl(categorySlug, candidateUrl) {
  const fallback = GENRANK_CATEGORY_URLS[categorySlug] || GENRANK_CATEGORY_URLS['products-baby-strollers'];
  if (!candidateUrl || typeof candidateUrl !== 'string') return fallback;
  try {
    const parsed = new URL(candidateUrl);
    const p = parsed.pathname.replace(/\/+$/, '');
    if ((parsed.hostname === 'www.genrank.com' || parsed.hostname === 'genrank.com') && p && p !== '/ko-kr') {
      return parsed.toString();
    }
  } catch {
    // fallback
  }
  return fallback;
}

const DEFAULT_CHILD = {
  sex: 'male',
  label: '남아 14개월 · 79.5cm · 10.6kg',
  ageMonths: 14,
  heightCm: 79.5,
  weightKg: 10.6,
};

const PERCENTILE_LEVELS = [
  { key: 'p3', value: 3 },
  { key: 'p10', value: 10 },
  { key: 'p25', value: 25 },
  { key: 'p50', value: 50 },
  { key: 'p75', value: 75 },
  { key: 'p90', value: 90 },
  { key: 'p97', value: 97 },
];

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatKrw(value) {
  return `${Math.round(Number(value) || 0).toLocaleString('ko-KR')}원`;
}

function formatShortDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}년 ${m}월`;
}

function addMonthsToDate(months, from = new Date()) {
  return new Date(from.getTime() + months * 30.4375 * 24 * 60 * 60 * 1000);
}

function interpolateAnchorRow(points, ageMonths) {
  if (ageMonths <= points[0].m) return points[0];
  const last = points[points.length - 1];
  if (ageMonths >= last.m) return last;

  for (let i = 0; i < points.length - 1; i += 1) {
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

function valueAtPercentile(row, percentile) {
  const clamped = Math.max(1, Math.min(99, percentile));
  if (clamped <= 3) {
    const slope = (row.p10 - row.p3) / 7;
    return Math.max(0.5, row.p3 - (3 - clamped) * slope * 0.7);
  }
  if (clamped >= 97) {
    const slope = (row.p97 - row.p90) / 7;
    return row.p97 + (clamped - 97) * slope * 0.7;
  }

  for (let i = 0; i < PERCENTILE_LEVELS.length - 1; i += 1) {
    const low = PERCENTILE_LEVELS[i];
    const high = PERCENTILE_LEVELS[i + 1];
    if (clamped >= low.value && clamped <= high.value) {
      const t = (clamped - low.value) / (high.value - low.value);
      return row[low.key] + (row[high.key] - row[low.key]) * t;
    }
  }
  return row.p50;
}

function estimatePercentile(points, ageMonths, measuredValue) {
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

  for (let i = 0; i < PERCENTILE_LEVELS.length - 1; i += 1) {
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

function findCrossingAgeMonths(points, percentile, limitValue) {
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

function evaluateProduct(product, rankingItem, kdca, child = DEFAULT_CHILD) {
  if (!product || product.specStatus !== 'registered' || (!product.maxHeightCm && !product.maxWeightKg && !product.maxMonths)) {
    return {
      product,
      rankingItem,
      status: 'unregistered',
      remainingMonths: null,
      graduationDate: null,
      graduationText: '공식 한도 미등록',
      dailyCostKrw: null,
      limitingFactor: 'none',
      limitingDetail: '제조사 공식 신장·체중 상한 미등록',
      sellDateText: null,
    };
  }

  const heightSeries = kdca.heightCm[child.sex];
  const weightSeries = kdca.weightKg[child.sex];
  const heightPct = estimatePercentile(heightSeries, child.ageMonths, child.heightCm);
  const weightPct = estimatePercentile(weightSeries, child.ageMonths, child.weightKg);

  const candidates = [];
  if (product.maxHeightCm) {
    const age = findCrossingAgeMonths(heightSeries, heightPct, product.maxHeightCm);
    if (age !== null) {
      candidates.push({ factor: 'height', age, detail: `신장 한도 ${product.maxHeightCm}cm 먼저 도달` });
    }
  }
  if (product.maxWeightKg) {
    const age = findCrossingAgeMonths(weightSeries, weightPct, product.maxWeightKg);
    if (age !== null) {
      candidates.push({ factor: 'weight', age, detail: `체중 한도 ${product.maxWeightKg}kg 먼저 도달` });
    }
  }
  if (product.maxMonths) {
    candidates.push({ factor: 'age', age: product.maxMonths, detail: `권장 월령 ${product.maxMonths}개월 기준 도달` });
  }

  candidates.sort((a, b) => a.age - b.age);
  const earliest = candidates[0] || null;
  if (!earliest) {
    return {
      product,
      rankingItem,
      status: 'unregistered',
      remainingMonths: null,
      graduationDate: null,
      graduationText: '한도 미등록',
      dailyCostKrw: null,
      limitingFactor: 'none',
      limitingDetail: '한도 미등록',
      sellDateText: null,
    };
  }

  const remainingMonths = Math.round((earliest.age - child.ageMonths) * 10) / 10;
  const graduationDate = addMonthsToDate(Math.max(0, remainingMonths));
  const dailyCostKrw =
    product.priceKrw > 0 && remainingMonths > 0.5
      ? Math.round(product.priceKrw / (remainingMonths * 30.4375))
      : null;
  const sellDate =
    remainingMonths > 0
      ? new Date(Math.max(Date.now(), graduationDate.getTime() - 90 * 24 * 60 * 60 * 1000))
      : null;

  const graduationText =
    remainingMonths <= 0
      ? '이미 사용 한도 도달'
      : `${formatShortDate(graduationDate)}까지 · ${remainingMonths.toFixed(1)}개월 남음`;

  return {
    product,
    rankingItem,
    status: remainingMonths <= 0 ? 'expired' : remainingMonths <= 6 ? 'soon' : 'safe',
    remainingMonths,
    graduationDate,
    graduationText,
    dailyCostKrw,
    limitingFactor: earliest.factor,
    limitingDetail: earliest.detail,
    sellDateText: sellDate ? formatShortDate(sellDate) : null,
  };
}

function formatLimitText(product) {
  if (!product || product.specStatus !== 'registered') {
    return '한도 미등록';
  }
  const parts = [];
  if (product.maxHeightCm) parts.push(`최대 신장 ${product.maxHeightCm}cm`);
  if (product.maxWeightKg) parts.push(`최대 체중 ${product.maxWeightKg}kg`);
  if (product.maxMonths) parts.push(`권장 ${product.maxMonths}개월`);
  return parts.length > 0 ? parts.join(' · ') : '한도 미등록';
}

function buildSourceFooterHtml(measurementLabel, genrankUrl, linkLabel = 'GenRank.com 개별 페이지') {
  return `
      <footer style="margin-top:24px;padding-top:16px;border-top:1px solid #E5DFD3;font-size:13px;color:#545B56;">
        <p style="line-height:1.8;">
          GenRank 개별 출처: <a href="${escapeHtml(genrankUrl)}" target="_blank" rel="noopener noreferrer" style="color:#1B4332;font-weight:600;">${escapeHtml(linkLabel)}</a> (측정 주 ${escapeHtml(measurementLabel)})
          <br />
          개별 카테고리 바로가기:
          <a href="${GENRANK_CATEGORY_URLS['products-baby-strollers']}" target="_blank" rel="noopener noreferrer" style="color:#1B4332;">유모차·카시트</a> ·
          <a href="${GENRANK_CATEGORY_URLS['products-baby']}" target="_blank" rel="noopener noreferrer" style="color:#1B4332;">유아용품(아기띠)</a> ·
          <a href="${GENRANK_CATEGORY_URLS['products-baby-clothing']}" target="_blank" rel="noopener noreferrer" style="color:#1B4332;">유아동 의류</a>
          <br />
          성장도표 기준: 질병관리청 × 대한소아청소년과학회 2017 소아청소년 성장도표
          (<a href="${KDCA_DATA_URL}" target="_blank" rel="noopener noreferrer" style="color:#1B4332;">공공데이터포털 15076588</a> /
          <a href="${KDCA_HOME_URL}" target="_blank" rel="noopener noreferrer" style="color:#1B4332;">질병관리청 성장도표 안내</a>)
        </p>
      </footer>`;
}

function getCategoryProducts(categorySlug, limitsMap) {
  return Object.values(limitsMap).filter((p) => p.categoryKey === categorySlug);
}

function extractSizeNum(slug) {
  const m = String(slug).match(/kids-size-(\d+)/);
  return m ? Number(m[1]) : 999;
}

function buildCategoryFactsHtml(categorySlug, evaluatedList) {
  const active = evaluatedList.filter((e) => e.remainingMonths !== null && e.remainingMonths > 0);
  if (active.length === 0) return '';

  const isClothing = categorySlug === 'products-baby-clothing';
  let heightCount = 0;
  let weightCount = 0;
  let ageCount = 0;
  for (const e of active) {
    if (e.limitingFactor === 'height') heightCount += 1;
    else if (e.limitingFactor === 'weight') weightCount += 1;
    else if (e.limitingFactor === 'age') ageCount += 1;
  }

  const shortest = [...active].sort((a, b) => a.remainingMonths - b.remainingMonths)[0];
  const longest = [...active].sort((a, b) => b.remainingMonths - a.remainingMonths)[0];

  const priced = active.filter((e) => e.dailyCostKrw !== null);
  const topAiPriced = priced
    .filter((e) => e.rankingItem && e.rankingItem.rank != null)
    .sort((a, b) => a.rankingItem.rank - b.rankingItem.rank);
  const aiTop1 = topAiPriced[0] || null;
  const aiTop3 = topAiPriced.filter((e) => e.rankingItem.rank <= 3);
  const priciestTop3 = aiTop3.length > 0 ? [...aiTop3].sort((a, b) => b.dailyCostKrw - a.dailyCostKrw)[0] : null;

  let fact1 = '';
  if (isClothing) {
    const rec = active.find((e) => e.remainingMonths >= 6) || active[0];
    fact1 = `<strong>지금 살 추천 표준 호수:</strong> ${escapeHtml(rec.product.name)} (${escapeHtml(rec.graduationText)})`;
  } else if (priced.length >= 2) {
    const sortedCost = [...priced].sort((a, b) => b.dailyCostKrw - a.dailyCostKrw);
    const priciest = sortedCost[0];
    const cheapest = sortedCost[sortedCost.length - 1];
    const ratio = (priciest.dailyCostKrw / cheapest.dailyCostKrw).toFixed(1);
    fact1 = `<strong>같은 AI 추천인데 하루 실제 비용 최대 ${escapeHtml(ratio)}배 차이:</strong> ${escapeHtml(priciest.product.name)} (${priciest.remainingMonths.toFixed(1)}개월 · 하루 ${escapeHtml(formatKrw(priciest.dailyCostKrw))}) vs ${escapeHtml(cheapest.product.name)} (${cheapest.remainingMonths.toFixed(1)}개월 · 하루 ${escapeHtml(formatKrw(cheapest.dailyCostKrw))})`;
  } else if (priced.length > 0) {
    const cheapest = [...priced].sort((a, b) => a.dailyCostKrw - b.dailyCostKrw)[0];
    fact1 = `<strong>최저 하루당 비용:</strong> ${escapeHtml(cheapest.product.name)} · 하루 ${escapeHtml(formatKrw(cheapest.dailyCostKrw))}`;
  }

  const fact2 = `<strong>가장 빠른 졸업 vs 최장 사용:</strong> ${escapeHtml(shortest.product.name)} ${shortest.remainingMonths.toFixed(1)}개월 vs ${escapeHtml(longest.product.name)} ${longest.remainingMonths.toFixed(1)}개월`;
  const fact3 = `<strong>먼저 막히는 병목 기준:</strong> 신장 한도 ${heightCount}개 · 체중 한도 ${weightCount}개 · 권장 월령 ${ageCount}개 (등록·사용 가능 ${active.length}개 기준)`;

  return `
      <section style="margin-top:16px;padding:16px;background:#FFFFFF;border:1px solid #E5DFD3;border-radius:10px;">
        <h2 style="font-size:16px;color:#1F2421;margin:0 0 8px;">데이터로 드러난 새 사실 3가지 (${escapeHtml(DEFAULT_CHILD.label)} 기준)</h2>
        <ul style="margin:0;padding-left:20px;line-height:1.75;font-size:14px;color:#1F2421;">
          ${fact1 ? `<li>${fact1}</li>` : ''}
          <li>${fact2}</li>
          <li>${fact3}</li>
        </ul>
      </section>`;
}

function buildNextActionSummaryHtml() {
  return `
      <section style="margin-top:16px;padding:16px;background:#F4EFE6;border:1px solid #E5DFD3;border-radius:10px;">
        <h2 style="font-size:16px;color:#1F2421;margin:0 0 8px;">졸업 뒤 바로 할 일 &amp; 재방문 활용</h2>
        <ul style="margin:0;padding-left:20px;line-height:1.75;font-size:14px;color:#1F2421;">
          <li><strong>재방문 활용(성장 기록 변화 추적):</strong> 성장 기록 저장 시 직전 측정 대비 키(+cm)·몸무게(+kg)·졸업일(±N개월) 변화를 추적하고, 6개월 이내 졸업 임박 제품에 <strong>D-XX</strong> 배지를 띄웁니다.</li>
          <li><strong>D-90·D-Day .ics 알림:</strong> 졸업일 D-Day와 졸업 90일 전 판매 타이밍 알림 2건을 캘린더(.ics)에 함께 저장합니다.</li>
          <li><strong>당근 판매 글 초안 복사:</strong> 정가·예상 사용 개월·권장 정리 시점(졸업 D-90)만 사실대로 채워 복사합니다(중고 시세 추정 없음).</li>
          <li><strong>물려주기·가족 공유 요약 &amp; 조건 링크:</strong> 아이 키·몸무게와 졸업일을 한 문단 요약 또는 공유 URL로 전달합니다.</li>
          <li><strong>다음 단계 갈아타기 추천:</strong> 현재 제품보다 오래 쓰는 상위/대안 모델 1~2개를 바로 비교합니다.</li>
        </ul>
      </section>`;
}

function buildHomeBodyHtml(snapshot, limitsMap, clothingBrands, kdca) {
  const categories = snapshot.categories || [];
  const strollerCat = categories.find((c) => c.slug === 'products-baby-strollers');
  const carrierCat = categories.find((c) => c.slug === 'products-baby');
  const clothingCat = categories.find((c) => c.slug === 'products-baby-clothing');

  const strollerRankMap = new Map((strollerCat?.rankings || []).map((r) => [r.slug, r]));
  const carrierRankMap = new Map((carrierCat?.rankings || []).map((r) => [r.slug, r]));

  const strollerEvals = getCategoryProducts('products-baby-strollers', limitsMap).map((spec) =>
    evaluateProduct(spec, strollerRankMap.get(spec.slug) || null, kdca)
  );
  const carrierEvals = getCategoryProducts('products-baby', limitsMap).map((spec) =>
    evaluateProduct(spec, carrierRankMap.get(spec.slug) || null, kdca)
  );
  const clothingEvals = getCategoryProducts('products-baby-clothing', limitsMap)
    .sort((a, b) => extractSizeNum(a.slug) - extractSizeNum(b.slug))
    .map((spec) => evaluateProduct(spec, null, kdca));

  const strollerTop3 = strollerEvals
    .filter((e) => e.rankingItem && e.rankingItem.rank <= 3)
    .sort((a, b) => a.rankingItem.rank - b.rankingItem.rank);
  const carrierTop2 = carrierEvals
    .filter((e) => e.rankingItem && e.rankingItem.rank <= 2)
    .sort((a, b) => a.rankingItem.rank - b.rankingItem.rank);
  const clothingRec =
    clothingEvals.find((e) => e.remainingMonths !== null && e.remainingMonths >= 6) || clothingEvals[0];

  const measurementLabel = getMeasurementLabel(snapshot);

  const defaultResultRows = [
    ...strollerTop3,
    ...carrierTop2,
    ...(clothingRec ? [clothingRec] : []),
  ]
    .map((e) => {
      const rankTag = e.rankingItem
        ? `AI #${e.rankingItem.rank}${e.rankingItem.aiScore ? ` (${Number(e.rankingItem.aiScore).toFixed(1)}점)` : ''}`
        : 'KS K 0051 표준';
      const costText = e.dailyCostKrw !== null ? ` · 하루 ${formatKrw(e.dailyCostKrw)}` : '';
      const itemSourceUrl = getCategoryGenRankUrl(e.product.categoryKey, e.rankingItem?.genrankUrl);
      return `<li><a href="/item/${escapeHtml(e.product.slug)}" style="color:#1B4332;font-weight:600;">${escapeHtml(e.product.name)}</a> (${escapeHtml(rankTag)}) → <strong>${escapeHtml(e.graduationText)}</strong>${escapeHtml(costText)} · ${escapeHtml(e.limitingDetail)} · <a href="${escapeHtml(itemSourceUrl)}" target="_blank" rel="noopener noreferrer" style="color:#1B4332;font-size:12px;">GenRank 출처</a></li>`;
    })
    .join('');

  const categoryLinks = categories
    .map((cat) => {
      if (cat.slug === 'products-baby-clothing') {
        return `<a href="/c/${escapeHtml(cat.slug)}" style="margin-right:16px;color:#1B4332;font-weight:600;">${escapeHtml(cat.label)} (표준 ${clothingEvals.length}개 호수 · AI 브랜드 ${(cat.rankings || []).length}곳)</a>`;
      }
      const totalCount = getCategoryProducts(cat.slug, limitsMap).length;
      return `<a href="/c/${escapeHtml(cat.slug)}" style="margin-right:16px;color:#1B4332;font-weight:600;">${escapeHtml(cat.label)} (${totalCount}개)</a>`;
    })
    .join('');

  const brandPreview = (clothingCat?.rankings || [])
    .slice(0, 6)
    .map((item) => {
      const meta = clothingBrands[item.slug];
      return `AI #${item.rank} ${meta?.brandName ?? item.brand} (${meta?.fitLabel ?? '실측 미등록'})`;
    })
    .join(' · ');

  return `
    <main style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:Pretendard,sans-serif;color:#1F2421;">
      <p style="font-size:13px;color:#545B56;margin:0 0 8px;">
        측정 주 ${escapeHtml(measurementLabel)} · 출처:
        <a href="${GENRANK_CATEGORY_URLS['products-baby-strollers']}" target="_blank" rel="noopener noreferrer" style="color:#1B4332;font-weight:600;">GenRank 유모차·카시트</a> ·
        <a href="${GENRANK_CATEGORY_URLS['products-baby']}" target="_blank" rel="noopener noreferrer" style="color:#1B4332;font-weight:600;">GenRank 유아용품</a> ·
        <a href="${GENRANK_CATEGORY_URLS['products-baby-clothing']}" target="_blank" rel="noopener noreferrer" style="color:#1B4332;font-weight:600;">GenRank 유아동 의류</a>
      </p>
      <h1 style="font-size:28px;line-height:1.3;margin:0 0 12px;">AI가 1위로 추천한 그 육아템, 우리 아이는 몇 달 뒤에 작아질까요?</h1>
      <p style="font-size:15px;line-height:1.65;color:#1F2421;margin:0 0 10px;font-weight:500;">
        ${escapeHtml(USE_MOMENT_COPY)}
      </p>
      <p style="font-size:14px;line-height:1.6;color:#545B56;margin:0 0 16px;">
        질병관리청 2017 소아청소년 성장도표와 GenRank.com AI 추천 순위를 결합해 카시트·유모차 ${strollerEvals.length}개, 아기띠 ${carrierEvals.length}개의 남은 사용 개월 수·하루당 실제 비용과 유아동 의류 KS 표준 호수(80~140호)별 착용 기간을 계산합니다.
      </p>
      <nav aria-label="카테고리" style="margin-bottom:20px;">${categoryLinks}</nav>

      <section style="padding:18px;background:#FFFFFF;border:2px solid #1B4332;border-radius:10px;">
        <h2 style="font-size:18px;color:#1B4332;margin:0 0 8px;">기본 기준 실제 계산 결과 (${escapeHtml(DEFAULT_CHILD.label)})</h2>
        <p style="font-size:13px;color:#545B56;margin:0 0 10px;">현재 브라우저에서 키·몸무게·월령을 바꾸면 성장곡선 교차점과 졸업일·하루 비용이 즉시 다시 계산됩니다.</p>
        <ul style="margin:0;padding-left:20px;line-height:1.85;font-size:14px;">${defaultResultRows}</ul>
      </section>

      ${buildCategoryFactsHtml('products-baby-strollers', strollerEvals)}
      ${buildNextActionSummaryHtml()}

      <section style="margin-top:20px;">
        <h2 style="font-size:17px;color:#1F2421;margin:0 0 6px;">유아동 의류 AI 추천 브랜드 후보군 미리보기</h2>
        <p style="font-size:13px;color:#545B56;margin:0;">
          ${escapeHtml(brandPreview)} ·
          <a href="${GENRANK_CATEGORY_URLS['products-baby-clothing']}" target="_blank" rel="noopener noreferrer" style="color:#1B4332;">GenRank 유아동 의류 출처 (${escapeHtml(measurementLabel)})</a>
        </p>
      </section>
      ${buildSourceFooterHtml(measurementLabel, GENRANK_CATEGORY_URLS['products-baby-strollers'], 'GenRank 유모차·카시트 페이지')}
    </main>`;
}

function buildCategoryBodyHtml(cat, snapshot, limitsMap, clothingBrands, kdca) {
  if (cat.slug === 'products-baby-clothing') {
    const sizeEvals = getCategoryProducts(cat.slug, limitsMap)
      .sort((a, b) => extractSizeNum(a.slug) - extractSizeNum(b.slug))
      .map((spec) => evaluateProduct(spec, null, kdca));

    const sizeRows = sizeEvals
      .map(
        (e) => `
          <tr>
            <td style="padding:8px;border-bottom:1px solid #E5DFD3;font-weight:600;">
              <a href="/item/${escapeHtml(e.product.slug)}" style="color:#1F2421;">${escapeHtml(e.product.name)}</a>
            </td>
            <td style="padding:8px;border-bottom:1px solid #E5DFD3;">${escapeHtml(e.graduationText)}</td>
            <td style="padding:8px;border-bottom:1px solid #E5DFD3;">${escapeHtml(e.product.subType)}</td>
            <td style="padding:8px;border-bottom:1px solid #E5DFD3;">${escapeHtml(e.limitingDetail)}</td>
          </tr>`
      )
      .join('');

    const matrixBySlug = new Map((cat.matrix || []).map((row) => [row.slug, row]));
    const brandRows = (cat.rankings || [])
      .map((item) => {
        const meta = clothingBrands[item.slug];
        const mRow = matrixBySlug.get(item.slug);
        return `
          <tr>
            <td style="padding:8px;border-bottom:1px solid #E5DFD3;">#${escapeHtml(item.rank)}</td>
            <td style="padding:8px;border-bottom:1px solid #E5DFD3;font-weight:600;">${escapeHtml(meta?.brandName ?? item.brand)}</td>
            <td style="padding:8px;border-bottom:1px solid #E5DFD3;">${mRow ? `±${escapeHtml(mRow.spread)}위` : '편차 미집계'}</td>
            <td style="padding:8px;border-bottom:1px solid #E5DFD3;">${escapeHtml(meta?.fitLabel ?? '실측 미등록')}</td>
          </tr>`;
      })
      .join('');

    const measurementLabel = getMeasurementLabel(snapshot);
    const catUrl = getCategoryGenRankUrl(cat.slug, cat.genrankUrl);
    return `
      <main style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:Pretendard,sans-serif;color:#1F2421;">
        <p style="font-size:13px;color:#545B56;margin:0 0 8px;">
          <a href="/" style="color:#1B4332;">몇 달 더 쓰나요?</a> · 측정 주 ${escapeHtml(measurementLabel)} ·
          <a href="${escapeHtml(catUrl)}" target="_blank" rel="noopener noreferrer" style="color:#1B4332;font-weight:600;">출처: GenRank.com (${escapeHtml(cat.label)})</a>
        </p>
        <h1 style="font-size:28px;line-height:1.3;margin:0 0 12px;">유아동 의류 표준 호수 계산기 (80~140호) &amp; AI 추천 브랜드</h1>
        <p style="font-size:15px;line-height:1.65;color:#1F2421;margin:0 0 10px;font-weight:500;">
          ${escapeHtml(USE_MOMENT_COPY)}
        </p>
        <p style="font-size:14px;line-height:1.6;color:#545B56;margin:0 0 16px;">
          한국 KS 아동복 치수 기준(KS K 0051)과 질병관리청 2017 성장도표로 80·90·100·110·120·130·140호별 착용 가능 기간을 계산하고, GenRank AI 추천 브랜드 ${(cat.rankings || []).length}곳 후보를 함께 확인합니다.
        </p>
        ${buildCategoryFactsHtml(cat.slug, sizeEvals)}
        <h2 style="font-size:18px;margin:20px 0 8px;">표준 호수별 실제 계산 결과 (${escapeHtml(DEFAULT_CHILD.label)})</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;text-align:left;margin-bottom:24px;">
          <thead>
            <tr style="border-bottom:1px solid #1F2421;">
              <th style="padding:8px;">호수</th>
              <th style="padding:8px;">예상 착용 종료</th>
              <th style="padding:8px;">기준 신장 · 체중</th>
              <th style="padding:8px;">먼저 오는 기준</th>
            </tr>
          </thead>
          <tbody>${sizeRows}</tbody>
        </table>
        <h2 style="font-size:18px;margin:0 0 8px;">GenRank AI 추천 브랜드 후보군</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;text-align:left;">
          <thead>
            <tr style="border-bottom:1px solid #1F2421;">
              <th style="padding:8px;">AI 순위</th>
              <th style="padding:8px;">브랜드</th>
              <th style="padding:8px;">AI 6곳 편차</th>
              <th style="padding:8px;">핏/사이즈 성향</th>
            </tr>
          </thead>
          <tbody>${brandRows}</tbody>
        </table>
        ${buildNextActionSummaryHtml()}
        ${buildSourceFooterHtml(measurementLabel, catUrl, `GenRank ${cat.label} 페이지`)}
      </main>`;
  }

  const rankMap = new Map((cat.rankings || []).map((item) => [item.slug, item]));
  const catEvals = getCategoryProducts(cat.slug, limitsMap)
    .map((spec) => evaluateProduct(spec, rankMap.get(spec.slug) || null, kdca))
    .sort((a, b) => {
      const ar = a.rankingItem?.rank ?? 9999;
      const br = b.rankingItem?.rank ?? 9999;
      if (ar !== br) return ar - br;
      return a.product.name.localeCompare(b.product.name, 'ko');
    });

  const rows = catEvals
    .map((e) => {
      const costText = e.dailyCostKrw !== null ? formatKrw(e.dailyCostKrw) : '—';
      return `
        <tr>
          <td style="padding:8px;border-bottom:1px solid #E5DFD3;">${e.rankingItem ? `#${escapeHtml(e.rankingItem.rank)}` : '미집계'}</td>
          <td style="padding:8px;border-bottom:1px solid #E5DFD3;">
            <a href="/item/${escapeHtml(e.product.slug)}" style="color:#1F2421;font-weight:600;">${escapeHtml(e.product.name)}</a>
          </td>
          <td style="padding:8px;border-bottom:1px solid #E5DFD3;">${escapeHtml(e.graduationText)}</td>
          <td style="padding:8px;border-bottom:1px solid #E5DFD3;">${escapeHtml(costText)}</td>
          <td style="padding:8px;border-bottom:1px solid #E5DFD3;">${escapeHtml(e.limitingDetail)}</td>
        </tr>`;
    })
    .join('');

  const measurementLabel = getMeasurementLabel(snapshot);
  const catUrl = getCategoryGenRankUrl(cat.slug, cat.genrankUrl);

  return `
    <main style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:Pretendard,sans-serif;color:#1F2421;">
      <p style="font-size:13px;color:#545B56;margin:0 0 8px;">
        <a href="/" style="color:#1B4332;">몇 달 더 쓰나요?</a> · 측정 주 ${escapeHtml(measurementLabel)} ·
        <a href="${escapeHtml(catUrl)}" target="_blank" rel="noopener noreferrer" style="color:#1B4332;font-weight:600;">출처: GenRank.com (${escapeHtml(cat.label)})</a>
      </p>
      <h1 style="font-size:28px;line-height:1.3;margin:0 0 12px;">${escapeHtml(cat.label)} 졸업 시계 &amp; 하루당 비용 비교</h1>
      <p style="font-size:15px;line-height:1.65;color:#1F2421;margin:0 0 10px;font-weight:500;">
        ${escapeHtml(USE_MOMENT_COPY)}
      </p>
      <p style="font-size:14px;line-height:1.6;color:#545B56;margin:0 0 16px;">
        ${escapeHtml(cat.label)} 총 ${catEvals.length}개 모델(GenRank.com AI 추천 집계 ${(cat.rankings || []).length}개 포함)을 기본 기준(${escapeHtml(DEFAULT_CHILD.label)})으로 계산했습니다.
        AI 인용 출처 ${escapeHtml(cat.citations?.totalCitations ?? 0)}건 중 공식 사용 한도 언급 비율은 ${Number(cat.citations?.mentionsLimitRatio ?? cat.limitMentionRatio ?? 0).toFixed(1)}%입니다.
      </p>
      ${buildCategoryFactsHtml(cat.slug, catEvals)}
      <h2 style="font-size:18px;margin:20px 0 8px;">모델별 예상 졸업 시점 &amp; 하루당 비용 (${escapeHtml(DEFAULT_CHILD.label)})</h2>
      <table style="width:100%;border-collapse:collapse;font-size:14px;text-align:left;">
        <thead>
          <tr style="border-bottom:1px solid #1F2421;">
            <th style="padding:8px;">AI 순위</th>
            <th style="padding:8px;">모델명</th>
            <th style="padding:8px;">예상 졸업 · 남은 개월</th>
            <th style="padding:8px;">하루 비용</th>
            <th style="padding:8px;">먼저 오는 기준</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      ${buildNextActionSummaryHtml()}
      ${buildSourceFooterHtml(measurementLabel, catUrl, `GenRank ${cat.label} 페이지`)}
    </main>`;
}

function buildProductBodyHtml(product, rankingItem, cat, snapshot, limitsMap, kdca) {
  const ev = evaluateProduct(product, rankingItem || null, kdca);

  const siblings = getCategoryProducts(product.categoryKey, limitsMap)
    .filter((p) => p.slug !== product.slug)
    .map((spec) => evaluateProduct(spec, null, kdca))
    .filter((s) => s.remainingMonths !== null && s.remainingMonths > Math.max(0, ev.remainingMonths ?? 0))
    .sort((a, b) => (a.remainingMonths ?? 999) - (b.remainingMonths ?? 999))
    .slice(0, 3)
    .map((s) => {
      const costStr = s.dailyCostKrw !== null ? ` · 하루 ${formatKrw(s.dailyCostKrw)}` : '';
      return `<li><a href="/item/${escapeHtml(s.product.slug)}" style="color:#1B4332;font-weight:600;">${escapeHtml(s.product.name)}</a> — ${escapeHtml(s.graduationText)}${escapeHtml(costStr)}</li>`;
    })
    .join('');

  const measurementLabel = getMeasurementLabel(snapshot);
  const rankLabel =
    product.categoryKey === 'products-baby-clothing'
      ? 'KS K 0051 표준 호수 기준'
      : rankingItem
        ? `GenRank AI #${rankingItem.rank}`
        : 'AI 미집계 · 공식 스펙 비교';
  const genrankUrl = getCategoryGenRankUrl(product.categoryKey, rankingItem?.genrankUrl || cat?.genrankUrl);
  const priceLabel = product.priceKrw > 0 ? `참고가 ${formatKrw(product.priceKrw)}` : '표준 호수 기준';

  return `
    <main style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:Pretendard,sans-serif;color:#1F2421;">
      <p style="font-size:13px;color:#545B56;margin:0 0 8px;">
        <a href="/" style="color:#1B4332;">홈</a> ·
        ${cat ? `<a href="/c/${escapeHtml(cat.slug)}" style="color:#1B4332;">${escapeHtml(cat.label)}</a> · ` : ''}
        <a href="${escapeHtml(genrankUrl)}" target="_blank" rel="noopener noreferrer" style="color:#1B4332;font-weight:600;">${escapeHtml(rankLabel)} · 출처 (${escapeHtml(measurementLabel)})</a>
      </p>
      <h1 style="font-size:28px;line-height:1.3;margin:0 0 12px;">${escapeHtml(product.name)} 몇 달 더 쓰나요?</h1>
      <p style="font-size:14px;line-height:1.65;color:#1F2421;margin:0 0 14px;font-weight:500;">
        ${escapeHtml(USE_MOMENT_COPY)}
      </p>

      <section style="padding:18px;background:#FFFFFF;border:2px solid #1B4332;border-radius:10px;margin-bottom:18px;">
        <p style="font-size:13px;color:#545B56;margin:0 0 6px;">기본 기준 계산 결과 (${escapeHtml(DEFAULT_CHILD.label)})</p>
        <p style="font-size:22px;font-weight:700;color:#1B4332;margin:0 0 8px;">${escapeHtml(ev.graduationText)}</p>
        <p style="font-size:14px;color:#1F2421;margin:0;line-height:1.7;">
          ${escapeHtml(priceLabel)}
          ${ev.dailyCostKrw !== null ? ` · 하루당 비용 약 <strong>${escapeHtml(formatKrw(ev.dailyCostKrw))}/일</strong>` : ''}
          · ${escapeHtml(ev.limitingDetail)}
          ${ev.sellDateText ? ` · 권장 정리·판매 준비 시점: <strong>${escapeHtml(ev.sellDateText)} 전후 (졸업 D-90)</strong>` : ''}
        </p>
      </section>

      <p style="font-size:14px;line-height:1.6;color:#545B56;margin:0 0 16px;">
        ${escapeHtml(product.brand)} ${escapeHtml(product.subType)} · 공식 기준: ${escapeHtml(formatLimitText(product))}
        ${product.specNote ? ` · ${escapeHtml(product.specNote)}` : ''}
      </p>
      ${
        siblings
          ? `<section style="margin-top:20px;">
              <h2 style="font-size:18px;margin:0 0 8px;">다음 단계 갈아타기 추천 (더 오래 쓰는 모델)</h2>
              <ul style="margin:0;padding-left:20px;line-height:1.8;font-size:14px;">${siblings}</ul>
            </section>`
          : ''
      }
      ${buildNextActionSummaryHtml()}
      ${buildSourceFooterHtml(measurementLabel, genrankUrl, cat ? `GenRank ${cat.label} 페이지` : 'GenRank 카테고리 페이지')}
    </main>`;
}

function replaceMetaAndRoot(template, { title, description, canonicalUrl, ogImage, ogImageAlt, rootHtml }) {
  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtml(title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${escapeHtml(ogImage)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  );
  html = html.replace(
    /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`
  );

  // Inject canonical + og:url + og:image:alt right before </head>
  const extraHeadTags = [
    `    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    `    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    ogImageAlt ? `    <meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}" />` : '',
    ogImageAlt ? `    <meta name="twitter:image:alt" content="${escapeHtml(ogImageAlt)}" />` : '',
  ]
    .filter(Boolean)
    .join('\n');
  html = html.replace('</head>', `${extraHeadTags}\n  </head>`);

  // Inject semantic fallback content inside <div id="root"> (cleanly replaced when React mounts)
  const rootPattern = /<div\s+id=["']root["']\s*>[\s\S]*?<\/div>/i;
  if (!rootPattern.test(html)) {
    throw new Error(`[prerender] <div id="root"> 요소를 찾지 못했습니다: ${canonicalUrl}`);
  }
  html = html.replace(rootPattern, `<div id="root">${rootHtml}\n    </div>`);
  if (!rootHtml.trim() || html.includes('<div id="root"></div>')) {
    throw new Error(`[prerender] <div id="root"> 정적 본문 삽입 실패: ${canonicalUrl}`);
  }
  return html;
}

function writePage(relativeRoute, html) {
  const cleanRoute = relativeRoute.replace(/^\/+/, '');
  const targetDir = cleanRoute ? path.join(DIST_DIR, cleanRoute) : DIST_DIR;
  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf-8');
}

function main() {
  const templatePath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(templatePath)) {
    console.error('[prerender] dist/index.html이 없습니다. vite build를 먼저 실행하세요.');
    process.exit(1);
  }

  const template = fs.readFileSync(templatePath, 'utf-8');
  const kdca = JSON.parse(fs.readFileSync(path.resolve('data/kdca-growth-2017.json'), 'utf-8'));
  const snapshot = JSON.parse(fs.readFileSync(path.resolve('data/genrank-snapshot.json'), 'utf-8'));
  const limitsData = JSON.parse(fs.readFileSync(path.resolve('data/product-limits.json'), 'utf-8'));
  const clothingBrandsData = JSON.parse(fs.readFileSync(path.resolve('data/clothing-brands.json'), 'utf-8'));
  const limitsMap = limitsData.products || {};
  const clothingBrands = clothingBrandsData.brands || {};
  const ogImage = `${SITE_URL}/og-image.png`;
  const lastmod = (snapshot.measuredAt || new Date().toISOString()).slice(0, 10);

  const sitemapUrls = [];

  // 1. 홈 (/)
  const homeUrl = `${SITE_URL}/`;
  const measurementLabel = getMeasurementLabel(snapshot);
  const homeHtml = replaceMetaAndRoot(template, {
    title: '몇 달 더 쓰나요? — 아이 성장 졸업 시계',
    description: USE_MOMENT_COPY,
    canonicalUrl: homeUrl,
    ogImage: `${ogImage}?scope=home`,
    ogImageAlt: '몇 달 더 쓰나요? 아이 성장 졸업 시계 대표 이미지',
    rootHtml: buildHomeBodyHtml(snapshot, limitsMap, clothingBrands, kdca),
  });
  writePage('', homeHtml);
  sitemapUrls.push({ loc: homeUrl, priority: '1.0' });

  // 2. 카테고리 페이지 (/c/:slug)
  const categoryBySlug = new Map();
  const rankingBySlug = new Map();
  for (const cat of snapshot.categories || []) {
    categoryBySlug.set(cat.slug, cat);
    for (const r of cat.rankings || []) rankingBySlug.set(r.slug, r);

    const route = `/c/${cat.slug}`;
    const canonicalUrl = `${SITE_URL}${route}`;
    const catTotalCount = getCategoryProducts(cat.slug, limitsMap).length;
    const title =
      cat.slug === 'products-baby-clothing'
        ? '유아동 의류 표준 호수 계산기 (80~140호) | 몇 달 더 쓰나요?'
        : `${cat.label} 졸업 시계 & 하루당 비용 비교 | 몇 달 더 쓰나요?`;
    const description =
      cat.slug === 'products-baby-clothing'
        ? `${USE_MOMENT_COPY} 한국 KS K 0051 표준 호수(80~140호)와 GenRank 유아동 의류 브랜드(${measurementLabel})를 비교합니다.`
        : `${USE_MOMENT_COPY} ${cat.label} 총 ${catTotalCount}개 모델의 예상 졸업일·하루 비용을 확인하세요. (${measurementLabel})`;
    const html = replaceMetaAndRoot(template, {
      title,
      description,
      canonicalUrl,
      ogImage: `${ogImage}?scope=category&c=${encodeURIComponent(cat.slug)}`,
      ogImageAlt: `${cat.label} 졸업 시계 & 하루당 비용 비교`,
      rootHtml: buildCategoryBodyHtml(cat, snapshot, limitsMap, clothingBrands, kdca),
    });
    writePage(route, html);
    sitemapUrls.push({ loc: canonicalUrl, priority: '0.9' });
  }

  // 3. 제품 상세 페이지 (/item/:slug)
  for (const product of Object.values(limitsMap)) {
    const route = `/item/${product.slug}`;
    const canonicalUrl = `${SITE_URL}${route}`;
    const cat = categoryBySlug.get(product.categoryKey);
    const rankingItem = rankingBySlug.get(product.slug);
    const ev = evaluateProduct(product, rankingItem || null, kdca);
    const title = `${product.name} 몇 달 더 쓰나요? (${ev.graduationText})`;
    const description =
      product.priceKrw > 0 && ev.dailyCostKrw !== null
        ? `${product.name} 기본 기준(남아 14개월 · 79.5cm · 10.6kg) ${ev.graduationText} · 하루 약 ${formatKrw(ev.dailyCostKrw)} · ${ev.limitingDetail}. (${measurementLabel})`
        : `${product.name} (${product.subType}) 기본 기준 예상 착용 종료: ${ev.graduationText} (${formatLimitText(product)}). (${measurementLabel})`;

    const html = replaceMetaAndRoot(template, {
      title,
      description,
      canonicalUrl,
      ogImage: `${ogImage}?scope=item&i=${encodeURIComponent(product.slug)}`,
      ogImageAlt: `${product.name} 졸업 시계 (${ev.graduationText})`,
      rootHtml: buildProductBodyHtml(product, rankingItem, cat, snapshot, limitsMap, kdca),
    });
    writePage(route, html);
    sitemapUrls.push({ loc: canonicalUrl, priority: '0.8' });
  }

  // 4. sitemap.xml
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .map(
    (entry) => `  <url>
    <loc>${escapeHtml(entry.loc)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${entry.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
  fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml, 'utf-8');

  // 5. robots.txt (noindex 금지)
  const robotsTxt = `User-agent: *
Allow: /

Sitemap: ${SITE_URL}/sitemap.xml
`;
  fs.writeFileSync(path.join(DIST_DIR, 'robots.txt'), robotsTxt, 'utf-8');

  // 6. SEO 메타 태그 전수 검증 (고유 title, description, og:title, og:description, og:image, canonical)
  const seenTitles = new Set();
  const seenDescs = new Set();
  const seenOgImages = new Set();
  const seenCanonicals = new Set();
  for (const entry of sitemapUrls) {
    const rel = entry.loc.replace(SITE_URL, '').replace(/^\/+/, '');
    const filePath = rel ? path.join(DIST_DIR, rel, 'index.html') : path.join(DIST_DIR, 'index.html');
    const pageHtml = fs.readFileSync(filePath, 'utf-8');
    const titleMatch = pageHtml.match(/<title>([^<]+)<\/title>/i);
    const descMatch = pageHtml.match(/<meta\s+name="description"\s+content="([^"]+)"/i);
    const ogTitleMatch = pageHtml.match(/<meta\s+property="og:title"\s+content="([^"]+)"/i);
    const ogDescMatch = pageHtml.match(/<meta\s+property="og:description"\s+content="([^"]+)"/i);
    const ogImgMatch = pageHtml.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
    const canonMatch = pageHtml.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i);

    if (!titleMatch || !descMatch || !ogTitleMatch || !ogDescMatch || !ogImgMatch || !canonMatch) {
      throw new Error(`[prerender] 필수 SEO 메타 태그 누락: ${entry.loc}`);
    }
    if (seenTitles.has(titleMatch[1])) {
      throw new Error(`[prerender] 중복 <title> 발견: ${titleMatch[1]} (${entry.loc})`);
    }
    if (seenDescs.has(descMatch[1])) {
      throw new Error(`[prerender] 중복 description 발견: ${entry.loc}`);
    }
    if (seenOgImages.has(ogImgMatch[1])) {
      throw new Error(`[prerender] 중복 og:image 발견: ${ogImgMatch[1]} (${entry.loc})`);
    }
    if (seenCanonicals.has(canonMatch[1])) {
      throw new Error(`[prerender] 중복 canonical 발견: ${canonMatch[1]}`);
    }
    seenTitles.add(titleMatch[1]);
    seenDescs.add(descMatch[1]);
    seenOgImages.add(ogImgMatch[1]);
    seenCanonicals.add(canonMatch[1]);
  }

  console.log(
    `[prerender] 완료: SITE_URL=${SITE_URL}, 총 ${sitemapUrls.length}개 정적 HTML 페이지(실계산 결과 포함) + sitemap.xml + robots.txt 생성`
  );
  console.log(
    `[prerender] SEO 메타 검증 통과: 고유 title ${seenTitles.size}건 · 고유 description ${seenDescs.size}건 · 고유 og:image ${seenOgImages.size}건 · canonical ${seenCanonicals.size}건 확인`
  );
}

main();
