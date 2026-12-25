#!/usr/bin/env node
/**
 * SSG 프리렌더 스크립트 (scripts/prerender.mjs)
 * - 홈(/), 카테고리별(/c/:slug), 제품별(/item/:slug) 정적 HTML을 dist/에 생성합니다.
 * - 페이지마다 고유 <title>, <meta name="description">, og:title, og:description, og:image를 삽입합니다.
 * - <div id="root"> 안에 JS 없이도 읽히는 시맨틱 요약 HTML(h1, 설명, 제품 비교 요약, 출처 링크)을 삽입합니다.
 * - sitemap.xml 과 robots.txt 를 함께 생성합니다 (noindex 금지).
 */

import fs from 'fs';
import path from 'path';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const SITE_URL = (process.env.SITE_URL || 'https://growth-clock-xivw.vercel.app').replace(/\/+$/, '');
const KDCA_DATA_URL = 'https://www.data.go.kr/data/15076588/fileData.do';
const KDCA_HOME_URL = 'https://knhanes.kdca.go.kr/knhanes/grtcht/main.do';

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

function buildSourceFooterHtml(measurementWeek, genrankUrl) {
  return `
      <footer style="margin-top:24px;padding-top:16px;border-top:1px solid #E5DFD3;font-size:13px;color:#545B56;">
        <p>
          데이터 출처: <a href="${escapeHtml(genrankUrl)}" style="color:#1B4332;">GenRank.com</a> (측정 주 ${escapeHtml(measurementWeek)})
          · 질병관리청 × 대한소아청소년과학회 2017 소아청소년 성장도표
          (<a href="${KDCA_DATA_URL}" style="color:#1B4332;">공공데이터포털 15076588</a> /
          <a href="${KDCA_HOME_URL}" style="color:#1B4332;">질병관리청 성장도표 안내</a>)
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

function buildHomeBodyHtml(snapshot, limitsMap, clothingBrands) {
  const categories = snapshot.categories || [];
  const strollers = getCategoryProducts('products-baby-strollers', limitsMap);
  const carriers = getCategoryProducts('products-baby', limitsMap);
  const clothingSizes = getCategoryProducts('products-baby-clothing', limitsMap).sort(
    (a, b) => extractSizeNum(a.slug) - extractSizeNum(b.slug)
  );
  const clothingCat = categories.find((c) => c.slug === 'products-baby-clothing');
  const brandCount = (clothingCat?.rankings || []).length;

  const categoryLinks = categories
    .map((cat) => {
      if (cat.slug === 'products-baby-clothing') {
        return `<a href="/c/${escapeHtml(cat.slug)}" style="margin-right:16px;color:#1B4332;font-weight:600;">${escapeHtml(cat.label)} (표준 ${clothingSizes.length}개 호수 · AI 브랜드 ${brandCount}곳)</a>`;
      }
      const totalCount = getCategoryProducts(cat.slug, limitsMap).length;
      return `<a href="/c/${escapeHtml(cat.slug)}" style="margin-right:16px;color:#1B4332;font-weight:600;">${escapeHtml(cat.label)} (${totalCount}개)</a>`;
    })
    .join('');

  const categoryCountItems = categories
    .map((cat) => {
      const catProducts = getCategoryProducts(cat.slug, limitsMap);
      const rankedCount = (cat.rankings || []).length;
      const unregCount = catProducts.filter((p) => p.specStatus === 'unregistered').length;
      if (cat.slug === 'products-baby-clothing') {
        return `<li><a href="/c/${escapeHtml(cat.slug)}" style="color:#1B4332;font-weight:600;">${escapeHtml(cat.label)}</a>: KS K 0051 표준 호수 ${catProducts.length}개 (80·90·100·110·120·130·140호) · GenRank AI 추천 브랜드 후보 ${rankedCount}곳</li>`;
      }
      return `<li><a href="/c/${escapeHtml(cat.slug)}" style="color:#1B4332;font-weight:600;">${escapeHtml(cat.label)}</a>: 총 ${catProducts.length}개 모델 (GenRank AI 집계 ${rankedCount}개 · 공식 한도 미등록 ${unregCount}개)</li>`;
    })
    .join('');

  const summarySections = categories
    .map((cat) => {
      if (cat.slug === 'products-baby-clothing') {
        const sizeList = clothingSizes
          .map(
            (spec) =>
              `<li><a href="/item/${escapeHtml(spec.slug)}" style="color:#1F2421;font-weight:600;">${escapeHtml(spec.name)}</a> — ${escapeHtml(spec.subType)}</li>`
          )
          .join('');
        const brandList = (cat.rankings || [])
          .map((item) => {
            const meta = clothingBrands[item.slug];
            const bName = meta?.brandName ?? item.brand;
            const fit = meta?.fitLabel ?? '실측 미등록';
            return `<li>AI #${escapeHtml(item.rank)} ${escapeHtml(bName)} — 핏/사이즈 성향: ${escapeHtml(fit)}</li>`;
          })
          .join('');

        return `
          <section style="margin-top:20px;">
            <h2 style="font-size:18px;color:#1F2421;margin:0 0 8px;">${escapeHtml(cat.label)} 표준 호수 요약 (80~140호)</h2>
            <p style="font-size:13px;color:#545B56;margin:0 0 8px;">
              한국 KS 아동복 치수 기준(KS K 0051) · 질병관리청 2017 성장도표 ·
              <a href="${escapeHtml(cat.genrankUrl)}" style="color:#1B4332;">GenRank.com 원본 보기</a>
            </p>
            <ul style="margin:0 0 12px;padding-left:20px;line-height:1.8;font-size:14px;">${sizeList}</ul>
            <h3 style="font-size:15px;color:#1F2421;margin:0 0 6px;">GenRank AI 추천 브랜드 후보군 (${brandCount}곳)</h3>
            <ul style="margin:0;padding-left:20px;line-height:1.8;font-size:14px;">${brandList}</ul>
          </section>`;
      }

      const catProducts = getCategoryProducts(cat.slug, limitsMap);
      const topItems = (cat.rankings || []).slice(0, 5);
      const rows = topItems
        .map((item) => {
          const spec = limitsMap[item.slug];
          const priceText = spec && spec.priceKrw > 0 ? formatKrw(spec.priceKrw) : '—';
          const limitText = formatLimitText(spec);
          return `
            <li>
              <a href="/item/${escapeHtml(item.slug)}" style="color:#1F2421;font-weight:600;">AI #${escapeHtml(item.rank)} ${escapeHtml(item.name)}</a>
              — 참고가 ${escapeHtml(priceText)} · ${escapeHtml(limitText)}
            </li>`;
        })
        .join('');

      return `
        <section style="margin-top:20px;">
          <h2 style="font-size:18px;color:#1F2421;margin:0 0 8px;">${escapeHtml(cat.label)} 비교 요약 (총 ${catProducts.length}개)</h2>
          <p style="font-size:13px;color:#545B56;margin:0 0 8px;">
            인용 출처 사용 한도 언급률 ${Number(cat.limitMentionRatio || 0).toFixed(1)}% ·
            <a href="${escapeHtml(cat.genrankUrl)}" style="color:#1B4332;">GenRank.com 원본 보기</a>
          </p>
          <ul style="margin:0;padding-left:20px;line-height:1.8;font-size:14px;">${rows}</ul>
        </section>`;
    })
    .join('');

  return `
    <main style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:Pretendard,sans-serif;color:#1F2421;">
      <p style="font-size:13px;color:#545B56;margin:0 0 8px;">측정 주 ${escapeHtml(snapshot.measurementWeek)} · 출처: GenRank.com</p>
      <h1 style="font-size:28px;line-height:1.3;margin:0 0 12px;">AI가 1위로 추천한 그 육아템, 우리 아이는 몇 달 뒤에 작아질까요?</h1>
      <p style="font-size:15px;line-height:1.6;color:#545B56;margin:0 0 16px;">
        질병관리청 2017 소아청소년 성장도표와 GenRank.com AI 추천 순위를 결합해 카시트·유모차 ${strollers.length}개, 아기띠 ${carriers.length}개의 남은 사용 개월 수·하루당 실제 비용과 유아동 의류 KS 표준 호수(80~140호)별 착용 기간·추천 브랜드를 계산합니다.
      </p>
      <nav aria-label="카테고리" style="margin-bottom:20px;">${categoryLinks}</nav>
      <section style="margin-top:16px;padding:16px;background:#F4EFE6;border:1px solid #E5DFD3;border-radius:8px;">
        <h2 style="font-size:16px;color:#1F2421;margin:0 0 8px;">호수별 · 카테고리별 비교 요약</h2>
        <ul style="margin:0;padding-left:20px;line-height:1.8;font-size:14px;">${categoryCountItems}</ul>
      </section>
      ${summarySections}
      ${buildSourceFooterHtml(snapshot.measurementWeek, 'https://www.genrank.com/ko-kr/')}
    </main>`;
}

function buildCategoryBodyHtml(cat, snapshot, limitsMap, clothingBrands) {
  if (cat.slug === 'products-baby-clothing') {
    const sizeRows = getCategoryProducts(cat.slug, limitsMap)
      .sort((a, b) => extractSizeNum(a.slug) - extractSizeNum(b.slug))
      .map(
        (spec) => `
          <tr>
            <td style="padding:8px;border-bottom:1px solid #E5DFD3;font-weight:600;">
              <a href="/item/${escapeHtml(spec.slug)}" style="color:#1F2421;">${escapeHtml(spec.name)}</a>
            </td>
            <td style="padding:8px;border-bottom:1px solid #E5DFD3;">${escapeHtml(spec.subType)}</td>
            <td style="padding:8px;border-bottom:1px solid #E5DFD3;">${escapeHtml(spec.officialSourceLabel)}</td>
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

    return `
      <main style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:Pretendard,sans-serif;color:#1F2421;">
        <p style="font-size:13px;color:#545B56;margin:0 0 8px;">
          <a href="/" style="color:#1B4332;">몇 달 더 쓰나요?</a> · 측정 주 ${escapeHtml(snapshot.measurementWeek)} ·
          <a href="${escapeHtml(cat.genrankUrl)}" style="color:#1B4332;">출처: GenRank.com (${escapeHtml(cat.label)})</a>
        </p>
        <h1 style="font-size:28px;line-height:1.3;margin:0 0 12px;">유아동 의류 표준 호수 계산기 (80~140호) &amp; AI 추천 브랜드</h1>
        <p style="font-size:15px;line-height:1.6;color:#545B56;margin:0 0 16px;">
          한국 KS 아동복 치수 기준(KS K 0051)과 질병관리청 2017 성장도표로 80·90·100·110·120·130·140호별 착용 가능 기간을 계산하고, GenRank AI 추천 브랜드 ${(cat.rankings || []).length}곳 후보를 함께 확인합니다.
        </p>
        <h2 style="font-size:18px;margin:0 0 8px;">표준 호수 기준표 (80~140호)</h2>
        <table style="width:100%;border-collapse:collapse;font-size:14px;text-align:left;margin-bottom:24px;">
          <thead>
            <tr style="border-bottom:1px solid #1F2421;">
              <th style="padding:8px;">호수</th>
              <th style="padding:8px;">기준 신장 · 참고 체중</th>
              <th style="padding:8px;">출처 기준</th>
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
        ${buildSourceFooterHtml(snapshot.measurementWeek, cat.genrankUrl)}
      </main>`;
  }

  const rankMap = new Map((cat.rankings || []).map((item) => [item.slug, item]));
  const catProducts = getCategoryProducts(cat.slug, limitsMap).sort((a, b) => {
    const ar = rankMap.get(a.slug)?.rank ?? 9999;
    const br = rankMap.get(b.slug)?.rank ?? 9999;
    if (ar !== br) return ar - br;
    return a.name.localeCompare(b.name, 'ko');
  });

  const rows = catProducts
    .map((spec) => {
      const rankItem = rankMap.get(spec.slug);
      return `
        <tr>
          <td style="padding:8px;border-bottom:1px solid #E5DFD3;">${rankItem ? `#${escapeHtml(rankItem.rank)}` : '미집계'}</td>
          <td style="padding:8px;border-bottom:1px solid #E5DFD3;">
            <a href="/item/${escapeHtml(spec.slug)}" style="color:#1F2421;font-weight:600;">${escapeHtml(spec.name)}</a>
          </td>
          <td style="padding:8px;border-bottom:1px solid #E5DFD3;">${escapeHtml(spec.priceKrw > 0 ? formatKrw(spec.priceKrw) : '표준 기준')}</td>
          <td style="padding:8px;border-bottom:1px solid #E5DFD3;">${escapeHtml(formatLimitText(spec))}</td>
        </tr>`;
    })
    .join('');

  return `
    <main style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:Pretendard,sans-serif;color:#1F2421;">
      <p style="font-size:13px;color:#545B56;margin:0 0 8px;">
        <a href="/" style="color:#1B4332;">몇 달 더 쓰나요?</a> · 측정 주 ${escapeHtml(snapshot.measurementWeek)} ·
        <a href="${escapeHtml(cat.genrankUrl)}" style="color:#1B4332;">출처: GenRank.com (${escapeHtml(cat.label)})</a>
      </p>
      <h1 style="font-size:28px;line-height:1.3;margin:0 0 12px;">${escapeHtml(cat.label)} 졸업 시계 &amp; 하루당 비용 비교</h1>
      <p style="font-size:15px;line-height:1.6;color:#545B56;margin:0 0 16px;">
        ${escapeHtml(cat.label)} 총 ${catProducts.length}개 모델(GenRank.com AI 추천 집계 ${(cat.rankings || []).length}개 포함)과 질병관리청 2017 성장도표를 대조해 실제 사용 가능 기간을 계산합니다.
        AI 인용 출처 ${escapeHtml(cat.citations?.totalCitations ?? 0)}건 중 공식 사용 한도 언급 비율은 ${Number(cat.citations?.mentionsLimitRatio ?? cat.limitMentionRatio ?? 0).toFixed(1)}%입니다.
      </p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;text-align:left;">
        <thead>
          <tr style="border-bottom:1px solid #1F2421;">
            <th style="padding:8px;">AI 순위</th>
            <th style="padding:8px;">모델명</th>
            <th style="padding:8px;">참고가</th>
            <th style="padding:8px;">공식 사용 한도</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      ${buildSourceFooterHtml(snapshot.measurementWeek, cat.genrankUrl)}
    </main>`;
}

function buildProductBodyHtml(product, rankingItem, cat, snapshot, limitsMap) {
  const siblings = getCategoryProducts(product.categoryKey, limitsMap)
    .filter((p) => p.slug !== product.slug)
    .slice(0, 5)
    .map((spec) => {
      const priceStr = spec.priceKrw > 0 ? ` (${formatKrw(spec.priceKrw)})` : '';
      return `<li><a href="/item/${escapeHtml(spec.slug)}" style="color:#1B4332;">${escapeHtml(spec.name)}</a> — ${escapeHtml(formatLimitText(spec))}${escapeHtml(priceStr)}</li>`;
    })
    .join('');

  const rankLabel =
    product.categoryKey === 'products-baby-clothing'
      ? 'KS K 0051 표준 호수 기준'
      : rankingItem
        ? `GenRank AI #${rankingItem.rank}`
        : 'AI 미집계 · 공식 스펙 비교';
  const genrankUrl = rankingItem?.genrankUrl || cat?.genrankUrl || 'https://www.genrank.com/ko-kr/';
  const priceLabel = product.priceKrw > 0 ? `참고가 ${formatKrw(product.priceKrw)}` : '표준 호수 기준';

  return `
    <main style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:Pretendard,sans-serif;color:#1F2421;">
      <p style="font-size:13px;color:#545B56;margin:0 0 8px;">
        <a href="/" style="color:#1B4332;">홈</a> ·
        ${cat ? `<a href="/c/${escapeHtml(cat.slug)}" style="color:#1B4332;">${escapeHtml(cat.label)}</a> · ` : ''}
        ${
          rankingItem
            ? `<a href="${escapeHtml(genrankUrl)}" style="color:#1B4332;">${escapeHtml(rankLabel)}</a>`
            : `<span>${escapeHtml(rankLabel)}</span>`
        }
      </p>
      <h1 style="font-size:28px;line-height:1.3;margin:0 0 12px;">${escapeHtml(product.name)} 몇 달 더 쓰나요?</h1>
      <p style="font-size:15px;line-height:1.6;color:#545B56;margin:0 0 16px;">
        ${escapeHtml(product.brand)} ${escapeHtml(product.subType)} · ${escapeHtml(priceLabel)} · ${escapeHtml(formatLimitText(product))}
      </p>
      <p style="font-size:14px;line-height:1.6;color:#1F2421;margin:0 0 16px;">
        ${escapeHtml(product.specNote || '')}
      </p>
      ${
        siblings
          ? `<section style="margin-top:20px;">
              <h2 style="font-size:18px;margin:0 0 8px;">같은 카테고리 함께 비교할 항목</h2>
              <ul style="margin:0;padding-left:20px;line-height:1.8;font-size:14px;">${siblings}</ul>
            </section>`
          : ''
      }
      ${buildSourceFooterHtml(snapshot.measurementWeek, genrankUrl)}
    </main>`;
}

function replaceMetaAndRoot(template, { title, description, canonicalUrl, ogImage, rootHtml }) {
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

  // Inject canonical + og:url right before </head>
  const canonicalTag = `    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />\n    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />\n`;
  html = html.replace('</head>', `${canonicalTag}  </head>`);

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
  const strollerCount = getCategoryProducts('products-baby-strollers', limitsMap).length;
  const carrierCount = getCategoryProducts('products-baby', limitsMap).length;
  const homeHtml = replaceMetaAndRoot(template, {
    title: '몇 달 더 쓰나요? — 아이 성장 졸업 시계',
    description: `질병관리청 2017 소아청소년 성장도표와 GenRank.com AI 추천 데이터를 결합해 카시트·유모차 ${strollerCount}개, 아기띠 ${carrierCount}개, 유아동 의류 표준 호수(80~140호)의 착용 가능 기간을 계산하세요.`,
    canonicalUrl: homeUrl,
    ogImage,
    rootHtml: buildHomeBodyHtml(snapshot, limitsMap, clothingBrands),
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
        ? `유아동 의류 표준 호수 계산기 (80~140호) | 몇 달 더 쓰나요?`
        : `${cat.label} 졸업 시계 & 하루당 비용 비교 | 몇 달 더 쓰나요?`;
    const description =
      cat.slug === 'products-baby-clothing'
        ? `한국 KS K 0051 표준 호수(80~140호)와 질병관리청 2017 성장도표로 착용 기간과 추천 호수를 확인하고, GenRank.com AI 추천 브랜드 후보군을 비교하세요.`
        : `${cat.label} 총 ${catTotalCount}개 모델(GenRank.com AI 집계 ${(cat.rankings || []).length}개 포함)과 질병관리청 2017 성장도표를 비교해 우리 아이 실제 사용 가능 개월 수와 원/일 비용을 확인하세요. (측정 주: ${snapshot.measurementWeek})`;
    const html = replaceMetaAndRoot(template, {
      title,
      description,
      canonicalUrl,
      ogImage,
      rootHtml: buildCategoryBodyHtml(cat, snapshot, limitsMap, clothingBrands),
    });
    writePage(route, html);
    sitemapUrls.push({ loc: canonicalUrl, priority: '0.9' });
  }

  // 3. 제품 상세 페이지 (/item/:slug)
  for (const product of Object.values(limitsMap)) {
    const route = `/item/${product.slug}`;
    const canonicalUrl = `${SITE_URL}${route}`;
    const limitSummary = formatLimitText(product);
    const title = `${product.name} 몇 달 더 쓰나요? (${limitSummary})`;
    const description =
      product.priceKrw > 0
        ? `${product.brand} ${product.name} (${product.subType}) 공식 사용 한도와 참고가 ${formatKrw(product.priceKrw)} 기준, 우리 아이 성장곡선 교차점과 졸업 예상 월령을 계산하세요.`
        : `${product.name} (${product.subType}) 한국 KS K 0051 표준 기준, 우리 아이 성장곡선 교차점과 예상 착용 종료 시점을 계산하세요.`;
    const cat = categoryBySlug.get(product.categoryKey);
    const rankingItem = rankingBySlug.get(product.slug);

    const html = replaceMetaAndRoot(template, {
      title,
      description,
      canonicalUrl,
      ogImage,
      rootHtml: buildProductBodyHtml(product, rankingItem, cat, snapshot, limitsMap),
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

  console.log(`[prerender] 완료: SITE_URL=${SITE_URL}, 총 ${sitemapUrls.length}개 정적 HTML 페이지 + sitemap.xml + robots.txt 생성`);
}

main();
