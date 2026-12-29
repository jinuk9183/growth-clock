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

| 공유 카드 모달 (모바일 390px) |
| :---: |
| ![공유 카드 모달](docs/screenshots/mobile-390-share-card.png) |
| `졸업 카드 만들기` 버튼으로 여는 1080×1350 공유 카드 미리보기 모달 |

| 첫 화면 주간 순위 변동 시계 (PC 1440×900) |
| :---: |
| ![첫 화면 주간 순위 변동 시계](docs/screenshots/desktop-weekly-shift.png) |
| 주간 헤드라인 변동과 급상승·급하강 상위 3개를 보여 주는 첫 화면 |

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

- **첫 화면 간결화**: 모바일(390px) 2.5스크린 안에서 결론까지 닿도록 첫 화면은 **① 아이 정보 1줄 요약 바 → ② 졸업 결론 배너 → ③ `졸업 카드 만들기` 버튼 → ④ 주간 순위 변동 시계 → ⑤ 상위 3개 미니 리스트** 순서로 고정하고, 3종 시각화 차트·성장 기록 스트립·핵심 발견·다음 단계 카드·전체 비교 목록(검색)·GenRank 상세 인사이트는 `자세히 보기` 접이식 영역으로 정리했습니다.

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
| 지연(Slow) | `/?state=slow` | 서버 4.5초 지연 응답 → 2초 초과 시 `SlowLoadingBanner` 및 로딩 스켈레톤 표시(8초 초과 시 타임아웃 처리) |
| 빈 결과(Empty) | `/?state=empty` | 빈 카테고리 응답 → `EmptyCategoryState`(원인 안내 + 재시도 + `스냅샷만 보기` 버튼) 표시 |
| 오류(Error) | `/?state=error` (또는 `/?simulate=error`) | 503 오류 응답 → `ApiErrorState`(오류 안내 + 재시도 + `스냅샷만 보기` 버튼) 표시 |

---

## GenRank API v2 연동 경로 및 개별 출처 링크

| 카테고리 | 개별 GenRank.com 페이지 | 앱 서버 경로 | 업스트림 GenRank API v2 호출 | 측정 주 |
| :--- | :--- | :--- | :--- | :--- |
| 유모차·카시트 | https://www.genrank.com/ko-kr/c/products-baby-strollers | `GET /api/snapshot` · `GET /api/rankings` · `GET /api/rank-shift` | `GET /categories/products-baby-strollers/rankings?language=ko&limit=50` | `2026-W52 · 2026-12-20` |
| 유아용품(아기띠) | https://www.genrank.com/ko-kr/c/products-baby | `GET /api/snapshot` · `GET /api/rankings` · `GET /api/rank-shift` | `GET /categories/products-baby/rankings?language=ko&limit=50` | `2026-W52 · 2026-12-20` |
| 유아동 의류 | https://www.genrank.com/ko-kr/c/products-baby-clothing | `GET /api/snapshot` · `GET /api/rankings` · `GET /api/rank-shift` | `GET /categories/products-baby-clothing/rankings?language=ko&limit=50` | `2026-W52 · 2026-12-20` |
| 카테고리 메타 | — | `GET /api/categories` | `GET /categories?language=ko` | — |

- 오류·지연·빈 결과 처리: 8초 타임아웃(`AbortController`), 2초 초과 지연 배너(`SlowLoadingBanner`), 실제/시뮬레이션 오류 시 `ApiErrorState`(스냅샷 표시 안내 + 재시도 + 스냅샷만 보기), 빈 검색/카테고리(`EmptySearchState` · `EmptyCategoryState` + 초기화/다른 카테고리 이동), 폴백 배너를 모두 연결했습니다.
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
