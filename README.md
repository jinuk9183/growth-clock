# 몇 달 더 쓰나요? — 아이 성장 졸업 시계

내일 유모차·카시트·아기띠를 결제하거나 당근에서 중고로 사기 전날 밤, 우리 아이 키·몸무게로 몇 달 더 쓸 수 있는지와 하루당 실제 비용을 10초 만에 견주는 부모를 위해 만들었습니다.

- **배포 주소**: https://growth-clock-xivw.vercel.app/
- **시연 영상 (YouTube)**: https://youtu.be/4Jvl1eGN3Yo

## 실행 방법 (Quick Start)

```bash
git clone https://github.com/jinuk9183/growth-clock.git
cd growth-clock
npm install
```

`.env.local` 파일에 GenRank API v2 환경 변수를 설정합니다(키가 없으면 저장된 주간 스냅샷으로 자동 폴백).

```env
GENRANK_API_KEY=your_genrank_api_key
GENRANK_API_BASE_URL=https://www.genrank.com/api/v2
```

```bash
npm run dev      # Express(server.ts) + Vite 개발 서버 실행 (포트 3000)
npm run build    # 프로덕션 번들 + SSG 프리렌더(dist/, sitemap.xml, robots.txt)
```

> 보안 원칙: `GENRANK_API_KEY`는 서버 프록시(`server/genrankProxy.ts`, `/api/*`)에서만 사용하며 브라우저 번들(`VITE_*`)에는 절대 노출하지 않습니다.

---

## 스크린샷

| PC 홈 (첫 화면) | PC 성장곡선 |
| :---: | :---: |
| ![PC 홈 첫 화면](docs/screenshots/desktop-home-hero.png) | ![PC 성장곡선](docs/screenshots/desktop-growth-curve.png) |

| PC 수명 막대 비교 | PC 가성비 사분면 |
| :---: | :---: |
| ![PC 수명 막대 비교](docs/screenshots/desktop-lifespan-bars.png) | ![PC 가성비 사분면](docs/screenshots/desktop-value-scatter.png) |

| 모바일 390px | 모바일 360px |
| :---: | :---: |
| ![모바일 390px](docs/screenshots/mobile-390.png) | ![모바일 360px](docs/screenshots/mobile-360.png) |

---

## 핵심 기능 & 재방문 활용

- **졸업 시계 & 3종 시각화**: 아이 정보 1줄 요약 바 바로 아래에서 성장곡선 교차점 · 수명 막대 비교 · 가성비 사분면(AI 순위 vs 원/일 비용)을 탭으로 전환합니다.
- **재방문 활용 (성장 기록 변화 추적 + D-90·D-Day .ics 알림)**:
  - 첫 화면의 성장 기록 스트립에서 `[오늘 기록 저장]`을 누르면 브라우저(`localStorage`)에 저장되며, 직전 측정 대비 **키(+cm) · 몸무게(+kg) · 예상 졸업일(±N개월)** 변화를 즉시 표시합니다.
  - 6개월 이내 졸업 임박 제품에는 **`D-XX` 배지**를 띄우고, `.ics` 캘린더 저장 버튼으로 **졸업 D-90 판매 타이밍 + 졸업 D-Day 알림 2건**을 함께 추가할 수 있습니다.
- **기본 기준(남아 14개월 · 79.5cm · 10.6kg) 실계산 요약**:
  1. **AI 순위 vs 하루 비용 역전**: 주간 스냅샷(`2026-W52 · 2026-12-20`) 기준 `AI #2 싸이벡스 클라우드 T i-Size (베이스 포함)`(하루 3,450원)은 `AI #1 스토케 요요 3 (6+)`(하루 1,112원) 대비 약 **3.1배** 비용 차이가 납니다(실시간 API v2에서는 순위에 따라 자동 재계산).
  2. **사용 기간 격차**: 신장 87cm 한도인 `싸이벡스 클라우드 T i-Size`(7.6개월 · 하루 3,450원)와 주니어용 `브라이택스 키드픽스 프로 i-Size`(98.4개월 · 하루 205원)처럼 같은 카시트 안에서도 수명과 원/일 비용이 크게 갈립니다.
  3. **병목 원인 분포**: 신장·체중·권장 월령 중 어느 기준이 먼저 막히는지 자동 집계해 첫 화면 카드(`ThreeKeyFactsCard`)와 정적 HTML에 함께 보여 줍니다.
- **졸업 뒤 바로 할 일 (`NextActionCard`)**: 당근 판매 글 초안 복사(중고 시세 추정 없이 정가·사용 기간·D-90만 기재), 물려주기/가족 공유 요약 및 조건 링크(`?g=M&m=14&h=79.5&w=10.6&item=...`) 복사, 다음 단계 갈아타기 추천 1~2개 비교, `.ics` 캘린더 알림 2건 저장을 지원합니다.

---

## GenRank API v2 연동 경로 및 개별 출처 링크

| 카테고리 | 개별 GenRank.com 페이지 | 앱 서버 경로 | 업스트림 GenRank API v2 호출 | 측정 주 |
| :--- | :--- | :--- | :--- | :--- |
| 유모차·카시트 | https://www.genrank.com/ko-kr/c/products-baby-strollers | `GET /api/snapshot` · `GET /api/rankings` | `GET /categories/products-baby-strollers/rankings?language=ko&limit=50` | `2026-W52 · 2026-12-20` |
| 유아용품(아기띠) | https://www.genrank.com/ko-kr/c/products-baby | `GET /api/snapshot` · `GET /api/rankings` | `GET /categories/products-baby/rankings?language=ko&limit=50` | `2026-W52 · 2026-12-20` |
| 유아동 의류 | https://www.genrank.com/ko-kr/c/products-baby-clothing | `GET /api/snapshot` · `GET /api/rankings` | `GET /categories/products-baby-clothing/rankings?language=ko&limit=50` | `2026-W52 · 2026-12-20` |
| 카테고리 메타 | — | `GET /api/categories` | `GET /categories?language=ko` | — |

- 오류·지연·빈 결과 처리: 8초 타임아웃(`AbortController`), 2초 초과 지연 배너(`SlowLoadingBanner`), 실제/시뮬레이션 오류 시 `ApiErrorState`(스냅샷 표시 안내 + 재시도), 빈 검색/카테고리(`EmptySearchState` · `EmptyCategoryState` + 초기화/다른 카테고리 이동), 폴백 배너를 모두 연결했습니다.
- 상태 바로 확인(개발·검토용): URL에 `?simulate=error`를 붙이면 `ApiErrorState`를, 제품 비교 검색창에 없는 모델명(예: `zzzz`)을 입력하면 `EmptySearchState`를 즉시 확인할 수 있습니다.
- 주간 스냅샷 갱신: `GENRANK_API_KEY=... npm run fetch:snapshot` (`.github/workflows/update-genrank-snapshot.yml`)

---

## 데이터 출처 & SEO

- **성장곡선 기준**: 질병관리청 × 대한소아청소년과학회 「2017 소아청소년 성장도표」 (`data/kdca-growth-2017.json`)
  - https://www.data.go.kr/data/15076588/fileData.do
  - https://knhanes.kdca.go.kr/knhanes/grtcht/main.do
- **제품 공식 사용 한도**: `data/product-limits.json` (공식 신장·체중 상한이 확인되지 않은 모델은 추정하지 않고 `한도 미등록`으로 표기)
- **SSG 프리렌더 & 메타태그**: `scripts/prerender.mjs`가 홈(`/`), 카테고리(`/c/:slug`), 제품(`/item/:slug`) 정적 HTML `<div id="root">` 상단에 **실제 계산 결과 · 개별 GenRank.com 링크 · 구체적 사용 순간 문장 · 재방문 활용 안내**와 고유 `<title>`, `<meta name="description">`, `og:*`, `canonical`을 생성합니다. (`public/og-image.png`, `dist/sitemap.xml`, `dist/robots.txt`)
- **보안 헤더**: `vercel.json`에 `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` 적용

---

## 디자인 토큰 요약 (`src/index.css`)

| 토큰 | 값 | 용도 |
| :--- | :--- | :--- |
| `--bg` | `#FBF8F3` | 배경 아이보리 |
| `--surface` | `#FFFFFF` | 카드·차트 표면 |
| `--line` | `#E5DFD3` | 구분선 |
| `--ink` | `#1F2421` | 본문 텍스트 |
| `--forest` | `#1B4332` | 메인 딥그린 |
| `--safe` | `#2D6A4F` | 여유(18개월 이상) |
| `--warn` | `#C85A32` | 주의/임박(6개월 이내) |
| `--expired` | `#9B2C2C` | 한도 도달/만료 |
