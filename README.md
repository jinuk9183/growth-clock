# 몇 달 더 쓰나요? — 아이 성장 졸업 시계

내일 유모차·카시트·아기띠를 결제하거나 당근에서 중고로 사기 전날 밤, 우리 아이 키·몸무게로 몇 달 더 쓸 수 있는지와 하루당 실제 비용을 10초 만에 견주는 부모를 위해 만들었습니다. 「몇 달 더 쓰나요?」는 AI 추천 육아용품의 '졸업' 시계입니다.

**차별점 — 단순 의류 계절 추천이 아닙니다**: 카시트·유모차·아기띠 **34개 제품 한도 + KS 유아동 의류 7호(80~140호)** 교차 계산, 질병관리청 2017 성장도표 **P15/P50/P85 성장 속도 3시나리오 병목 비교**, **하루 실제 비용(원/일)과 AI 순위 역전(↑계단)** 사분면, **졸업 D-90 당근 판매 타이밍 `.ics`·D-Day 알림·성장 기록 변화 추적**까지 한 화면에 묶은 종합 육아용품 졸업 시계입니다.

- **배포 주소**: https://growth-clock-xivw.vercel.app/
- **시연 영상 (YouTube)**: https://www.youtube.com/watch?v=TaEwcAIjshU

## 실제 호출하는 GenRank API v2 업스트림 (서버리스 코드 대조, 2027-01-01)

```http
GET https://www.genrank.com/api/v2/categories?language=ko
GET https://www.genrank.com/api/v2/categories/products-baby-strollers/rankings?language=ko&limit=50
GET https://www.genrank.com/api/v2/categories/products-baby/rankings?language=ko&limit=50
GET https://www.genrank.com/api/v2/categories/products-baby-clothing/rankings?language=ko&limit=50
Authorization: Bearer $GENRANK_API_KEY   (서버 환경변수 전용 · 브라우저 번들 노출 0건)
```

- `api/categories.ts` → `fetchGenRankEndpoint('categories', { language: 'ko' })` (기본 베이스 `https://www.genrank.com/api/v2`).
- `api/rankings.ts` → `categories/{slug}/rankings?language=ko` (slug: `products-baby-strollers` · `products-baby` · `products-baby-clothing`).
- `api/snapshot.ts` · `api/rank-shift.ts` → `server/genrankProxy.ts`의 `TARGET_RANKING_SLUGS` 3개를 `categories/{slug}/rankings?language=ko&limit=50`으로 병렬 호출하고 응답 `rankings`·`week_start`·`methodology_version`을 주간 캐시(`data/weekly-cache/<weekKey>.json`)에 저장. 실패·키 없음 시 `data/genrank-snapshot.json`(2026-W52 · 2026-12-20)으로 자동 폴백.
- `scripts/fetch-snapshot.mjs`(주간 스냅샷 갱신) → 같은 베이스에서 `categories/{slug}/matrix?language=ko` · `citations?language=ko` · `history?language=ko`를 추가 호출.

### GenRank API v2 응답 → 화면 핵심 계산 매핑표 (실측 응답·코드 대조, 2027-01-02)

| GenRank API v2 응답 필드 (실측) | 매칭·변환 파일 · 함수 | 화면에 새로 만들어지는 결과 |
| :--- | :--- | :--- |
| `rankings[].slug` · `rankings[].name` · `rankings[].rank` · `rankings[].score` | `src/lib/liveMatch.ts` `matchSpecToLiveRanking()` (slug 일치 → 정규화 이름 → 모델 별칭 → 대표 브랜드 순) → `src/App.tsx` `allEvaluatedMap` | **④ 실시간 제품 매칭**: 제품 한도표 34종과 실응답을 매칭해 제품별 `AI #순위 · 점수`를 부여(유아동 의류는 `liveToClothingGenRankItem()` · `findClothingBrandMeta()`로 상위 12개 브랜드 연결) |
| `rankings[].rank` | `src/lib/growth.ts` `evaluateProductGraduation()`(질병관리청 성장도표 × 제조사 한도로 `dailyCostKrw` 계산) → `rankProductsWithReversal()`(`valueRank` · `rankDelta = rank − valueRank`) → `InsightBanner.tsx` · `GraduationVerdictBanner.tsx` · `ProductRankList.tsx` | **① AI 순위 역전(`↑계단`)**: AI 추천 순위와 하루 실제 비용 순위를 대조해 `AI #N → 실제 가성비 #M위 (↑K)` 배지 · `K계단` 표시 |
| `rankings[].rank` · `rankings[].score` | `src/components/ValueScatterChart.tsx` (X축 `dailyCostKrw` · Y축 `item.rank` · 중앙값 분할선) | **② 가성비 사분면**: `AI 상위·저비용(추천)` / `AI 상위·고비용(주의)` / `숨은 가성비` / `비교 후순위` 4분면과 점 선택 시 `AI #순위 (점수)` |
| `rankings[].previous_rank` · `rankings[].rank` · `week_start` · `methodology_version` | `server/genrankProxy.ts` `parseLiveRankingsResponse()` → `getWeeklyRankShiftPayload()` (`GET /api/rank-shift`), 직전 주 캐시 rank(없으면 `previous_rank`) − `rank` = `delta` → `src/components/WeeklyRankShiftCard.tsx` | **③ 주간 순위 변동 시계**: `제품 prev→rank위 (N계단 상승/하락)` 헤드라인, 급상승·급하락 상위 3개, 직전 주 1위 대비 이번 주 1위의 졸업 시점 변화, 측정 주 라벨 |

- **데이터 결합 경계**: 제조사 사용 한도(cm·kg·권장 월령, `data/product-limits.json`)와 질병관리청 2017 성장도표(`data/kdca-growth-2017.json`)는 GenRank가 제공하지 않는 물리·생체 기준표라 별도 공공·공식 데이터로 결합하며, 추천 제품 목록·AI 순위·AI 점수·주간 순위 변동·순위 역전 판정은 모두 GenRank API v2 실응답에서 계산합니다(측정 주 단위 캐시, API 실패·키 없음 시에만 직전 주 캐시 또는 `data/genrank-snapshot.json` 폴백). 상세 매트릭스·인용 출처·주차별 추이는 주간 스냅샷 갱신(`scripts/fetch-snapshot.mjs`)이 저장한 `matrix`·`citations`·`history`를 표시합니다.

## 모바일 360/390px 실측 (라이브 배포 기준, 스크롤 없이 보는 시각 근거)

| 뷰포트 | `scrollWidth / innerWidth` | 가로 넘침 | 스크롤 후 `header.getBoundingClientRect().top` | 헤더 `position` / 높이 | 주요 터치 타깃 실측 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 360×800 (Android) | `360 / 360` | **0px** | **0** (scrollY 600) | `sticky` / **57px** | 헤더 도움말 44×44 · 카테고리 탭 44px · 즉시 행동 3버튼 44px |
| 390×844 (iPhone) | `390 / 390` | **0px** | **0** (scrollY 600) | `sticky` / **57px** | 헤더 도움말 44×44 · 카테고리 탭 44px · 즉시 행동 3버튼 44px |
| 1440×900 (PC) | `1440 / 1440` | 0px | 0 (scrollY 0·377·819·1441) | `sticky` / 57px | — |

- `html, body { overflow-x: clip }` 적용 후 scrollY 600에서도 상단 헤더가 `top: 0`(높이 57px, `sticky`)에 고정되고, 360px·390px 모두 가로 넘침은 0px입니다.

| 모바일 390px 첫 화면 | 모바일 390px 스크롤 후 고정 헤더 (scrollY 600) | 모바일 360px 스크롤 후 고정 헤더 |
| :---: | :---: | :---: |
| ![모바일 390px](docs/screenshots/mobile-390.png) | ![모바일 390px 고정 헤더](docs/screenshots/mobile-390-sticky.png) | ![모바일 360px 고정 헤더](docs/screenshots/mobile-360-sticky.png) |
| 390×844 · 가로 넘침 0px · 졸업 눈금자 카드 · 즉시 행동 3버튼(각 44px) | scrollY 600에서도 헤더 `top 0` · 높이 57px · `sticky` | 360×800 · 가로 넘침 0px · 헤더 `top 0` 유지 |

| 성장 속도 3시나리오 비교 P15/P50/P85 (PC) | 모바일 오류 복구 UI `?state=error` (390×844) |
| :---: | :---: |
| ![성장 속도 3시나리오 비교](docs/screenshots/desktop-growth-scenarios.png) | ![모바일 390px 오류 상태 복구 UI](docs/screenshots/mobile-390-state-error.png) |
| 졸업 배너 안에서 P15 느림 · P50 평균 · P85 빠름 3시나리오를 한눈에 비교 | `다시 불러오기` · `스냅샷만 보기` · `기본 조건으로 보기` 3개 복구 버튼 |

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

## v9 업데이트 요약 (데이터의 새 쓰임 근거 보강, 2027-01-02)

- **「GenRank API v2 응답 → 화면 핵심 계산 매핑표」 추가**: 라이브 실측 응답 필드(`rankings[].rank` · `score` · `name` · `slug` · `previous_rank`, `week_start`, `methodology_version`)가 `liveMatch.ts` → `growth.ts` → `ValueScatterChart` · `InsightBanner` · `WeeklyRankShiftCard`에서 ① AI 순위 역전(`↑계단`) ② 가성비 사분면 ③ 주간 순위 변동 시계(`/api/rank-shift`) ④ 실시간 제품 매칭으로 변환되는 과정을 함수 단위로 대조해 정리했습니다.
- **데이터 결합 경계 명시**: GenRank가 제공하지 않는 제조사 한도·질병관리청 2017 성장도표만 공공·공식 데이터로 결합하고, 순위·점수·주간 변동·역전 판정은 GenRank API v2 실응답에서 계산함을 밝혔습니다(실패·키 없음 시에만 직전 주 캐시·스냅샷 폴백).
- v8의 API URL 블록·모바일 360/390px 실측표·대표 스크린샷 5장·차별점 문단은 그대로 유지했고, 앱 코드(`src/`, `api/`, `server/`, `scripts/`, `data/`)와 `docs/screenshots/` 이미지는 v8(`a5551c7`) 그대로입니다.

---

## v8 업데이트 요약 (README·제출 설명 보강, 2027-01-01)

- **실제 호출 GenRank API v2 업스트림 전체 URL를 문서 최상단 코드 블록에 노출**: `api/categories.ts` · `api/rankings.ts` · `api/snapshot.ts` · `api/rank-shift.ts` · `server/genrankProxy.ts` 코드와 1:1 대조한 4개 URL + 인증 헤더. 키는 서버 전용이며 브라우저 번들 노출 0건.
- **모바일 360/390px 시각 근거를 상단으로 이동**: 실측 표(가로 넘침 0px · scrollY 600 header top 0 · 높이 57px · 주요 터치 타깃 44px)와 대표 스크린샷 5장(`mobile-390.png` · `mobile-390-sticky.png` · `mobile-360-sticky.png` · `desktop-growth-scenarios.png` · `mobile-390-state-error.png`)을 스크롤 없이 먼저 배치.
- **독창성 차별점을 첫 문단에 명시**: 의류 계절 추천이 아니라 카시트·유모차·아기띠 34개 + KS 의류 7호 교차 계산 · P15/P50/P85 성장 속도 3시나리오 병목 비교 · 하루 실제 비용(원/일)과 AI 순위 역전(↑계단) · 졸업 D-90 `.ics`·성장 기록 변화 추적까지 묶은 종합 육아용품 졸업 시계.
- 앱 코드(`src/`, `api/`, `scripts/`)와 `docs/screenshots/` 이미지는 v7(`ccd35c1`) 그대로 유지했습니다.

---

## v7 업데이트 요약 (2027-01-01)

- **`header.sticky` 고정 버그 수정**: `src/index.css`의 `html`, `body`에 있던 `overflow-x: hidden`을 `overflow-x: clip`으로 교체해, 스크롤해도 상단 헤더가 화면 맨 위(`top: 0`)에 그대로 고정됩니다.
- **성장 속도 3시나리오 비교 (P15 느림 / P50 평균 / P85 빠름)**: `GrowthScenarioStrip` + `evaluateGrowthScenarios()`가 질병관리청 2017 성장도표의 세 백분위 곡선을 따라 성장할 때의 졸업 연월 · 남은 개월 · 하루당 비용 · P50 대비 차이(개월/원)를 졸업 배너 안에서 항상 보여 줍니다. 예: 조이 아이스핀 360(`P50 34.0개월 703원/일` vs `P85 29.6개월 808원/일`, `-4.4개월 / +105원/일`), 스토케 요요 3(`P50 22.0개월 1,001원/일` vs `P85 14.8개월 1,487원/일`, `-7.2개월 / +486원/일`).
  - 일부 제품은 P15와 P50이 같은 값으로 나오는데, 느린 성장 곡선(P15)에서도 제품 권장 월령 상한이 신장·체중 한도보다 먼저 걸려 두 시나리오의 졸업 시점이 같아지기 때문입니다(계산상 정확한 값이며 P50 대비 차이는 `0개월 / 0원/일`).
- **오류·지연·빈 결과 복구 UI 강화 (`?state=slow|empty|error`)**: 오류 화면에 `다시 불러오기` · `스냅샷만 보기` · `기본 조건으로 보기` 3개 버튼, 지연 배너(2초 초과)에 `기본 조건으로 보기`, 빈 결과 화면에 `다시 불러오기` · `기본 조건으로 보기`를 추가해 어느 상태에서든 한 번에 정상 화면으로 돌아올 수 있습니다.
- **페이지별 `og:image` 메타 분기**: `usePageMeta.ts`와 `scripts/prerender.mjs`가 홈(`?scope=home`) · 카테고리(`?scope=category&c=...`) · 제품(`?scope=item&i=...`)마다 서로 다른 `og:image` · `twitter:image` · `og:image:alt`를 내보내고, 프리렌더 빌드가 45개 페이지의 고유 `og:image`를 자동 검증합니다.
- **v7 스크린샷 13장 재촬영**: 아래 전체 스크린샷의 PC 7장 · 모바일 6장을 라이브 배포(2026-12-27 주차)에서 다시 촬영해 `docs/screenshots/`에 반영했습니다.

---

## 전체 스크린샷 (PC 7장 · 모바일 6장)

| PC 홈 (첫 화면) | PC 성장곡선 |
| :---: | :---: |
| ![PC 홈 첫 화면](docs/screenshots/desktop-home-hero.png) | ![PC 성장곡선](docs/screenshots/desktop-growth-curve.png) |

| PC 수명 막대 비교 | PC 가성비 사분면 |
| :---: | :---: |
| ![PC 수명 막대 비교](docs/screenshots/desktop-lifespan-bars.png) | ![PC 가성비 사분면](docs/screenshots/desktop-value-scatter.png) |

| 모바일 390px | 모바일 360px |
| :---: | :---: |
| ![모바일 390px](docs/screenshots/mobile-390.png) | ![모바일 360px](docs/screenshots/mobile-360.png) |

| 공유 카드 모달 (모바일 390px) | 첫 화면 주간 순위 변동 시계 (PC 1440×900) |
| :---: | :---: |
| ![공유 카드 모달](docs/screenshots/mobile-390-share-card.png) | ![첫 화면 주간 순위 변동 시계](docs/screenshots/desktop-weekly-shift.png) |
| `졸업 카드 만들기` 버튼으로 여는 1080×1350 공유 카드 미리보기 모달 | 주간 헤드라인 변동과 급상승·급하강 상위 3개를 보여 주는 첫 화면 |

| 성장 속도 3시나리오 비교 (PC, v7) | 오류 상태 복구 UI `?state=error` (PC, v7) |
| :---: | :---: |
| ![성장 속도 3시나리오 비교](docs/screenshots/desktop-growth-scenarios.png) | ![오류 상태 복구 UI](docs/screenshots/desktop-state-error.png) |
| 졸업 배너 안에서 P15 느림 · P50 평균 · P85 빠름 3시나리오를 한눈에 비교 | `다시 불러오기` · `스냅샷만 보기` · `기본 조건으로 보기` 3개 복구 버튼 |

| 모바일 390px 스크롤 후 고정 헤더 (v7) | 모바일 360px 스크롤 후 고정 헤더 (v7) | 모바일 390px 오류 상태 복구 UI `?state=error` (v7) |
| :---: | :---: | :---: |
| ![모바일 390px 스크롤 고정 헤더](docs/screenshots/mobile-390-sticky.png) | ![모바일 360px 스크롤 고정 헤더](docs/screenshots/mobile-360-sticky.png) | ![모바일 390px 오류 상태 복구 UI](docs/screenshots/mobile-390-state-error.png) |
| scrollY 600에서도 헤더 `top: 0` 고정 | 360px에서도 가로 넘침 0px · 헤더 고정 유지 | `다시 불러오기` · `스냅샷만 보기` · `기본 조건으로 보기` |

---

## 핵심 기능 & 재방문 활용

- **졸업 시계 & 3종 시각화**: 아이 정보 1줄 요약 바 바로 아래에서 성장곡선 교차점 · 수명 막대 비교 · 가성비 사분면(AI 순위 vs 원/일 비용)을 탭으로 전환합니다.
- **성장 속도 3시나리오 비교 (v7)**: 졸업 배너 안에서 P15(느림) · P50(평균) · P85(빠름) 성장 곡선별 졸업 연월 · 남은 개월 · 하루 비용과 P50 대비 차이를 항상 표시합니다.
- **재방문 활용 (성장 기록 변화 추적 + D-90·D-Day .ics 알림)**:
  - 첫 화면의 성장 기록 스트립에서 `[오늘 기록 저장]`을 누르면 브라우저(`localStorage`)에 저장되며, 직전 측정 대비 **키(+cm) · 몸무게(+kg) · 예상 졸업일(±N개월)** 변화를 즉시 표시합니다.
  - 6개월 이내 졸업 임박 제품에는 **`D-XX` 배지**를 띄우고, `.ics` 캘린더 저장 버튼으로 **졸업 D-90 판매 타이밍 + 졸업 D-Day 알림 2건**을 함께 추가할 수 있습니다.
- **기본 기준(남아 14개월 · 79.5cm · 10.6kg) 실계산 요약**:
  1. **AI 순위 vs 하루 비용 역전**: 주간 스냅샷(`2026-W52 · 2026-12-20`) 기준 `AI #2 싸이벡스 클라우드 T i-Size (베이스 포함)`(하루 3,450원)은 `AI #1 스토케 요요 3 (6+)`(하루 1,112원) 대비 약 **3.1배** 비용 차이가 납니다(실시간 API v2에서는 순위에 따라 자동 재계산).
  2. **사용 기간 격차**: 신장 87cm 한도인 `싸이벡스 클라우드 T i-Size`(7.6개월 · 하루 3,450원)와 주니어용 `브라이택스 키드픽스 프로 i-Size`(98.4개월 · 하루 205원)처럼 같은 카시트 안에서도 수명과 원/일 비용이 크게 갈립니다.
  3. **병목 원인 분포**: 신장·체중·권장 월령 중 어느 기준이 먼저 막히는지 자동 집계해 첫 화면 카드(`ThreeKeyFactsCard`)와 정적 HTML에 함께 보여 줍니다.
- **졸업 뒤 바로 할 일 (`NextActionCard`)**: 당근 판매 글 초안 복사(중고 시세 추정 없이 정가·사용 기간·D-90만 기재), 물려주기/가족 공유 요약 및 조건 링크(`?g=M&m=14&h=79.5&w=10.6&item=...`) 복사, 다음 단계 갈아타기 추천 1~2개 비교, `.ics` 캘린더 알림 2건 저장을 지원합니다.

- **첫 화면 간결화 (v6)**: 스크롤 부담을 줄이고 즉시 행동할 수 있도록 첫 화면을 **① 아이 정보 1줄 요약 바 → ② 졸업 결론 배너 + 즉시 행동 3버튼(`[졸업 카드 만들기]` · `[당근 글 복사]` · `[.ics 알림 저장]`) → ③ 오늘 기록 저장 스트립(직전 대비 변화 · `D-XX` 임박 배지) → ④ 주간 순위 변동 시계 → ⑤ AI 상위 3개 제품(동적 비용 격차 헤드라인 포함)** 순서로 고정하고, 3종 시각화 차트·반전 발견·핵심 사실·다음 단계 카드·전체 비교 목록(검색)·GenRank 상세 인사이트는 `자세히 보기` 접이식 영역에 유지했습니다.

---

## 이번 주 순위 변동

- **컴포넌트 & API**: `src/components/WeeklyRankShiftCard.tsx`가 `GET /api/rank-shift?category=...` (`server.ts`, `api/rank-shift.ts`) 응답을 받아 결론 배너 바로 아래에 **주간 헤드라인 변동 · 직전 주 1위 대비 졸업 시점 차이 · 급상승/급하락 상위 3개(화살표·계단 수) · 측정 주와 개별 GenRank.com 링크**를 표시합니다.
- **실제 데이터 원칙**: `previous_rank` 또는 직전 주 캐시 스냅샷이 있는 항목만 집계합니다. 변동이 없으면 `지난주 대비 변동 없음`, 비교 대상이 없으면 `비교할 이전 주 없음`으로 솔직하게 표시합니다.
- **캐시·갱신 구조**: `server/genrankProxy.ts`는 측정 주(`weekKey`)를 키로 **메모리 캐시(`memoryCacheByWeek`, 1시간 재확인 주기)**와 **파일 스냅샷 캐시(`data/weekly-cache/<weekKey>.json`)**를 함께 사용합니다. 서버리스처럼 쓰기 불가 환경에서는 파일 저장 실패를 안전하게 무시하고 메모리 캐시와 번들된 주간 스냅샷(`data/genrank-snapshot.json`)을 폴백으로 사용해, 같은 측정 주 안에서 업스트림 GenRank API v2 호출을 최소화하면서도 새 측정 주가 열리면 자동으로 최신 순위를 채택하고 직전 주 대비 변동을 계산합니다.

---

## 공유 카드 (1080×1350 PNG)

- **구성**: `GraduationVerdictBanner`의 **`졸업 카드 만들기`** 버튼을 누르면 `src/components/GraduationShareCard.tsx` 모달이 열립니다. 아이 이름(선택 입력, 비우면 `"우리 아이"`), 제품명·브랜드, 큰 글자 `"YYYY년 MM월 졸업"`, `"남은 N개월 · 하루 N원"`, `"질병관리청 2017 성장도표 XX백분위 · 한도 ..."`, 하단 `"growth-clock-xivw.vercel.app"` 및 측정 주가 담긴 **1080×1350 세로 카드**를 렌더링합니다.
- **구현 방식**: `html-to-image` 같은 외부 패키지 없이 브라우저 **HTML5 Canvas 2D**로 직접 그리며, 기존 팔레트(`#FBF8F3` 아이보리 / `#1B4332` 딥그린 / `#1F2421` 잉크)만 사용해 그라데이션·이모지·유리 효과를 배제했습니다.
- **저장·공유**: `[이미지 저장]`(PNG 다운로드), `[공유하기]`(Web Share API `navigator.share({ files })`, 미지원 브라우저는 자동 다운로드 폴백), `[닫기]` 버튼 모두 최소 44px 터치 영역을 확보했습니다.

---

## 상태 데모 URL 3종

앱 상단 **`도움말`** 패널 안의 링크 또는 아래 쿼리 파라미터로 오류·빈 결과·지연 화면을 바로 확인할 수 있습니다(푸터에는 배치하지 않음).

| 상태 | 쿼리 URL | 동작 |
| :--- | :--- | :--- |
| 지연(Slow) | `/?state=slow` | 서버 4.5초 지연 응답 → 2초 초과 시 `SlowLoadingBanner`(경과 안내 + `기본 조건으로 보기`) 및 로딩 스켈레톤 표시(8초 초과 시 타임아웃 처리) |
| 빈 결과(Empty) | `/?state=empty` | 빈 카테고리 응답 → `EmptyCategoryState`(원인 안내 + `다시 불러오기` + `기본 조건으로 보기` + 다른 카테고리 이동) 표시 |
| 오류(Error) | `/?state=error` (또는 `/?simulate=error`) | 503 오류 응답 → `ApiErrorState`(오류 안내 + `다시 불러오기` + `스냅샷만 보기` + `기본 조건으로 보기`) 표시 |

---

## GenRank API v2 연동 경로 및 개별 출처 링크

| 카테고리 | 개별 GenRank.com 페이지 | 앱 서버 경로 | 업스트림 GenRank API v2 전체 URL | 측정 주 |
| :--- | :--- | :--- | :--- | :--- |
| 유모차·카시트 | https://www.genrank.com/ko-kr/c/products-baby-strollers | `GET /api/snapshot` · `GET /api/rankings` · `GET /api/rank-shift` | `GET https://www.genrank.com/api/v2/categories/products-baby-strollers/rankings?language=ko&limit=50` | `2026-W52 · 2026-12-20` |
| 유아용품(아기띠) | https://www.genrank.com/ko-kr/c/products-baby | `GET /api/snapshot` · `GET /api/rankings` · `GET /api/rank-shift` | `GET https://www.genrank.com/api/v2/categories/products-baby/rankings?language=ko&limit=50` | `2026-W52 · 2026-12-20` |
| 유아동 의류 | https://www.genrank.com/ko-kr/c/products-baby-clothing | `GET /api/snapshot` · `GET /api/rankings` · `GET /api/rank-shift` | `GET https://www.genrank.com/api/v2/categories/products-baby-clothing/rankings?language=ko&limit=50` | `2026-W52 · 2026-12-20` |
| 카테고리 메타 | — | `GET /api/categories` | `GET https://www.genrank.com/api/v2/categories?language=ko` | — |

### GenRank 개별 카테고리·제품(엔티티) 링크 8개 (라이브 GenRank 페이지 링크에서 확인)

- 카테고리 3개: https://www.genrank.com/ko-kr/c/products-baby-strollers · https://www.genrank.com/ko-kr/c/products-baby · https://www.genrank.com/ko-kr/c/products-baby-clothing
- 개별 제품(엔티티) 5개: 조이 아이스핀 360 https://www.genrank.com/ko-kr/e/%EC%A1%B0%EC%9D%B4-%EC%95%84%EC%9D%B4%EC%8A%A4%ED%95%80-360 · 리안 솔로 https://www.genrank.com/ko-kr/e/%EB%A6%AC%EC%95%88-%EC%86%94%EB%A1%9C · 리안 그램플러스 https://www.genrank.com/ko-kr/e/%EB%A6%AC%EC%95%88-%EA%B7%B8%EB%9E%A8%ED%94%8C%EB%9F%AC%EC%8A%A4 · 싸이벡스 리베르(Cybex Libelle) https://www.genrank.com/ko-kr/e/cybex-libelle · 스토케 요요³(Stokke Yoyo³) https://www.genrank.com/ko-kr/e/stokke-yoyo%C2%B3
- 주간 스냅샷 갱신 시 함께 호출: `https://www.genrank.com/api/v2/categories/{slug}/matrix?language=ko` · `citations?language=ko` · `history?language=ko`

- 오류·지연·빈 결과 처리: 8초 타임아웃(`AbortController`), 2초 초과 지연 배너(`SlowLoadingBanner`), 실제/시뮬레이션 오류 시 `ApiErrorState`(스냅샷 표시 안내 + 재시도 + 스냅샷만 보기), 빈 검색/카테고리(`EmptySearchState` · `EmptyCategoryState` + 초기화/다른 카테고리 이동), 폴백 배너를 모두 연결했습니다.
- 주간 스냅샷 갱신: `GENRANK_API_KEY=... npm run fetch:snapshot` (`.github/workflows/update-genrank-snapshot.yml`)

---

## 검색 노출 & 고유 주소(SEO)

- **정적 프리렌더**: `scripts/prerender.mjs`가 홈(`/`), 카테고리(`/c/:slug`), 제품(`/item/:slug`) **총 45개 정적 HTML 페이지**와 `dist/sitemap.xml`, `dist/robots.txt`를 생성하고, 빌드 시 모든 페이지의 **고유 `title` · 고유 `description` · `og:title` · `og:description` · `og:image` · `canonical` 45건**을 자동 검증합니다.
- **동적 메타 갱신**: 클라이언트 이동(`src/hooks/usePageMeta.ts`) 시에도 현재 선택된 카테고리/제품의 졸업 연월·남은 개월·하루 비용으로 `title`, `description`, `og:*`, `twitter:*`, `canonical`을 실시간 갱신합니다.
- **페이지별 `og:image` 분기 (v7)**: 홈 `?scope=home`, 카테고리 `?scope=category&c=:slug`, 제품 `?scope=item&i=:slug`로 `og:image`·`twitter:image`·`og:image:alt`를 페이지마다 다르게 출력하고, 프리렌더 빌드가 45개 페이지 고유 `og:image` 중복 없음을 검증합니다.
- **성장곡선 기준**: 질병관리청 × 대한소아청소년과학회 「2017 소아청소년 성장도표」 (`data/kdca-growth-2017.json`) — [공공데이터포털 15076588](https://www.data.go.kr/data/15076588/fileData.do) / [질병관리청 성장도표](https://knhanes.kdca.go.kr/knhanes/grtcht/main.do)
- **보안 헤더**: `vercel.json`에 `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` 적용

| 구분 | `title` 예시 | `description` 예시 | `canonical` 예시 |
| :--- | :--- | :--- | :--- |
| 홈 (`/`) | `몇 달 더 쓰나요? — 아이 성장 졸업 시계` | 내일 유모차·카시트·아기띠를 결제하거나 당근에서 중고로 사기 전날 밤, 우리 아이 키·몸무게로 몇 달 더 쓸 수 있는지와 하루당 실제 비용을 10초 만에 견주는 부모를 위해 만들었습니다. | `https://growth-clock-xivw.vercel.app/` |
| 카테고리 (`/c/:slug`) | `카시트·유모차 졸업 시계 & 하루당 비용 비교 \| 몇 달 더 쓰나요?` | 내일 유모차·카시트·아기띠를 결제하거나 당근에서 중고로 사기 전날 밤, … 카시트·유모차 총 23개 모델의 예상 졸업일·하루 비용을 확인하세요. (2026-W52 · 2026-12-20) | `https://growth-clock-xivw.vercel.app/c/products-baby-strollers` |
| 제품 (`/item/:slug`) | `싸이벡스 클라우드 T i-Size (베이스 포함) 몇 달 더 쓰나요? (2027년 08월까지 · 7.6개월 남음)` | 싸이벡스 클라우드 T i-Size (베이스 포함) 기본 기준(남아 14개월 · 79.5cm · 10.6kg) 2027년 08월까지 · 7.6개월 남음 · 하루 약 3,450원 · 신장 한도 87cm 먼저 도달. (2026-W52 · 2026-12-20) | `https://growth-clock-xivw.vercel.app/item/cybex-cloud-t` |

---

## 디자인 시스템 (`src/index.css`)

종이 성장수첩·눈금자 콘셉트로 **아이보리 바탕 · 딥그린 포인트 · 차분한 잉크**만 사용합니다.

| 항목 | 토큰 / 기준 | 값 · 원칙 |
| :--- | :--- | :--- |
| 팔레트 (바탕·표면·선) | `--bg` / `--surface` / `--line` | `#FBF8F3` 아이보리 / `#FFFFFF` 카드 표면 / `#E5DFD3` 구분선 |
| 팔레트 (글자·강조) | `--ink` / `--forest` | `#1F2421` 본문 잉크 / `#1B4332` 메인 딥그린 |
| 팔레트 (상태) | `--safe` / `--warn` / `--expired` | `#2D6A4F` 여유(18개월+) / `#C85A32` 임박(6개월 이내) / `#9B2C2C` 한도 도달 |
| 타이포그래피 | `--font-sans` · `--text-body` · `--leading-body` | Pretendard Variable · 본문 `14px`(모바일)~`15px`(PC) · 행간 `1.55` · 숫자 `tabular-nums whitespace-nowrap` |
| 모바일 360/390px 규격 | `--space-card-mobile` · `--touch-target-min` | 카드 패딩 `16px` · 모든 주요 버튼 최소 높이 `44px` · 가로 넘침 `0px` · 즉시 행동 3버튼 1줄 고정 |
| 배제 원칙 (Anti-AI) | 표현 금지 요소 | 보라·파랑 그라데이션, 유리(블러) 효과, 이모지 아이콘, 측면 색 띠 카드 사용 안 함 |
