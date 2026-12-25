# 몇 달 더 쓰나요? — 아이 성장 졸업 시계

질병관리청 × 대한소아청소년과학회 **「2017 소아청소년 성장도표」**와 **GenRank.com API v2** AI 추천 데이터를 결합해, 유모차·카시트·아기띠·유아동 의류의 **우리 아이 기준 실제 사용 가능 개월 수와 하루당 진짜 비용(원/일)**을 계산하는 웹앱입니다.

---

## Quick Start

```bash
npm install
npm run dev
npm run build
GENRANK_API_KEY=YOUR_KEY npm run fetch:snapshot
```

- `npm run dev` — Express 서버(`server.ts`) + Vite 미들웨어 실행 (포트 3000)
- `npm run build` — 프로덕션 번들 빌드 후 `scripts/prerender.mjs`로 홈(`/`), 카테고리(`/c/:slug`), 제품 상세(`/item/:slug`) 정적 HTML + `sitemap.xml` + `robots.txt` 생성
- `GENRANK_API_KEY=... npm run fetch:snapshot` — GenRank.com API v2 주간 스냅샷을 수집해 `data/genrank-snapshot.json` 갱신 (키 미설정·429·네트워크 오류 시 기존 스냅샷으로 무중단 유지)

> 보안 원칙: `GENRANK_API_KEY`는 서버(`/api/*`, `server/genrankProxy.ts`)와 빌드 스크립트(`scripts/fetch-snapshot.mjs`)에서만 읽으며 브라우저 번들(`VITE_*`)에는 절대 노출하지 않습니다.

---

## 사용한 GenRank.com API v2 경로

| 엔드포인트 | 용도 | 대상 카테고리 |
| :--- | :--- | :--- |
| `GET /v2/categories` | `products-baby-strollers`, `products-baby`, `products-baby-clothing` 및 아기띠·유아가구·장난감 키 자동 탐색 | 전체 |
| `GET /v2/rankings` | 카테고리별 AI 추천 순위 및 언급 점유율 | 카테고리별 |
| `GET /v2/matrix` | AI 6곳(ChatGPT, Claude, Gemini, Perplexity, Google AI Overview, Naver AI Briefing) 간 순위 편차 | 카테고리별 |
| `GET /v2/citations` | 인용 출처 도메인 비중 및 신장·체중 사용 한도 언급 비율 | 카테고리별 |
| `GET /v2/history` | 주차별 1위 점수 및 한도 언급 비율 추이 | 카테고리별 |

자동 갱신 워크플로우: `.github/workflows/update-genrank-snapshot.yml` (매주 일요일 12:00 KST / `0 3 * * 0` UTC)

---

## 페이지별 메타태그 & SEO 구현 위치

- **SSG 프리렌더 및 고유 메타태그 생성**: `scripts/prerender.mjs`
  - 홈 (`/`), 카테고리 (`/c/:slug`), 제품 상세 (`/item/:slug`)마다 고유 `<title>`, `<meta name="description">`, `<meta property="og:title">`, `<meta property="og:description">`, `<meta property="og:image">`, `<link rel="canonical">` 출력
  - `dist/sitemap.xml`, `dist/robots.txt` 자동 생성 (`noindex` 금지)
- **기본 메타태그 & JSON-LD**: `index.html`
- **OG 카드 이미지**: `public/og-default.svg`

---

## 디자인 토큰 요약 (`src/index.css`)

따뜻한 소아과 성장수첩 & 눈금 자(Growth Chart Journal) 콘셉트:

| 토큰 | 값 | 용도 |
| :--- | :--- | :--- |
| `--bg` | `#FBF8F3` | 배경 아이보리 종이 |
| `--surface` | `#FFFFFF` | 차트·카드 표면 |
| `--line` | `#E5DFD3` | hairline 구분선 |
| `--ink` | `#1F2421` | 본문 잉크 |
| `--forest` | `#1B4332` | 메인 딥 포레스트 |
| `--safe` | `#2D6A4F` | 여유 / 오래씀 |
| `--warn` | `#C85A32` | 임박 / 주의 |
| `--expired` | `#9B2C2C` | 만료 |

타이포그래피: `Pretendard` + 모든 수치에 `font-variant-numeric: tabular-nums`.

---

## 공공 데이터 & 출처 정책

- **질병관리청 × 대한소아청소년과학회 「2017 소아청소년 성장도표」**: `data/kdca-growth-2017.json`
  - https://www.data.go.kr/data/15076588/fileData.do
  - https://knhanes.kdca.go.kr/knhanes/grtcht/main.do
- **제조사 공식 사용 한도**: `data/product-limits.json`
  - 국내 공식 신장·체중 상한이 확인되지 않은 모델은 수치를 임의로 추정하지 않고 `한도 미등록`으로 표시합니다.

---

## 스크린샷

| 화면 구분 | 해상도 | 파일 경로(추가 예정) | 설명 |
| :--- | :--- | :--- | :--- |
| PC 홈 + 성장곡선 차트 | 1440px | `docs/screenshots/pc-home.png` | 첫 화면 입력 바, 핵심 발견 배너, SVG 성장곡선 교차점 |
| PC 순위 역전 + AI 편차 | 1440px | `docs/screenshots/pc-ranking-matrix.png` | AI 순위 vs 원/일 비용 비교 및 AI 6곳 편차 테이블 |
| 모바일 홈 + 입력 바 | 390px | `docs/screenshots/mobile-390-home.png` | 390px 터치 44px 이상 레이아웃, 가로 스크롤 넘침 0 |
| 모바일 리스트 + 비교함 | 360px | `docs/screenshots/mobile-360-list.png` | 360px 소형 화면 제품 카드 및 후보 비교함 시트 |
