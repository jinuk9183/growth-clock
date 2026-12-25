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

function buildHomeBodyHtml(snapshot, limitsMap) {
  const categories = snapshot.categories || [];
  const categoryLinks = categories
    .map(
      (cat) =>
        `<a href="/c/${escapeHtml(cat.slug)}" style="margin-right:16px;color:#1B4332;font-weight:600;">${escapeHtml(cat.label)}</a>`
    )
    .join('');

  const summarySections = categories
    .map((cat) => {
      const topItems = (cat.rankings || []).slice(0, 5);
      const rows = topItems
        .map((item) => {
          const spec = limitsMap[item.slug];
          const priceText = spec ? formatKrw(spec.priceKrw) : '—';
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
          <h2 style="font-size:18px;color:#1F2421;margin:0 0 8px;">${escapeHtml(cat.label)} 주요 AI 추천 비교</h2>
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
        질병관리청 2017 소아청소년 성장도표와 GenRank.com AI 추천 순위를 결합해 유모차·카시트·아기띠·유아동 의류의 실제 사용 가능 개월 수와 하루당 진짜 비용을 계산합니다.
      </p>
      <nav aria-label="카테고리" style="margin-bottom:20px;">${categoryLinks}</nav>
      ${summarySections}
      ${buildSourceFooterHtml(snapshot.measurementWeek, 'https://www.genrank.com/ko-kr/')}
    </main>`;
}

function buildCategoryBodyHtml(cat, snapshot, limitsMap) {
  const rows = (cat.rankings || [])
    .map((item) => {
      const spec = limitsMap[item.slug];
      return `
        <tr>
          <td style="padding:8px;border-bottom:1px solid #E5DFD3;">#${escapeHtml(item.rank)}</td>
          <td style="padding:8px;border-bottom:1px solid #E5DFD3;">
            <a href="/item/${escapeHtml(item.slug)}" style="color:#1F2421;font-weight:600;">${escapeHtml(item.name)}</a>
          </td>
          <td style="padding:8px;border-bottom:1px solid #E5DFD3;">${escapeHtml(spec ? formatKrw(spec.priceKrw) : '—')}</td>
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
        GenRank.com ${escapeHtml(cat.label)} AI 추천 상위 ${(cat.rankings || []).length}개 모델과 질병관리청 2017 성장도표를 대조해 실제 사용 가능 기간을 계산합니다.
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
  const siblings = (cat?.rankings || [])
    .filter((r) => r.slug !== product.slug)
    .slice(0, 4)
    .map((r) => {
      const spec = limitsMap[r.slug];
      return `<li><a href="/item/${escapeHtml(r.slug)}" style="color:#1B4332;">${escapeHtml(r.name)}</a> — ${escapeHtml(formatLimitText(spec))} (${escapeHtml(spec ? formatKrw(spec.priceKrw) : '—')})</li>`;
    })
    .join('');

  const rankLabel = rankingItem ? `GenRank AI #${rankingItem.rank}` : 'GenRank.com';
  const genrankUrl = rankingItem?.genrankUrl || cat?.genrankUrl || 'https://www.genrank.com/ko-kr/';

  return `
    <main style="max-width:960px;margin:0 auto;padding:32px 20px;font-family:Pretendard,sans-serif;color:#1F2421;">
      <p style="font-size:13px;color:#545B56;margin:0 0 8px;">
        <a href="/" style="color:#1B4332;">홈</a> ·
        ${cat ? `<a href="/c/${escapeHtml(cat.slug)}" style="color:#1B4332;">${escapeHtml(cat.label)}</a> · ` : ''}
        <a href="${escapeHtml(genrankUrl)}" style="color:#1B4332;">${escapeHtml(rankLabel)}</a>
      </p>
      <h1 style="font-size:28px;line-height:1.3;margin:0 0 12px;">${escapeHtml(product.name)} 몇 달 더 쓰나요?</h1>
      <p style="font-size:15px;line-height:1.6;color:#545B56;margin:0 0 16px;">
        ${escapeHtml(product.brand)} ${escapeHtml(product.subType)} · 참고가 ${escapeHtml(formatKrw(product.priceKrw))} · ${escapeHtml(formatLimitText(product))}
      </p>
      <p style="font-size:14px;line-height:1.6;color:#1F2421;margin:0 0 16px;">
        ${escapeHtml(product.specNote || '')}
      </p>
      ${
        siblings
          ? `<section style="margin-top:20px;">
              <h2 style="font-size:18px;margin:0 0 8px;">같은 카테고리 함께 비교할 모델</h2>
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
  html = html.replace(
    /<div id="root">[\s\S]*?<\/div>/i,
    `<div id="root">${rootHtml}\n    </div>`
  );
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
  const limitsMap = limitsData.products || {};
  const ogImage = `${SITE_URL}/og-image.png`;
  const lastmod = (snapshot.measuredAt || new Date().toISOString()).slice(0, 10);

  const sitemapUrls = [];

  // 1. 홈 (/)
  const homeUrl = `${SITE_URL}/`;
  const homeHtml = replaceMetaAndRoot(template, {
    title: '몇 달 더 쓰나요? — 아이 성장 졸업 시계',
    description:
      '질병관리청 2017 소아청소년 성장도표와 GenRank.com AI 추천 데이터를 결합해 유모차·카시트·아기띠·유아동 의류의 남은 사용 개월 수와 하루당 실제 비용을 계산하세요.',
    canonicalUrl: homeUrl,
    ogImage,
    rootHtml: buildHomeBodyHtml(snapshot, limitsMap),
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
    const title = `${cat.label} 졸업 시계 & 하루당 비용 비교 | 몇 달 더 쓰나요?`;
    const description = `GenRank.com ${cat.label} 추천 상위 ${(cat.rankings || []).length}개 모델과 질병관리청 2017 성장도표를 비교해 우리 아이 실제 사용 가능 개월 수와 원/일 비용을 확인하세요. (측정 주: ${snapshot.measurementWeek})`;
    const html = replaceMetaAndRoot(template, {
      title,
      description,
      canonicalUrl,
      ogImage,
      rootHtml: buildCategoryBodyHtml(cat, snapshot, limitsMap),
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
    const description = `${product.brand} ${product.name} (${product.subType}) 공식 사용 한도와 참고가 ${formatKrw(product.priceKrw)} 기준, 우리 아이 성장곡선 교차점과 졸업 예상 월령을 계산하세요.`;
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
