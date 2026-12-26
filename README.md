# 몇 달 더 쓰나요? — 아이 성장 졸업 시계

질병관리청 **「2017 소아청소년 성장도표」** 와 **GenRank.com API v2** 추천 순위를 결합해, 유모차·카시트·아기띠·유아동 의류를 **우리 아이 기준으로 몇 달 더 쓰는지와 하루당 실제 비용(원/일)** 을 계산하는 웹앱입니다.

## 실행 방법 (Quick Start)

```bash
git clone <REPOSITORY_URL>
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

## 배포 · 시연 영상 & 화면 미리보기

- **배포 주소 (라이브):** https://growth-clock-xivw.vercel.app/
- **시연 영상 (YouTube · 공개):** https://youtu.be/4Jvl1eGN3Yo
- **소스 저장소:** https://github.com/jinuk9183/growth-clock

아래 6장은 실제 배포 사이트를 **PC 1440×900**, **모바일 390×844(iPhone UA)**, **모바일 360×800(Galaxy UA)** 에서 캡처한 화면입니다(2026-12-25 KST 캡처).

### PC — 첫 화면 (1440×900)

![첫 화면 — GenRank v2 라이브 배지와 졸업 결론](docs/screenshots/desktop-home-hero.png)

- 상단 배지 `GenRank v2 라이브 (2026-12-20 기준)` · 기본 아이 정보 **남아 · 14개월 · 79.5cm · 10.6kg** 기준으로 AI #1과 매칭된 **조이 아이스핀 360 메쉬**가 **2029년 09월까지 (딱 33.1개월 남음) · 하루 723원 · AI #1 (85.0점)** 로 표시됩니다.

### PC — 성장곡선 탭 (1440×900)

![성장곡선 탭 — 질병관리청 2017 성장곡선과 제품 한도선의 교차점](docs/screenshots/desktop-growth-curve.png)

- 아이의 예상 성장곡선과 제품 신장 한도선(105cm)이 만나는 **졸업 47개월** 교차점을 표시합니다. 종료 사유는 `신장 한도 105cm 먼저 도달`입니다.

### PC — 수명 막대 비교 탭 (1440×900)

![수명 막대 비교 탭 — 남은 기간 가로 막대](docs/screenshots/desktop-lifespan-bars.png)

- AI 상위·가성비 상위 모델의 **남은 개월 수와 졸업 연월**을 가로 막대로 비교합니다. 예: 브라이택스 키드픽스 프로 i-Size 98.4개월(2035.03) 하루 205원 · 부가부 폭스 5(AI #3 · 71점) 34.0개월(2029.10) 하루 2,203원 · 리안 솔로(AI #7 · 58.6점) 34.0개월(2029.10) 하루 522원.

### PC — 가성비 사분면 탭 (1440×900)

![가성비 사분면 — AI 추천 순위 vs 하루당 진짜 비용](docs/screenshots/desktop-value-scatter.png)

- X축 하루당 진짜 비용(원/일), Y축 GenRank AI 순위(#1 위쪽). 중앙선 기준 **하루 680원 / AI #25**. 선택 제품은 **조이 아이스핀 360 메쉬 · AI #1 (85.0점) · 하루 723원 · 남은 기간 33.1개월**입니다.

### 모바일 — iPhone 390×844 / Galaxy 360×800

| 모바일 390×844 (iPhone UA) | 모바일 360×800 (Galaxy UA) |
| :---: | :---: |
| ![모바일 390px](docs/screenshots/mobile-390.png) | ![모바일 360px](docs/screenshots/mobile-360.png) |

- 360px·390px 모두 `제품 선택` 드롭다운이 졸업 결론 카드 안에 들어오고 가로 스크롤이 없습니다.

---

## 핵심 기능 & 데이터로 찾은 3가지 사실

- **졸업 시계 & 3종 시각화**: 아이 정보 1줄 요약 바 바로 아래에서 성장곡선 교차점 · 수명 막대 비교 · 가성비 사분면(AI 순위 vs 원/일 비용)을 탭으로 전환합니다.
- **기본 기준(남아 14개월 · 79.5cm · 10.6kg) 실계산 요약**:
  1. **AI 순위 vs 하루 비용 역전**: 주간 스냅샷(`2026-W52`) 기준 `AI #2 싸이벡스 클라우드 T i-Size (베이스 포함)`(하루 3,450원)은 `AI #1 스토케 요요 3 (6+)`(하루 1,112원) 대비 약 **3.1배** 비용 차이가 납니다(실시간 API v2에서는 순위에 따라 `부가부 폭스 5` 하루 2,203원 vs `조이 아이스핀 360 메쉬` 하루 723원, 약 **3.0배** 등 자동 재계산).
  2. **사용 기간 격차**: 신장 87cm 한도인 `싸이벡스 클라우드 T i-Size`(7.6개월 · 하루 3,450원)와 주니어용 `브라이택스 키드픽스 프로 i-Size`(98.4개월 · 하루 205원)처럼 같은 카시트 안에서도 수명과 원/일 비용이 크게 갈립니다.
  3. **병목 원인 분포**: 신장·체중·권장 월령 중 어느 기준이 먼저 막히는지 자동 집계해 첫 화면 카드(`ThreeKeyFactsCard`)와 정적 HTML에 함께 보여 줍니다.
- **졸업 뒤 바로 할 일 (`NextActionCard`)**: 당근 판매 글 초안 복사(중고 시세 추정 없이 정가·사용 기간·D-90만 기재), 물려주기/가족 공유 요약 및 조건 링크(`?g=M&m=14&h=79.5&w=10.6&item=...`) 복사, 다음 단계 갈아타기 추천 1~2개 비교, `.ics` 캘린더 알림 **2건(졸업 D-90 판매 타이밍 + 졸업 D-Day)** 저장을 지원합니다.
- **재방문 성장 기록 변화 비교**: `localStorage`에 성장 기록을 저장할 때마다 직전 기록 대비 키 `+cm`, 몸무게 `+kg`, **예상 졸업일이 ±N개월 바뀌었어요**를 자동 계산해 표시하며, 6개월 이내 졸업 임박 제품에는 `D-XX` 배지를 노출합니다.

---

## GenRank API v2 연동 경로

| 앱 서버 경로 | 업스트림 GenRank API v2 호출 | 용도 |
| :--- | :--- | :--- |
| `GET /api/categories` | `GET /categories?language=ko` | 카테고리 메타데이터 조회 |
| `GET /api/rankings` | `GET /categories/{slug}/rankings?language=ko&limit=50` | 카테고리별 실시간 AI 추천 순위·점수 |
| `GET /api/snapshot` | 3개 카테고리 rankings 병렬 호출 + 스냅샷 병합 | 앱 초기 로드(실시간 1개 이상 성공 시만 `live`, 실패·지연 시 폴백 배너) |

- 대상 카테고리: `products-baby-strollers`(카시트·유모차), `products-baby`(아기띠), `products-baby-clothing`(유아동 의류 KS K 0051 80~140호 + AI 추천 브랜드)
- 주간 스냅샷 갱신: `GENRANK_API_KEY=... npm run fetch:snapshot` (`.github/workflows/update-genrank-snapshot.yml`)
- 오류·지연 대응: 2초 이상 응답 지연 안내 배너, API 오류/폴백 시 측정 주 표시 + 재시도 배너, 빈 결과 안내 화면 제공

---

## 데이터 출처 & SEO

- **성장곡선 기준**: 질병관리청 × 대한소아청소년과학회 「2017 소아청소년 성장도표」 (`data/kdca-growth-2017.json`)
  - https://www.data.go.kr/data/15076588/fileData.do
  - https://knhanes.kdca.go.kr/knhanes/grtcht/main.do
- **제품 공식 사용 한도**: `data/product-limits.json` (공식 신장·체중 상한이 확인되지 않은 모델은 추정하지 않고 `한도 미등록`으로 표기)
- **SSG 프리렌더 & 메타태그**: `scripts/prerender.mjs`가 홈(`/`), 카테고리(`/c/:slug`), 제품(`/item/:slug`) 정적 HTML `<div id="root">` 상단에 **실제 계산 결과·새 사실 3가지·졸업 뒤 할 일**과 고유 `<title>`, `<meta name="description">`, `og:*`, `canonical`을 생성합니다. (`public/og-image.png`, `dist/sitemap.xml`, `dist/robots.txt`)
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
