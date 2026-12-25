#!/usr/bin/env node
/**
 * SSG 프리렌더 스크립트 (scripts/prerender.mjs)
 * - 홈(/), 카테고리별(/c/:slug), 제품별(/item/:slug) 정적 HTML을 dist/에 생성합니다.
 * - 페이지마다 고유 <title>, <meta name="description">, og:title, og:description, og:image를 삽입합니다.
 * - sitemap.xml 과 robots.txt 를 함께 생성합니다 (noindex 금지).
 */

import fs from 'fs';
import path from 'path';

const DIST_DIR = path.resolve(process.cwd(), 'dist');
const SITE_URL = (process.env.APP_URL || 'https://baby-graduation-clock.vercel.app').replace(/\/+$/, '');

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function replaceMetaTags(template, { title, description, canonicalUrl, ogImage }) {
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
  const ogImage = `${SITE_URL}/og-default.svg`;
  const lastmod = (snapshot.measuredAt || new Date().toISOString()).slice(0, 10);

  const sitemapUrls = [];

  // 1. 홈 (/)
  const homeUrl = `${SITE_URL}/`;
  const homeHtml = replaceMetaTags(template, {
    title: '몇 달 더 쓰나요? — 아이 성장 졸업 시계',
    description:
      '질병관리청 2017 소아청소년 성장도표와 GenRank.com AI 추천 데이터를 결합해 유모차·카시트·아기띠·유아동 의류의 남은 사용 개월 수와 하루당 실제 비용을 계산하세요.',
    canonicalUrl: homeUrl,
    ogImage,
  });
  writePage('', homeHtml);
  sitemapUrls.push({ loc: homeUrl, priority: '1.0' });

  // 2. 카테고리 페이지 (/c/:slug)
  for (const cat of snapshot.categories || []) {
    const route = `/c/${cat.slug}`;
    const canonicalUrl = `${SITE_URL}${route}`;
    const title = `${cat.label} 졸업 시계 & 하루당 비용 비교 | 몇 달 더 쓰나요?`;
    const description = `GenRank.com ${cat.label} 추천 상위 ${(cat.rankings || []).length}개 모델과 질병관리청 2017 성장도표를 비교해 우리 아이 실제 사용 가능 개월 수와 원/일 비용을 확인하세요. (측정 주: ${snapshot.measurementWeek})`;
    const html = replaceMetaTags(template, { title, description, canonicalUrl, ogImage });
    writePage(route, html);
    sitemapUrls.push({ loc: canonicalUrl, priority: '0.9' });
  }

  // 3. 제품 상세 페이지 (/item/:slug)
  for (const product of Object.values(limitsData.products || {})) {
    const route = `/item/${product.slug}`;
    const canonicalUrl = `${SITE_URL}${route}`;
    const limitSummary =
      product.specStatus === 'registered'
        ? [
            product.maxHeightCm ? `최대 신장 ${product.maxHeightCm}cm` : null,
            product.maxWeightKg ? `최대 체중 ${product.maxWeightKg}kg` : null,
          ]
            .filter(Boolean)
            .join(' · ')
        : '공식 한도 미등록';
    const title = `${product.name} 몇 달 더 쓰나요? (${limitSummary})`;
    const description = `${product.brand} ${product.name} (${product.subType}) 공식 사용 한도와 참고가 ${Number(product.priceKrw).toLocaleString('ko-KR')}원 기준, 우리 아이 성장곡선 교차점과 졸업 예상 월령을 계산하세요.`;
    const html = replaceMetaTags(template, { title, description, canonicalUrl, ogImage });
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

  console.log(`[prerender] 완료: 총 ${sitemapUrls.length}개 정적 HTML 페이지 + sitemap.xml + robots.txt 생성`);
}

main();
