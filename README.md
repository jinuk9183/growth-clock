# 몇 달 더 쓰나요? — 아이 성장 졸업 시계

> **AI가 1위로 추천한 그 육아템, 우리 아이는 몇 달 뒤에 작아질까요?**

- **라이브:** https://growth-clock-xivw.vercel.app/
- **소스:** https://github.com/jinuk9183/growth-clock
- **시연 영상 (YouTube):** https://youtu.be/4Jvl1eGN3Yo
- **데이터 출처:** 질병관리청 × 대한소아청소년과학회 「2017 소아청소년 성장도표」 · GenRank.com API v2 · 제조사 공식 사용 한도(`data/product-limits.json`)
- **이 문서 기준:** 2026-12-25 KST 실서비스 확인 — 커밋 **`416c6b6`** (`feat(genrank): add live GenRank data integration and UI updates`) · `/api/snapshot` **`mode: "live"`** · `weekStart: "2026-12-20"` · `methodologyVersion: "7.2"` · `liveRankingsCount: 3`

![몇 달 더 쓰나요? 첫 화면 — PC 1440×900](docs/screenshots/desktop-home-hero.png)

---

## 1. 한 줄 소개와 핵심 가치

**「몇 달 더 쓰나요?」**는 GenRank.com이 AI 6곳(ChatGPT, Claude, Gemini, Perplexity, Google AI Overview, Naver AI Briefing)에 매주 질문을 던져 만든 **AI 추천 순위(GenRank.com API v2 실시간 연동)**와, 질병관리청 **「2017 소아청소년 성장도표」**를 결합해, 우리 아이가 유모차·카시트·아기띠·유아동 의류를 **실제로 몇 개월 더 쓸 수 있는지**와 **하루당 진짜 비용(원/일)**을 계산하는 웹앱입니다.

- AI는 "가장 많이 추천된 제품"을 알려 주지만, **"우리 아이 기준으로 언제 졸업하는지"**는 알려 주지 않습니다.
- 이 앱은 아이의 **나이·성장 상태(기본값: 남아 14개월 · 79.5cm · 10.6kg)**를 성장곡선에 올리고, 제조사의 **공식 신장·체중 한도선**과의 **교차점**을 계산해 **졸업 연월·남은 개월 수**를 답합니다.
- 같은 기준으로 **하루당 비용 = 구매가 ÷ 남은 사용 일수**를 계산해, AI 추천 1위가 실제로는 더 비쌀 수 있다는 **순위 역전**을 **가성비 사분면**에서 드러냅니다.
- 공식 한도가 확인되지 않은 모델은 수치를 **추정하지 않고 `한도 미등록`**으로 표시하며, 막대 비교에서는 AI 순위가 매칭되지 않은 모델을 **`공식 스펙`**으로 구분합니다.
- 화면 상단 배지는 지금 **`GenRank v2 라이브 (2026-12-20 기준)`** — 실제 API v2 응답이 화면의 순위·점수에 바로 반영되고 있습니다.

### 누구의 어떤 문제를 푸는가

| 사용자와 순간 | 기존에는 | 이 앱에서는 |
| :--- | :--- | :--- |
| "AI 1위 유모차 샀는데, 우리 애가 언제까지 탈 수 있지?" | 제품 페이지의 '최대 22kg'을 아이 성장과 대조해 계산해야 함 | 성장곡선과 한도선의 **교차점**을 그림으로 즉시 표시 |
| "중고로 팔아야 할까, 동생한테 물려줄까?" | 감으로 판단 | **졸업 연월·남은 개월 수**와 `.ics` 일정 추가 |
| "AI 추천 1위가 정말 가성비일까?" | 순위만 보고 구매 | **AI 순위 vs 하루당 비용 사분면**에서 역전 확인 |
| "옷은 몇 호를 언제까지 입지?" | 브랜드마다 다른 사이즈표 | **KS 표준 호수(80~140호)** 기준 착용 기간과 GenRank AI 추천 브랜드 |

---

## 2. 스크린샷 (실제 배포 사이트에서 캡처)

모든 이미지는 배포 URL(`https://growth-clock-xivw.vercel.app/`, 커밋 `416c6b6`)을 **PC 1440×900**, **모바일 390×844(iPhone UA)**, **모바일 360×800(Galaxy UA)** 뷰포트에서 2026-12-25 KST에 캡처한 실제 화면입니다(헤드리스 Chrome + CDP, `Page.captureScreenshot`).

### PC — 첫 화면 (1440×900)

![첫 화면 — GenRank v2 라이브 배지와 졸업 결론](docs/screenshots/desktop-home-hero.png)

- 상단 배지 **`GenRank v2 라이브 (2026-12-20 기준)`** · `출처: GenRank.com` — `/api/snapshot` 이 실제 API v2 응답(`mode: "live"`)을 받아온 상태입니다.
- 기본 아이 정보 **남아 · 14개월 · 79.5cm · 10.6kg** 기준으로, 라이브 1위와 매칭된 **조이 아이스핀 360 메쉬 (AI #1)** 가 선택되어 **2029년 09월까지 (딱 33.1개월 남음)** · **하루 723원** · **AI #1 (85.0점)** 을 표시합니다.

### PC — 성장곡선 탭 (1440×900)

![성장곡선 탭 — 질병관리청 2017 성장곡선과 제품 한도선의 교차점](docs/screenshots/desktop-growth-curve.png)

- 아이의 예상 성장곡선(73백분위)과 제품 신장 한도선(105cm)이 만나는 **졸업 47개월** 지점을 교차점으로 표시합니다.
- 종료 사유 **`신장 한도 105cm 먼저 도달`** · 하루 723원 · AI #1 (85.0점). 참고로 체중 한도 19kg은 만 4세 7개월, 권장 월령은 48개월입니다.

### PC — 수명 막대 비교 탭 (1440×900)

![수명 막대 비교 탭 — 남은 기간 가로 막대](docs/screenshots/desktop-lifespan-bars.png)

- AI 상위·가성비 상위 모델의 **남은 개월 수**와 **졸업 연월**을 가로 막대로 비교합니다. 막대를 누르면 상단 졸업 결론과 선택 제품이 즉시 바뀝니다.
- 예: **브라이택스 키드픽스 프로 i-Size**(AI #32 · 23.5점) 98.4개월(2035.03) 205원/일 · **부가부 폭스 5**(AI #3 · 71점) 34.0개월(2029.10) 2,203원/일 · **리안 솔로**(AI #7 · 58.6점) 34.0개월(2029.10) 522원/일.
- 색은 **곧 졸업(6개월 이하) · 주의(6~18개월) · 오래 씀(18개월+)** 3단계이며, 공식 한도만 있고 AI 순위가 매칭되지 않은 모델은 `공식 스펙` 배지로 구분합니다.

### PC — 가성비 사분면 탭 (1440×900)

![가성비 사분면 — AI 추천 순위 vs 하루당 진짜 비용](docs/screenshots/desktop-value-scatter.png)

- X축 하루당 진짜 비용(원/일), Y축 GenRank AI 순위(#1 위쪽). 중앙선 기준은 **하루 680원 / AI #25**.
- 왼쪽 위(**AI 상위 · 저비용(추천)**)가 추천 조합, 오른쪽 위(**AI 상위 · 고비용(주의)**)이 순위와 가성비가 갈리는 지점입니다. 점을 누르면 해당 제품으로 전환됩니다.
- 선택 제품 **조이 아이스핀 360 메쉬 · AI #1 (85.0점) · 하루 723원 · 남은 기간 33.1개월**.

### 모바일 — iPhone 390×844 / Galaxy 360×800

| 모바일 390×844 (iPhone UA) | 모바일 360×800 (Galaxy UA) |
| :---: | :---: |
| ![모바일 390px](docs/screenshots/mobile-390.png) | ![모바일 360px](docs/screenshots/mobile-360.png) |

- **360px·390px 모두 `제품 선택` 드롭다운이 졸업 결론 카드 안에 들어옵니다** — 카드 밖으로 넘치던 드롭다운을 `416c6b6`에서 `min-w-0 flex-1 max-w-full sm:flex-none sm:max-w-[280px]`로 고친 뒤 재캡처했습니다.
- 두 뷰포트 모두 **가로 스크롤 0** (`document.documentElement.scrollWidth` = 390 / 360) · 글자 겹침·잘림 없음.
- 상단 배지 **`GenRank v2 라이브 (2026-12-20 기준)`**, 선택 제품 **조이 아이스핀 360 메쉬 (AI #1)** · **AI #1 (85.0점)** · 2029년 09월까지 33.1개월 · 하루 723원이 모바일에서도 그대로 표시됩니다.
- 터치 타깃은 최소 36~46px(`min-h-[36px]` / `min-h-[38px]` / `min-h-[46px]`), 상단 바는 `sticky`로 스크롤 중에도 비교함(0)에 접근할 수 있습니다.

---

## 3. 사용 흐름 — 1. 아이 정보 → 2. 제품 선택 → 3. 졸업 시각화

1. **아이 정보** — 남아/여아, 개월 수(또는 생년월일), 신장, 체중을 입력합니다. 입력값은 브라우저 `localStorage`에만 저장되며 서버로 보내지 않습니다. 측정 기록을 쌓으면 **성장 기록** 드로어에서 관리할 수 있습니다.
2. **제품 선택** — 카테고리(카시트·유모차 / 아기띠 / 유아동 의류)와 제품을 고르면 상단 **선택 제품 졸업 결론** 배너가 갱신됩니다. 종료 사유(예: `신장 한도 105cm 먼저 도달`), 하루 비용, GenRank AI 순위·원문 링크가 함께 표시됩니다. 드롭다운 첫 항목은 라이브 AI 1위와 매칭된 제품입니다.
3. **졸업 시각화** — 성장곡선 / 수명 막대 비교 / 가성비 사분면 3개 탭과, 그 아래 제품 순위 리스트(기본 3개 노출, `전체 N개 펼쳐보기`)·비교함·`.ics` 일정 추가로 이어집니다.

부가 기능: **비교함**(후보 최대 6개 저장), **성장 기록**(측정 로그), **졸업 예정일 `.ics` 캘린더 추가**, **개별 SEO 주소**(`/c/:slug`, `/item/:slug`), **데이터 새로고침**(`/api/snapshot` 재요청), 오류 시 **저장된 주간 스냅샷으로 무중단 전환**.

---

## 4. GenRank.com API v2 연동 상세 (라이브 통합 · 커밋 `416c6b6`)

브라우저는 GenRank를 직접 호출하지 않습니다. 모든 호출은 Vercel Serverless Function(`/api/*`) → `server/genrankProxy.ts` → `https://www.genrank.com/api/v2` 경로로 나가며, API 키(`GENRANK_API_KEY`)는 서버 환경변수에만 있습니다.

| 이 앱의 경로 | 호출하는 GenRank API v2 | 응답 처리 |
| :--- | :--- | :--- |
| `GET /api/snapshot` (앱 첫 로딩) | `GET /categories/{slug}/rankings?language=ko&limit=50` × 3개 카테고리(`products-baby-strollers`, `products-baby`, `products-baby-clothing`) **병렬 호출** | 라이브 순위를 정규화해 `data.liveRankings`로 병합하고, `meta: { mode, fallbackReason, fetchedAt, weekStart, methodologyVersion, liveRankingsCount }` 반환. 하나라도 성공하면 `mode: "live"`, 전부 실패하면 번들 스냅샷으로 `mode: "snapshot"` + `fallbackReason` |
| `GET /api/categories` | `GET /categories?language=ko` | 라이브 카테고리 목록 정규화(`slug`/`key`/`name`), 실패 시 스냅샷 카테고리 3종으로 폴백 (`source: "live" \| "snapshot"`) |
| `GET /api/rankings?category={slug}` | `GET /categories/{key}/rankings?language=ko` | 라이브 우선, 실패 시 `data/genrank-snapshot.json`의 해당 카테고리로 폴백 (`fallbackReason`: `rate_limited` / `upstream_error` / `network_or_timeout`) |
| `GET /api/snapshot?simulate=error` | (없음 — 폴백 확인용) | `503` + `code: "UPSTREAM_UNAVAILABLE"` — 앱이 스냅샷 모드로 전환되는지 확인하는 시뮬레이션 경로 |
| 빌드/주간 수집: `npm run fetch:snapshot` | `categories/{key}/rankings`, `/matrix`, `/citations`, `/history` (`language=ko`) | `data/genrank-snapshot.json` 갱신. 키 미설정·429·오류 시 기존 스냅샷 유지 |

### 라이브 응답 검증 (2026-12-25 15:00 KST, 배포본 `416c6b6` 실측)

- `GET /api/snapshot` → `ok: true`, **`meta.mode: "live"`**, `fallbackReason: null`, **`weekStart: "2026-12-20"`**, **`methodologyVersion: "7.2"`**, **`liveRankingsCount: 3`** (`data.measurementWeek: "2026-W52"`, `measuredAt: "2026-12-20T03:00:00Z"`, `engines` 6곳)
- `GET /api/rankings?category=products-baby-strollers` → `source: "live"`, `meta`: `api_version: "v2"`, `language: "ko"`, `scope: "national"`, **`week_start: "2026-12-20"`**, `previous_week: "2026-12-13"`, **`methodology_version: "7.2"`**, `total: 377` (상위 50개 반환)
  - 실시간 상위: **① 조이 아이스핀 360 85.04점** ② 부가부 71.78 ③ 부가부 폭스5 리뉴 71.14 ④ 리안 68.29 ⑤ 잉글레시나 트윈 스케치 61.76
- `GET /api/rankings?category=products-baby-clothing` → `source: "live"`, `total: 321` — **① 탑텐키즈 280.7** ② 모이몰른 164.1 ③ 아가방 162.3 ④ 노스페이스 키즈 144.1 ⑤ 뉴발란스키즈 140.1
- `GET /api/rankings?category=products-baby` → `source: "live"`, `total: 5491` — 이 카테고리는 유아용품 전반(탑텐키즈·하기스·할리갈리 등)을 포함하므로, 앱은 명시적 모델·브랜드 별칭이 일치하는 아기띠 항목만 보수적으로 매칭합니다(`src/lib/liveMatch.ts`).
- `GET /api/categories` → `source: "live"`, 카테고리 **622개** 반환
- `GET /api/snapshot?simulate=error` → `503`, `{"ok":false,"code":"UPSTREAM_UNAVAILABLE", ...}` (스냅샷 폴백 경로 확인)
- 브라우저 번들(`/assets/index-Cc8EmJ3x.js`, 377,278 bytes) 내 `grk_`·`GENRANK_API_KEY`·`Bearer `·`Authorization` 패턴 **0건**

### 라이브 순위를 앱에 반영하는 방식

- **라이브 매칭 (`src/lib/liveMatch.ts`)**: 앱 카탈로그의 제품(`data/product-limits.json`)을 GenRank 실시간 순위 항목과 이름·슬러그·브랜드 별칭(오타·표기 차이·`리뉴`/`메쉬` 같은 수식어 제거)으로 매칭해 **실시간 순위·점수(`score`)** 를 부여합니다. 예: 카탈로그 `조이 아이스핀 360 메쉬` ↔ 실시간 1위 `조이 아이스핀 360`(85.04점) → 화면 **AI #1 (85.0점)**, `부가부 폭스 5` ↔ 실시간 3위(71.14점) → **AI #3 · 71점**, `리안 솔로` ↔ 실시간 7위(58.58점) → **AI #7 · 58.6점**.
- **매칭이 없는 제품**은 순위를 지어내지 않고 AI 배지를 붙이지 않으며, 막대 비교에서 `공식 스펙`으로 표시합니다.
- **유아동 의류**는 라이브 브랜드 순위 목록(탑텐키즈·모이몰른·아가방…)을 그대로 보여 주고, 로컬 메타데이터(`data/clothing-brands.json`)와 일치하면 핏 성향을 붙입니다.
- **상단 배지**: `mode === "live"` 이고 `liveRankingsCount > 0` 이면 **`GenRank v2 라이브 (2026-12-20 기준)`**, 아니면 `측정 주 2026-W52 · 주간 스냅샷`을 표시합니다.
- **스냅샷 폴백**: 라이브가 429·타임아웃 등으로 모두 실패하면 `data/genrank-snapshot.json`(측정 주 2026-W52, schemaVersion 2.0)의 순위·AI 6곳 편차·인용 출처·주차별 추이로 무중단 전환합니다. AI 6곳 편차(`/matrix`), 인용 출처 비중(`/citations`), 주차별 추이(`/history`) 차트는 스냅샷에 포함된 참고 데이터입니다.

### 주간 자동 갱신

`.github/workflows/update-genrank-snapshot.yml` — 매주 **일요일 12:00 KST**(`0 3 * * 0` UTC)와 수동 실행(`workflow_dispatch`)으로 `scripts/fetch-snapshot.mjs`가 스냅샷을 갱신하고 바뀐 경우 커밋합니다.

### API v2를 이 앱에서 새로 쓴 방식 (데이터의 새 쓰임)

- GenRank 순위를 **그대로 보여 주는 대시보드로 끝내지 않고**, 순위를 **질병관리청 성장도표(개월×백분위 신장·체중)** 와 **제조사 공식 한도**에 교차시켜 **"우리 아이 기준 남은 개월 수"** 라는 새 지표로 변환했습니다.
- AI 순위 상위 제품일수록 비싼 경우가 많아, **하루당 비용(원/일)** 과 **남은 기간**을 함께 계산해 **가성비 사분면**에서 순위 역전을 드러냅니다.
- 실시간 순위가 바뀌면(주차 갱신) 상단 졸업 결론·막대 비교·사분면의 AI 순위가 함께 갱신되므로, "이번 주 AI가 1위라고 추천한 제품은 우리 아이에게 몇 달짜리인가"를 매주 다시 확인할 수 있습니다.

---

## 5. 데이터와 출처

| 데이터 | 파일/경로 | 규모·내용 |
| :--- | :--- | :--- |
| 질병관리청 × 대한소아청소년과학회 「2017 소아청소년 성장도표」 | `data/kdca-growth-2017.json` | 0~216개월, 백분위 3·10·25·50·75·90·97, 신장·체중(남/여). 0~35개월은 WHO 영유아 성장기준(24개월 미만 누운 키), 36~216개월은 2017 한국 소아청소년 표준 성장도표 |
| GenRank.com API v2 주간 스냅샷 | `data/genrank-snapshot.json` | 측정 주 2026-W52(schemaVersion 2.0). 카테고리 3종(카시트·유모차 / 아기띠 / 유아동 의류)의 순위·AI 편차·인용·히스토리. 라이브 성공 시 `liveRankings`가 우선 표시되고, 실패 시 폴백 |
| 제조사 공식 사용 한도 | `data/product-limits.json` (updatedAt 2026-12-24) | 총 41개 항목 — **카시트·유모차 23개**(디럭스·절충형·휴대용·초경량 유모차, 신생아 바구니·회전형·주니어 카시트 등), **아기띠 11개**(올인원·힙시트·슬링·신생아), **유아동 의류 표준 호수 80~140호 7개**. 35개는 공식 스펙 등록(`registered`), 6개는 `unregistered`(한도 미등록)로 추정하지 않음 |
| 유아동 의류 AI 추천 브랜드 | `data/clothing-brands.json` (updatedAt 2026-12-24) | 표준 호수별 브랜드 6곳(KS K 0051 호칭 신장 ±5cm 기준). 브랜드별 핏 성향은 단일 공식 표기가 확인된 경우만, 아니면 `실측 미등록` |

**공식 출처 링크**

- 질병관리청 소아청소년 성장도표 (공공데이터포털): https://www.data.go.kr/data/15076588/fileData.do
- 질병관리청 국민건강영양조사 성장도표 안내: https://knhanes.kdca.go.kr/knhanes/grtcht/main.do
- GenRank.com (AI 추천 순위): https://www.genrank.com/ko-kr/c/products-baby-strollers · https://www.genrank.com/ko-kr/c/products-baby · https://www.genrank.com/ko-kr/c/products-baby-clothing
- 제조사 공식 사양(브랜드 공식몰·국내 KC/i-Size 안내) — 항목별 원문은 `data/product-limits.json`의 `officialSourceLabel`·`officialSourceUrl`에 기록

---

## 6. 디자인 토큰 & UX 철학

**「소아과 성장수첩 & 눈금 자(Growth Chart Journal)」** 콘셉트입니다. 보라/파랑 그라데이션과 카드 더미로 대표되는 흔한 AI 대시보드 템플릿을 의도적으로 피했습니다. 부모가 "이거 언제까지 쓸 수 있지?"를 묻는 순간은 쇼핑이 아니라 **성장 기록을 들여다보는 순간**이므로, 의료 기록지처럼 차분한 아이보리 종이 톤과 눈금·격자선으로 신뢰감을 주고, 색은 **졸업까지 남은 시간**을 뜻할 때만 씁니다.

메트릭스 정렬의 페이지 전체가 아니라 **한 화면에 결론(졸업 연월) → 그림(성장곡선) → 근거(순위·비용)** 순으로 읽히게 구성했고, 차트 3종은 탭 하나로 전환해 8,217px였던 세로 길이를 **2,180px(2.3화면)** 로 줄였습니다.

| 토큰 | 값 | 용도 |
| :--- | :--- | :--- |
| `--bg` | `#FBF8F3` | 배경 아이보리 종이 |
| `--surface` | `#FFFFFF` | 차트·카드 표면 |
| `--surface-muted` | `#F4EFE6` | 탭 배경·보조 면 |
| `--line` / `--line-strong` | `#E5DFD3` / `#D2C9B8` | hairline 구분선 / 강조 테두리 |
| `--ink` / `--ink-muted` / `--ink-subtle` | `#1F2421` / `#545B56` / `#6E746F` | 본문 잉크 / 보조 / 희미 |
| `--forest` / `--forest-hover` | `#1B4332` / `#143326` | 메인 딥 포레스트(버튼·선택 상태) |
| `--safe` / `--safe-soft` | `#2D6A4F` / `#EBF3EE` | 여유 / 오래 씀 (딥그린 계열) |
| `--warn` / `--warn-soft` | `#C85A32` / `#FAF0EC` | 임박 / 주의 (코랄) |
| `--expired` / `--expired-soft` | `#9B2C2C` / `#F8ECEC` | 만료 |
| `--ruler-tick` | `#C9BFA9` | 헤더 하단 '눈금 자' 눈금 |

- **눈금 자 헤더**: 상단 내비게이션 하단과 섹션 경계에 `repeating-linear-gradient` 눈금 띠(`.ruler-edge-bottom`)를 둬, 키 재는 자·성장그래프의 인상을 만듭니다.
- **타이포그래피**: Pretendard Variable(CDN) + 모든 수치에 `font-variant-numeric: tabular-nums`로 개월·원·백분위 숫자가 흔들리지 않게 정렬.
- **색의 의미**: 딥그린 = 안전/오래 씀, 코랄 = 주의/한도 임박, 진홍 = 이미 졸업. 색은 장식이 아니라 판정 신호로만 씁니다.
- **인쇄물 같은 차트**: 격자·눈금·백분위(3/50/97) 밴드·한도선·교차점·오늘 위치를 SVG로 직접 그렸고(`GrowthCurveChart.tsx`, `LifespanTimelineChart.tsx`, `ValueScatterChart.tsx`), 차트 위를 누르면 제품이 즉시 바뀝니다.
- **모바일 우선**: `max-w-6xl` 그리드, `sm:`/`md:` 브레이크포인트, `px-4`, `clamp()` 제목 크기, 가로 스크롤이 필요한 매트릭스 테이블만 컨테이너 내부에서 스크롤. 졸업 결론 카드의 `제품 선택` 드롭다운은 `min-w-0 flex-1 max-w-full sm:flex-none sm:max-w-[280px]`로 카드 폭 안에 맞춥니다.

---

## 7. 보안 · SEO 체크리스트 (2026-12-25 KST 라이브 확인 — `416c6b6`)

| 항목 | 상태 | 근거 |
| :--- | :---: | :--- |
| `Strict-Transport-Security` | ✅ | `max-age=63072000; includeSubDomains; preload` (Vercel 기본 응답 헤더) |
| `X-Content-Type-Options` | ✅ | `nosniff` (`vercel.json` `headers` → `/(.*)`) |
| `X-Frame-Options` | ✅ | `DENY` |
| `Referrer-Policy` | ✅ | `strict-origin-when-cross-origin` |
| API 키 브라우저 노출 | ✅ 0건 | 라이브 JS 번들 377,278 bytes에서 `grk_`/`GENRANK_API_KEY`/`Bearer `/`Authorization` 패턴 0건. 키는 서버(`server/genrankProxy.ts`)와 빌드 스크립트(`scripts/fetch-snapshot.mjs`)에서만 읽음. `VITE_*`에 키 없음 |
| SSRF·경로 조작 방지 | ✅ | 프록시가 `genrank.com` 호스트만 허용, 허용 엔드포인트 prefix(`categories`/`entities`/`runs`/`rankings`/`matrix`/`citations`/`history`)만 통과, 카테고리 slug 화이트리스트, `..`·`\` 차단, 8초 타임아웃 |
| 프리렌더 `#root` | ✅ | 라이브 `/` HTML(11,786 bytes)의 `<div id="root">` 안에 JS 없이 읽히는 h1·요약·카테고리 링크·비교 요약이 들어 있음 (`scripts/prerender.mjs`) |
| 정적 페이지 | ✅ | 홈 `/`, 카테고리 3개(`/c/products-baby-strollers`, `/c/products-baby`, `/c/products-baby-clothing`), 제품 상세 41개(`/item/:slug`) = **45개 HTML** + `sitemap.xml`(45 URL) + `robots.txt` |
| 페이지별 메타태그 | ✅ | 페이지마다 고유 `<title>`, `<meta name="description">`, `og:title`, `og:description`, `og:image`, `og:url`, `twitter:*`, `<link rel="canonical">` |
| `og-image.png` | ✅ 200 | 1200×630, `https://growth-clock-xivw.vercel.app/og-image.png` |
| `robots.txt` | ✅ 200 | `User-agent: * / Allow: /` + `Sitemap:` (noindex 없음) |
| `sitemap.xml` | ✅ 200 | 45개 `<url>`, `changefreq: weekly` |
| 구조화 데이터 | ✅ | `index.html`에 `schema.org/WebApplication` JSON-LD |
| 라우트 응답 | ✅ | `/` · `/c/*`(3) · `/item/joie-ispin-360` · `/robots.txt` · `/sitemap.xml` · `/og-image.png` · `/api/snapshot` · `/api/categories` · `/api/rankings?category=…` 모두 200 (`/api/snapshot?simulate=error`는 의도된 503) |
| 스냅샷 폴백 | ✅ | 라이브 전부 실패 시에도 `data/genrank-snapshot.json`으로 무중단 표시 (`meta.mode: "snapshot"`, `fallbackReason` 기록) |

---

## 8. 로컬 실행 & 환경변수

```bash
# 1. 설치
npm install

# 2. 개발 서버 (Express server.ts + Vite 미들웨어, 포트 3000)
npm run dev

# 3. 프로덕션 빌드 + 프리렌더 (45개 정적 HTML, sitemap.xml, robots.txt)
npm run build

# 4. (선택) GenRank.com API v2 주간 스냅샷 수동 수집
GENRANK_API_KEY=YOUR_KEY npm run fetch:snapshot
```

| 환경변수 | 필수 | 설명 |
| :--- | :---: | :--- |
| `GENRANK_API_KEY` | 서버 라이브 연동·스냅샷 수집 시 | GenRank.com API v2 키(`grk_…`). **`VITE_` 접두사 금지** — 브라우저 번들에 넣지 않습니다. Vercel Production/Preview 환경변수와 GitHub Actions Secret에 등록 |
| `GENRANK_API_BASE_URL` | 선택 | 기본값 `https://www.genrank.com/api/v2`. 호스트 allowlist(`genrank.com` 및 서브도메인) 밖이면 차단 |
| `SITE_URL` | 선택(빌드) | 프리렌더 canonical·sitemap 기준 URL. 기본값 `https://growth-clock-xivw.vercel.app` |
| `GEMINI_API_KEY` / `APP_URL` | 선택 | `.env.example`에 있는 템플릿 값(현재 기능은 위 두 변수만 사용) |

- `npm run lint` — `tsc --noEmit`
- 배포: Vercel(`vercel.json` — `rewrites`: `/api/*`, `/c/:slug` → `/c/:slug/index.html`, `/item/:slug` → `/item/:slug/index.html`)
- 로컬 실행 파일 예시: `.env.example` 참고 (`.env*`는 `.gitignore`에 포함, `.env.example`만 커밋)

---

## 9. 저장소 구조

```
api/                    Vercel Serverless Functions (/api/snapshot, /api/categories, /api/rankings)
server/genrankProxy.ts  GenRank API v2 프록시 — 3개 카테고리 라이브 순위 병합(meta.mode/weekStart/methodologyVersion),
                        호스트·엔드포인트 allowlist, 8초 타임아웃, 스냅샷 폴백
src/
  App.tsx               3개 카테고리·탭·비교함·성장 기록·드로어 상태 관리, /api/snapshot 라이브 로딩
  components/           ChartsTabCard, GrowthCurveChart, LifespanTimelineChart, ValueScatterChart,
                        GraduationVerdictBanner, ChildInputBar, ProductRankList, ProductDetailView,
                        GenRankInsightsPanel, ClothingSizeView, InsightBanner, CompareAndLogDrawer, StateViews
  lib/                  growth.ts(졸업·하루비용 계산), liveMatch.ts(실시간 순위 ↔ 카탈로그 매칭),
                        ics.ts(캘린더), storage.ts(localStorage)
  index.css             디자인 토큰 · Pretendard · 눈금 자 배경 · tabular-nums
scripts/                prerender.mjs(SSG·메타태그·sitemap·robots), fetch-snapshot.mjs(주간 스냅샷)
data/                   kdca-growth-2017.json, product-limits.json, clothing-brands.json, genrank-snapshot.json
public/                 og-image.png (1200×630), og-default.svg
docs/screenshots/       desktop-home-hero.png, desktop-growth-curve.png, desktop-lifespan-bars.png,
                        desktop-value-scatter.png, mobile-390.png, mobile-360.png
.github/workflows/      update-genrank-snapshot.yml (매주 일요일 12:00 KST)
```

---

## 10. 기술 스택

Vite 8 · React 19 · TypeScript · Tailwind CSS 4 · Express(`server.ts`, 로컬 dev) · Vercel Serverless Functions(`api/*.ts`) · `scripts/prerender.mjs`(Node SSG) · SVG 직접 렌더링(차트 라이브러리 없음) · lucide-react · Pretendard Variable

---

## 11. 출처 표기 및 정직성 원칙

- 화면 하단·프리렌더 HTML에 **데이터 출처**(GenRank.com · 질병관리청 2017 소아청소년 성장도표)와 원문 링크를 항상 표기합니다.
- 공식 신장·체중 상한이 확인되지 않은 제품은 수치를 지어내지 않고 **`한도 미등록`**으로 표시하며, 비교에서 한도 미등록 제품의 남은 개월 수는 확인된 한도 기준으로만 계산합니다.
- 실시간 GenRank 순위와 매칭되지 않는 카탈로그 제품은 순위·점수를 임의 배정하지 않고 **`공식 스펙`**으로만 표시합니다.
- 의류 브랜드별 핏 성향은 단일 공식 표기가 확인된 경우만 기재하고, 아니면 **`실측 미등록`**으로 표시합니다.
- 입력한 아이 정보는 서버로 전송·저장하지 않으며 브라우저 `localStorage`에만 남습니다.
