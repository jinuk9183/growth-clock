// 역할: 앱 전체 상태 관리, 첫 화면 간결 레이아웃(①입력 ②졸업 결론 ③카드 생성 ④주간 변동 ⑤상위 3개 미니 리스트), ?state=slow|empty|error 데모 제어
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ArrowUpRight, Bookmark, HelpCircle, RefreshCw, Search, X } from 'lucide-react';
import kdcaFallback from '../data/kdca-growth-2017.json';
import limitsFallback from '../data/product-limits.json';
import snapshotFallback from '../data/genrank-snapshot.json';
import clothingBrandsFallback from '../data/clothing-brands.json';
import { ChildInputBar } from './components/ChildInputBar';
import { ChartsTabCard, type ChartTabId } from './components/ChartsTabCard';
import { ClothingSizeView } from './components/ClothingSizeView';
import { CompareAndLogDrawer } from './components/CompareAndLogDrawer';
import { GenRankInsightsPanel } from './components/GenRankInsightsPanel';
import { GraduationShareCard } from './components/GraduationShareCard';
import { GraduationVerdictBanner } from './components/GraduationVerdictBanner';
import { GrowthLogStrip } from './components/GrowthLogStrip';
import { NextActionCard } from './components/NextActionCard';
import { ProductDetailView } from './components/ProductDetailView';
import { ProductRankList, type SortMode } from './components/ProductRankList';
import { InsightBanner } from './components/InsightBanner';
import { ThreeKeyFactsCard } from './components/ThreeKeyFactsCard';
import { WeeklyRankShiftCard } from './components/WeeklyRankShiftCard';
import {
  ApiErrorState,
  EmptyCategoryState,
  EmptySearchState,
  FallbackSnapshotBanner,
  LoadingSkeleton,
  SlowLoadingBanner,
} from './components/StateViews';
import {
  ageMonthsToBirthDate,
  computeCategoryGapSummary,
  estimatePercentile,
  evaluateProductGraduation,
  formatKrw,
  formatShortDate,
  rankProductsWithReversal,
} from './lib/growth';
import { usePageMeta } from './hooks/usePageMeta';
import {
  USE_MOMENT_COPY,
  formatMeasurementWeekLabel,
  isWeekNewer,
  resolveGenRankUrl,
} from './lib/genrankLinks';
import { downloadGraduationIcs } from './lib/ics';
import { copyTextSafely, parseShareQueryFromWindow } from './lib/shareUrl';
import {
  loadCompareSlugs,
  loadGrowthLogs,
  loadSavedChildProfile,
  saveChildProfile,
  saveCompareSlugs,
  saveGrowthLogs,
} from './lib/storage';
import {
  findClothingBrandMeta,
  liveToClothingGenRankItem,
  matchSpecToLiveRanking,
} from './lib/liveMatch';
import type {
  ChildProfile,
  ClothingBrandsDataset,
  GenRankSnapshot,
  GrowthLogEntry,
  KdcaGrowthDataset,
  ProductGraduationResult,
  ProductLimitsDataset,
  RankShiftCategoryPayload,
  SnapshotMeta,
} from './types';

const CACHED_WEEK_KEY = 'bgc_latest_week_v1';

const DEFAULT_CHILD: ChildProfile = {
  sex: 'male',
  ageMonths: 14,
  birthDate: ageMonthsToBirthDate(14),
  heightCm: 79.5,
  weightKg: 10.6,
};

function extractClothingSizeNum(slug: string): number {
  const m = slug.match(/kids-size-(\d+)/);
  return m ? Number(m[1]) : 999;
}

function parseInitialRoute(): { categorySlug: string; itemSlug: string | null } {
  const pathname = window.location.pathname;
  const catMatch = pathname.match(/^\/c\/([a-z0-9-]+)\/?$/i);
  if (catMatch) return { categorySlug: catMatch[1], itemSlug: null };
  const itemMatch = pathname.match(/^\/item\/([a-z0-9-]+)\/?$/i);
  if (itemMatch) return { categorySlug: 'products-baby-strollers', itemSlug: itemMatch[1] };
  return { categorySlug: 'products-baby-strollers', itemSlug: null };
}

export default function App() {
  const kdca = kdcaFallback as KdcaGrowthDataset;
  const limitsData = limitsFallback as ProductLimitsDataset;
  const clothingBrands = clothingBrandsFallback as ClothingBrandsDataset;

  const shareQuery = useMemo(() => parseShareQueryFromWindow(), []);
  const initialRoute = useMemo(() => parseInitialRoute(), []);

  const [snapshot, setSnapshot] = useState<GenRankSnapshot>(snapshotFallback as GenRankSnapshot);
  const [snapshotMeta, setSnapshotMeta] = useState<SnapshotMeta | null>(null);
  const [dataSourceMode, setDataSourceMode] = useState<'live' | 'snapshot'>('snapshot');
  const [loading, setLoading] = useState<boolean>(false);
  const [slowLoading, setSlowLoading] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [fallbackBannerReason, setFallbackBannerReason] = useState<string | null>(null);

  const [activeCategorySlug, setActiveCategorySlug] = useState<string>(
    shareQuery.categorySlug && !initialRoute.itemSlug
      ? shareQuery.categorySlug
      : initialRoute.categorySlug
  );
  const [detailItemSlug, setDetailItemSlug] = useState<string | null>(initialRoute.itemSlug);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(
    !initialRoute.itemSlug ? shareQuery.itemSlug : null
  );

  const [child, setChild] = useState<ChildProfile>(() => {
    const base = loadSavedChildProfile() ?? DEFAULT_CHILD;
    return shareQuery.child ? { ...base, ...shareQuery.child } : base;
  });
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortMode, setSortMode] = useState<SortMode>('dailyCost');
  const [chartTab, setChartTab] = useState<ChartTabId>('curve');
  const [showAllProducts, setShowAllProducts] = useState<boolean>(false);
  const [isRankListOpen, setIsRankListOpen] = useState<boolean>(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState<boolean>(false);
  const [showShareCard, setShowShareCard] = useState<boolean>(false);
  const [showHelp, setShowHelp] = useState<boolean>(false);
  const [autoWeekUpdated, setAutoWeekUpdated] = useState<boolean>(false);
  const [carrotCopied, setCarrotCopied] = useState<boolean>(false);
  const [forcedEmptyState, setForcedEmptyState] = useState<boolean>(false);
  const [demoNotice, setDemoNotice] = useState<string | null>(null);
  const [rankShiftMap, setRankShiftMap] = useState<Record<string, RankShiftCategoryPayload>>({});

  const [compareSlugs, setCompareSlugs] = useState<string[]>(() => loadCompareSlugs());
  const [growthLogs, setGrowthLogs] = useState<GrowthLogEntry[]>(() => loadGrowthLogs());
  const [drawerTab, setDrawerTab] = useState<'compare' | 'log' | null>(null);
  const [justSavedLog, setJustSavedLog] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const activeFetchRef = useRef<AbortController | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2800);
  };

  // Load latest snapshot via /api/snapshot with 8s AbortController timeout & 2s slow banner
  const fetchSnapshot = async (mode: 'normal' | 'error' | 'slow' | 'empty' = 'normal') => {
    activeFetchRef.current?.abort();
    const controller = new AbortController();
    activeFetchRef.current = controller;

    setLoading(true);
    setSlowLoading(false);
    setApiError(null);
    setForcedEmptyState(false);

    if (mode === 'slow') {
      setDemoNotice('지연 상태 데모(?state=slow): 응답이 2초 이상 걸리면 지연 배너와 스켈레톤이 표시됩니다.');
    } else if (mode === 'empty') {
      setDemoNotice('빈 카테고리 데모(?state=empty): 카테고리 데이터가 비어 있을 때의 안내 화면입니다.');
    } else if (mode === 'error') {
      setDemoNotice('오류 상태 데모(?state=error): API 호출 실패 시 오류 화면과 스냅샷 보기 전환을 확인합니다.');
    } else {
      setDemoNotice(null);
    }

    const slowTimer = window.setTimeout(() => {
      setSlowLoading(true);
    }, 2000);
    const timeoutTimer = window.setTimeout(() => {
      controller.abort();
    }, 8000);

    try {
      if (mode === 'empty') {
        setForcedEmptyState(true);
        setLoading(false);
        return;
      }

      const qs =
        mode === 'error'
          ? '?state=error'
          : mode === 'slow'
            ? '?state=slow'
            : '';

      const res = await fetch(`/api/snapshot${qs}`, {
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `HTTP ${res.status} 응답 오류`);
      }
      const payload = await res.json();
      if (payload?.ok && payload?.data?.categories?.length) {
        const incoming = payload.data as GenRankSnapshot;
        const meta = (payload.meta ?? null) as SnapshotMeta | null;

        // Determine incoming week vs bundled/cached baseline week
        const liveWeeks = Object.values(incoming.liveRankings ?? {})
          .map((cat) => cat.weekStart)
          .filter((w): w is string => Boolean(w));
        const incomingWeek = meta?.weekStart ?? liveWeeks[0] ?? incoming.measurementWeek;

        let cachedWeek = (snapshotFallback as GenRankSnapshot).measurementWeek;
        try {
          const savedWeek = localStorage.getItem(CACHED_WEEK_KEY);
          if (savedWeek && isWeekNewer(savedWeek, cachedWeek)) {
            cachedWeek = savedWeek;
          }
        } catch {
          // ignore storage failures
        }

        const hasLiveRankings =
          meta?.mode === 'live' &&
          (meta?.liveRankingsCount ?? 0) > 0 &&
          Boolean(incoming.liveRankings && Object.keys(incoming.liveRankings).length > 0);

        const newerThanCached = isWeekNewer(incomingWeek, cachedWeek);
        if (newerThanCached || !isWeekNewer(cachedWeek, incomingWeek)) {
          setSnapshot(incoming);
          setSnapshotMeta(meta);
          if (newerThanCached) {
            setAutoWeekUpdated(true);
            try {
              localStorage.setItem(CACHED_WEEK_KEY, incomingWeek);
            } catch {
              // ignore storage failures
            }
          } else if (hasLiveRankings) {
            setAutoWeekUpdated(true);
          }
        }

        setDataSourceMode(hasLiveRankings ? 'live' : 'snapshot');
        setFallbackBannerReason(hasLiveRankings ? null : (meta?.fallbackReason ?? 'snapshot'));
      } else {
        setDataSourceMode('snapshot');
        setFallbackBannerReason('empty_response');
      }
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'AbortError';
      const msg = isTimeout
        ? '응답 시간이 8초를 초과했습니다.'
        : err instanceof Error
          ? err.message
          : '실시간 API 연결에 실패했습니다.';
      setApiError(msg);
      setDataSourceMode('snapshot');
      setFallbackBannerReason(isTimeout ? 'timeout' : 'network_error');
    } finally {
      window.clearTimeout(slowTimer);
      window.clearTimeout(timeoutTimer);
      setSlowLoading(false);
      setLoading(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const stateParam = params.get('state');
    if (params.get('simulate') === 'error' || stateParam === 'error') {
      void fetchSnapshot('error');
    } else if (stateParam === 'slow') {
      void fetchSnapshot('slow');
    } else if (stateParam === 'empty') {
      void fetchSnapshot('empty');
    } else {
      void fetchSnapshot('normal');
    }
    return () => activeFetchRef.current?.abort();
  }, []);

  // Sync browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseInitialRoute();
      if (parsed.itemSlug) {
        setDetailItemSlug(parsed.itemSlug);
        const owner = limitsData.products[parsed.itemSlug]?.categoryKey;
        if (owner) setActiveCategorySlug(owner);
      } else {
        setDetailItemSlug(null);
        setActiveCategorySlug(parsed.categorySlug);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [limitsData.products]);

  // Ensure item detail URL selects its owning category
  useEffect(() => {
    if (detailItemSlug && limitsData.products[detailItemSlug]) {
      setActiveCategorySlug(limitsData.products[detailItemSlug].categoryKey);
    }
  }, [detailItemSlug, limitsData.products]);

  // Save child profile updates to localStorage
  useEffect(() => {
    saveChildProfile(child);
  }, [child]);

  // Auto-open 자세히 보기 & full product list whenever user searches
  useEffect(() => {
    if (searchQuery.trim().length > 0) {
      setIsDetailsOpen(true);
      setIsRankListOpen(true);
    }
  }, [searchQuery]);

  // Fetch cached weekly rank shift diff from /api/rank-shift when active category changes
  useEffect(() => {
    if (!activeCategorySlug || rankShiftMap[activeCategorySlug]) return;
    let cancelled = false;
    fetch(`/api/rank-shift?category=${encodeURIComponent(activeCategorySlug)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (!cancelled && payload?.ok && payload?.data) {
          setRankShiftMap((prev) => ({ ...prev, [activeCategorySlug]: payload.data as RankShiftCategoryPayload }));
        }
      })
      .catch(() => {
        // Offline / static preview falls back cleanly to local snapshot prevRank calculation below
      });
    return () => {
      cancelled = true;
    };
  }, [activeCategorySlug, rankShiftMap]);

  const activeCategory = useMemo(() => {
    return (
      snapshot.categories.find((c) => c.slug === activeCategorySlug) ?? snapshot.categories[0]
    );
  }, [snapshot.categories, activeCategorySlug]);

  const activeCategoryGenrankUrl = useMemo(
    () => resolveGenRankUrl(activeCategory?.slug, activeCategory?.genrankUrl),
    [activeCategory]
  );

  const activeMeasurementWeekLabel = useMemo(() => {
    const liveWeek = activeCategory
      ? snapshot.liveRankings?.[activeCategory.slug]?.weekStart
      : null;
    if (liveWeek) return liveWeek;
    if (snapshotMeta?.weekStart) return snapshotMeta.weekStart;
    return formatMeasurementWeekLabel(snapshot.measurementWeek, snapshot.measuredAt);
  }, [activeCategory, snapshot.liveRankings, snapshot.measurementWeek, snapshot.measuredAt, snapshotMeta]);

  const otherCategories = useMemo(
    () =>
      snapshot.categories
        .filter((c) => c.slug !== activeCategory?.slug)
        .map((c) => ({ slug: c.slug, label: c.label })),
    [snapshot.categories, activeCategory]
  );

  // Evaluate all products across all categories
  // When live rankings exist for a category, use ONLY live GenRank v2 ranks/scores (never mix stale seed ranks).
  const allEvaluatedMap = useMemo(() => {
    const map = new Map<string, ProductGraduationResult>();
    const allSpecs = Object.values(limitsData.products);
    for (const cat of snapshot.categories) {
      const liveCat = snapshot.liveRankings?.[cat.slug];
      const hasLive = Boolean(liveCat && liveCat.rankings.length > 0);

      let mergedItems: ProductGraduationResult[] = [];

      if (hasLive && liveCat && cat.slug !== 'products-baby-clothing') {
        mergedItems = allSpecs
          .filter((spec) => spec.categoryKey === cat.slug)
          .map((spec) => {
            const matchedLive = matchSpecToLiveRanking(spec, liveCat.rankings);
            return evaluateProductGraduation(
              {
                rank: matchedLive ? matchedLive.rank : null,
                slug: spec.slug,
                name: spec.name,
                brand: spec.brand,
                aiScore: matchedLive ? matchedLive.score : 0,
                mentionShare: 0,
                prevRank: matchedLive ? matchedLive.previous_rank : null,
                genrankUrl: cat.genrankUrl,
                isLiveMatched: Boolean(matchedLive),
              },
              spec,
              child,
              kdca
            );
          });
      } else {
        const rankingBySlug = new Map(cat.rankings.map((item) => [item.slug, item]));
        mergedItems = cat.rankings
          .map((item) => {
            const spec = limitsData.products[item.slug];
            if (!spec) return null;
            return evaluateProductGraduation(item, spec, child, kdca);
          })
          .filter((r): r is ProductGraduationResult => r !== null);

        // Include catalog models in this category not present in snapshot rankings
        for (const spec of allSpecs) {
          if (spec.categoryKey !== cat.slug || rankingBySlug.has(spec.slug)) continue;
          mergedItems.push(
            evaluateProductGraduation(
              {
                rank: null,
                slug: spec.slug,
                name: spec.name,
                brand: spec.brand,
                aiScore: 0,
                mentionShare: 0,
                prevRank: null,
                genrankUrl: cat.genrankUrl,
              },
              spec,
              child,
              kdca
            )
          );
        }
      }

      const ranked = rankProductsWithReversal(mergedItems);
      for (const r of ranked) map.set(r.item.slug, r);
    }
    return map;
  }, [snapshot.categories, snapshot.liveRankings, limitsData.products, child, kdca]);

  // Clothing brand candidates: use real live rankings when available
  const liveClothingBrands = useMemo(() => {
    const liveCat = snapshot.liveRankings?.['products-baby-clothing'];
    if (!liveCat || liveCat.rankings.length === 0) return null;
    const clothingCat = snapshot.categories.find((c) => c.slug === 'products-baby-clothing');
    const baseUrl = clothingCat?.genrankUrl ?? 'https://www.genrank.com/ko-kr/c/products-baby-clothing';
    return liveCat.rankings.slice(0, 12).map((live) => ({
      item: liveToClothingGenRankItem(live, baseUrl),
      meta: findClothingBrandMeta(live, clothingBrands),
      live,
    }));
  }, [snapshot.liveRankings, snapshot.categories, clothingBrands]);

  const allCategoryProducts = useMemo(() => {
    if (!activeCategory) return [];
    const list: ProductGraduationResult[] = [];
    for (const r of allEvaluatedMap.values()) {
      if (r.spec.categoryKey === activeCategory.slug) {
        list.push(r);
      }
    }
    if (activeCategory.slug === 'products-baby-clothing') {
      return list.sort((a, b) => extractClothingSizeNum(a.item.slug) - extractClothingSizeNum(b.item.slug));
    }
    return list.sort((a, b) => {
      const ar = a.item.rank ?? 9999;
      const br = b.item.rank ?? 9999;
      if (ar !== br) return ar - br;
      return a.spec.name.localeCompare(b.spec.name, 'ko');
    });
  }, [activeCategory, allEvaluatedMap]);

  const recommendedClothingSlug = useMemo(() => {
    if (activeCategory?.slug !== 'products-baby-clothing' || allCategoryProducts.length === 0) {
      return null;
    }
    const comfy = allCategoryProducts.find(
      (r) => r.remainingMonths !== null && r.remainingMonths >= 6
    );
    if (comfy) return comfy.item.slug;
    const active = allCategoryProducts.find(
      (r) => r.remainingMonths !== null && r.remainingMonths > 0
    );
    return active?.item.slug ?? allCategoryProducts[allCategoryProducts.length - 1].item.slug;
  }, [activeCategory, allCategoryProducts]);

  const categoryResults = useMemo(() => {
    if (!activeCategory) return [];
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? allCategoryProducts.filter(
          (r) =>
            r.spec.name.toLowerCase().includes(q) ||
            r.spec.brand.toLowerCase().includes(q) ||
            r.spec.subType.toLowerCase().includes(q)
        )
      : allCategoryProducts;

    return [...filtered].sort((a, b) => {
      if (sortMode === 'aiRank') {
        const ar = a.item.rank ?? 9999;
        const br = b.item.rank ?? 9999;
        if (ar !== br) return ar - br;
        return (a.dailyCostKrw ?? 19999999) - (b.dailyCostKrw ?? 19999999);
      }
      if (sortMode === 'remainingMonths') {
        const av = a.remainingMonths ?? -999;
        const bv = b.remainingMonths ?? -999;
        return bv - av;
      }
      // dailyCost: active lowest cost first, expired after, unregistered last
      const aScore = a.dailyCostKrw !== null ? a.dailyCostKrw : a.status === 'expired' ? 9999999 : 19999999;
      const bScore = b.dailyCostKrw !== null ? b.dailyCostKrw : b.status === 'expired' ? 9999999 : 19999999;
      return aScore - bScore;
    });
  }, [activeCategory, allCategoryProducts, searchQuery, sortMode]);

  const selectedResult = useMemo(() => {
    if (selectedSlug) {
      const hit = categoryResults.find((r) => r.item.slug === selectedSlug)
        ?? allCategoryProducts.find((r) => r.item.slug === selectedSlug);
      if (hit) return hit;
    }
    if (activeCategory?.slug === 'products-baby-clothing' && recommendedClothingSlug) {
      const rec = allCategoryProducts.find((r) => r.item.slug === recommendedClothingSlug);
      if (rec) return rec;
    }
    return (
      allCategoryProducts.find((r) => r.spec.specStatus === 'registered') ??
      allCategoryProducts[0] ??
      null
    );
  }, [activeCategory, categoryResults, allCategoryProducts, selectedSlug, recommendedClothingSlug]);

  const detailResult = detailItemSlug ? (allEvaluatedMap.get(detailItemSlug) ?? null) : null;

  const compareResults = useMemo(() => {
    return compareSlugs
      .map((slug) => allEvaluatedMap.get(slug))
      .filter((r): r is ProductGraduationResult => r !== undefined);
  }, [compareSlugs, allEvaluatedMap]);

  const gapSummary = useMemo(() => {
    if (!activeCategory) return null;
    return computeCategoryGapSummary(activeCategory.slug, activeCategory.label, allCategoryProducts);
  }, [activeCategory, allCategoryProducts]);

  // Dynamic per-page SEO metadata (title, description, og:*, twitter:*, canonical)
  usePageMeta({
    activeCategory,
    detailResult,
    selectedResult,
    allCategoryCount: allCategoryProducts.length,
    measurementWeekLabel: activeMeasurementWeekLabel,
  });

  const navigateToCategory = (slug: string) => {
    setDetailItemSlug(null);
    setActiveCategorySlug(slug);
    setSelectedSlug(null);
    setShowAllProducts(false);
    if (slug === 'products-baby-clothing') {
      setChartTab((prev) => (prev === 'scatter' ? 'curve' : prev));
    }
    setApiError(null);
    if (window.location.pathname !== `/c/${slug}`) {
      window.history.pushState({}, '', `/c/${slug}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToDetail = (slug: string) => {
    setDetailItemSlug(slug);
    if (window.location.pathname !== `/item/${slug}`) {
      window.history.pushState({}, '', `/item/${slug}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateHome = () => {
    setDetailItemSlug(null);
    if (window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleCompare = (slug: string) => {
    setCompareSlugs((prev) => {
      const exists = prev.includes(slug);
      const next = exists ? prev.filter((s) => s !== slug) : [...prev, slug].slice(0, 6);
      saveCompareSlugs(next);
      showToast(exists ? '비교함에서 제외했습니다.' : '후보 비교함에 담았습니다.');
      return next;
    });
  };

  const handleDownloadIcs = (result: ProductGraduationResult) => {
    const ok = downloadGraduationIcs(result);
    showToast(
      ok
        ? '졸업일 + D-90 판매 타이밍 알림 2건이 담긴 일정(.ics)을 내려받았습니다.'
        : '한도 정보가 없어 일정을 만들 수 없습니다.'
    );
  };

  const handleSaveGrowthLog = () => {
    const heightPct = estimatePercentile(kdca.heightCm[child.sex], child.ageMonths, child.heightCm);
    const weightPct = estimatePercentile(kdca.weightKg[child.sex], child.ageMonths, child.weightKg);
    const prev = growthLogs[0] ?? null;
    const heightDiffCm = prev ? Math.round((child.heightCm - prev.heightCm) * 10) / 10 : undefined;
    const weightDiffKg = prev ? Math.round((child.weightKg - prev.weightKg) * 10) / 10 : undefined;

    let graduationShiftMonths: number | undefined;
    let trackedProductName: string | undefined;
    if (prev && selectedResult && selectedResult.spec.specStatus === 'registered') {
      const oldEval = evaluateProductGraduation(
        selectedResult.item,
        selectedResult.spec,
        {
          sex: prev.sex,
          ageMonths: prev.ageMonths,
          birthDate: ageMonthsToBirthDate(prev.ageMonths),
          heightCm: prev.heightCm,
          weightKg: prev.weightKg,
        },
        kdca
      );
      if (oldEval.remainingMonths !== null && selectedResult.remainingMonths !== null) {
        graduationShiftMonths =
          Math.round((selectedResult.remainingMonths - oldEval.remainingMonths) * 10) / 10;
        trackedProductName = selectedResult.spec.name.split(' (')[0];
      }
    }

    const entry: GrowthLogEntry = {
      id: `${Date.now()}`,
      recordedAt: new Date().toISOString(),
      sex: child.sex,
      ageMonths: child.ageMonths,
      heightCm: child.heightCm,
      weightKg: child.weightKg,
      heightPercentile: heightPct,
      weightPercentile: weightPct,
      memo: '',
      heightDiffCm,
      weightDiffKg,
      graduationShiftMonths,
      trackedProductName,
    };
    const next = [entry, ...growthLogs].slice(0, 30);
    setGrowthLogs(next);
    saveGrowthLogs(next);
    setJustSavedLog(true);

    if (prev) {
      const parts = ['성장 기록 저장'];
      if (heightDiffCm !== undefined && heightDiffCm !== 0) {
        parts.push(`키 ${heightDiffCm > 0 ? `+${heightDiffCm}` : heightDiffCm}cm`);
      }
      if (weightDiffKg !== undefined && weightDiffKg !== 0) {
        parts.push(`몸무게 ${weightDiffKg > 0 ? `+${weightDiffKg}` : weightDiffKg}kg`);
      }
      if (graduationShiftMonths !== undefined && graduationShiftMonths !== 0) {
        parts.push(
          `예상 졸업일 ${graduationShiftMonths > 0 ? `+${graduationShiftMonths}` : graduationShiftMonths}개월 바뀌었어요`
        );
      }
      showToast(parts.join(' · '));
    } else {
      showToast('첫 성장 기록을 저장했습니다. 다음 기록부터 졸업일 변화를 비교합니다.');
    }
    window.setTimeout(() => setJustSavedLog(false), 2000);
  };

  const handleJumpToBetterValue = (slug: string) => {
    setSelectedSlug(slug);
    setIsDetailsOpen(true);
    setIsRankListOpen(true);
    const targetIdx = categoryResults.findIndex((r) => r.item.slug === slug);
    if (targetIdx >= 3) {
      setShowAllProducts(true);
    }
    window.setTimeout(() => {
      const el = document.getElementById(`product-row-${slug}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
  };

  const handleSelectProductAndScroll = (slug: string) => {
    setSelectedSlug(slug);
    const anchor = document.getElementById('graduation-verdict-anchor');
    if (anchor) {
      anchor.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleCopyCarrotDraft = async (result: ProductGraduationResult) => {
    const sellDate =
      result.graduationDate && result.remainingMonths !== null && result.remainingMonths > 0
        ? new Date(Math.max(Date.now(), result.graduationDate.getTime() - 90 * 24 * 60 * 60 * 1000))
        : null;
    const draft = [
      `[판매] ${result.spec.name}`,
      '',
      `• 브랜드/구분: ${result.spec.brand} · ${result.spec.subType}`,
      `• 참고 정가: ${result.spec.priceKrw > 0 ? formatKrw(result.spec.priceKrw) : '품목별 상이'} (판매가는 상태 확인 후 직접 기재)`,
      `• 예상 사용 기간: ${result.remainingMonths !== null && result.remainingMonths > 0 ? `우리 아이 기준 약 ${result.remainingMonths.toFixed(1)}개월 더 사용 가능` : '현재 한도 도달 기준'}`,
      `• 권장 정리 시점: ${sellDate ? `${formatShortDate(sellDate)} 전후 (졸업 약 90일 전)` : '확인 필요'}`,
      `• 공식 사용 한도: ${result.limitingDetail}`,
      '• 상태/구성품: (실제 사용 기간·세탁 여부·직거래 지역을 적어 주세요)',
    ].join('\n');

    const ok = await copyTextSafely(draft);
    if (ok) {
      setCarrotCopied(true);
      showToast('당근 판매 글 초안을 복사했습니다.');
      window.setTimeout(() => setCarrotCopied(false), 2000);
    } else {
      showToast('복사에 실패했습니다. 브라우저 권한을 확인해 주세요.');
    }
  };

  const handleShowAlternatives = (current: ProductGraduationResult) => {
    const better = categoryResults
      .filter(
        (r) =>
          r.item.slug !== current.item.slug &&
          r.remainingMonths !== null &&
          (current.remainingMonths === null || r.remainingMonths > current.remainingMonths)
      )
      .sort((a, b) => (b.remainingMonths ?? 0) - (a.remainingMonths ?? 0))[0];

    if (better) {
      setSortMode('remainingMonths');
      handleJumpToBetterValue(better.item.slug);
      showToast(`더 오래 쓰는 대안: ${better.spec.name}`);
    } else {
      showToast('현재 카테고리에서 더 긴 사용 기간의 등록 모델이 없습니다.');
    }
  };

  const detailAlternatives = useMemo(() => {
    if (!detailResult) return [];
    const list: ProductGraduationResult[] = [];
    for (const r of allEvaluatedMap.values()) {
      if (
        r.spec.categoryKey === detailResult.spec.categoryKey &&
        r.item.slug !== detailResult.item.slug &&
        r.remainingMonths !== null &&
        r.remainingMonths > (detailResult.remainingMonths ?? 0)
      ) {
        list.push(r);
      }
    }
    return list
      .sort((a, b) => (b.remainingMonths ?? 0) - (a.remainingMonths ?? 0))
      .slice(0, 3);
  }, [detailResult, allEvaluatedMap]);

  return (
    <div className="min-h-screen bg-[#FBF8F3] text-[#1F2421] flex flex-col">
      {/* Compact 3-zone top navigation bar (keeps mobile sticky height <= 10%) */}
      <header className="sticky top-0 z-30 bg-[#FBF8F3]/95 border-b border-[#E5DFD3] ruler-edge-bottom">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateHome();
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-[#1B4332] whitespace-nowrap shrink-0"
          >
            몇 달 더 쓰나요?
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm text-[#545B56]" aria-label="주요 메뉴">
            {snapshot.categories.map((cat) => (
              <a
                key={cat.slug}
                href={`/c/${cat.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigateToCategory(cat.slug);
                }}
                className={`hover:text-[#1F2421] transition-colors whitespace-nowrap shrink-0 ${
                  activeCategory?.slug === cat.slug && !detailResult
                    ? 'text-[#1B4332] font-semibold underline underline-offset-4'
                    : ''
                }`}
              >
                {cat.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => setDrawerTab('log')}
              className="hover:text-[#1F2421] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              성장 기록
            </button>
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              aria-expanded={showHelp}
              onClick={() => setShowHelp((prev) => !prev)}
              className="inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-2.5 text-xs font-medium text-[#545B56] hover:text-[#1B4332] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 shrink-0" strokeWidth={1.6} />
              <span className="hidden sm:inline">도움말</span>
            </button>
            <button
              type="button"
              onClick={() => setDrawerTab('compare')}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 text-xs font-medium bg-[#1B4332] hover:bg-[#143326] text-[#FFFFFF] rounded-lg whitespace-nowrap shrink-0 tabular-nums cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>비교함 ({compareSlugs.length})</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-5 space-y-3 sm:space-y-4">
        {detailResult ? (
          <ProductDetailView
            result={detailResult}
            alternatives={detailAlternatives}
            child={child}
            kdca={kdca}
            isCompared={compareSlugs.includes(detailResult.item.slug)}
            measurementWeekLabel={activeMeasurementWeekLabel}
            categoryGenrankUrl={resolveGenRankUrl(
              detailResult.spec.categoryKey,
              snapshot.categories.find((c) => c.slug === detailResult.spec.categoryKey)?.genrankUrl
            )}
            onBack={() => navigateToCategory(detailResult.spec.categoryKey)}
            onToggleCompare={toggleCompare}
            onDownloadIcs={handleDownloadIcs}
            onOpenAlternative={navigateToDetail}
          />
        ) : (
          <>
            {/* Collapsible help panel (houses USE_MOMENT_COPY & 3 state demo URLs — never in footer) */}
            {showHelp && (
              <section
                aria-label="서비스 안내 및 도움말"
                className="paper-card p-4 text-xs text-[#545B56] leading-relaxed space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[#1F2421] font-semibold break-keep">{USE_MOMENT_COPY}</p>
                  <button
                    type="button"
                    aria-label="도움말 닫기"
                    onClick={() => setShowHelp(false)}
                    className="min-w-[44px] min-h-[44px] -mt-2 -mr-2 flex items-center justify-center text-[#545B56] hover:text-[#1F2421] cursor-pointer"
                  >
                    <X className="w-4 h-4" strokeWidth={1.7} />
                  </button>
                </div>
                <p className="break-keep">
                  질병관리청 2017 소아청소년 성장도표와 GenRank.com AI 추천 순위를 결합해 남은 사용 개월·하루당 실제 비용·신품 vs 중고 손익분기를 계산합니다.
                  제조사 공식 신장·체중 상한이 확인되지 않은 모델은 추정하지 않고 “한도 미등록”으로 표시합니다.
                </p>
                <div className="pt-2 border-t border-[#EFEAE0] space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#1F2421]">상태 데모 URL 3종 확인</p>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href="/?state=slow"
                      onClick={(e) => {
                        e.preventDefault();
                        window.history.pushState({}, '', '/?state=slow');
                        setShowHelp(false);
                        void fetchSnapshot('slow');
                      }}
                      className="inline-flex items-center min-h-[44px] sm:min-h-[34px] px-3 rounded-lg border border-[#D2C9B8] bg-[#FBF8F3] text-[#1B4332] text-xs font-medium hover:bg-[#F4EFE6]"
                    >
                      ?state=slow (지연)
                    </a>
                    <a
                      href="/?state=empty"
                      onClick={(e) => {
                        e.preventDefault();
                        window.history.pushState({}, '', '/?state=empty');
                        setShowHelp(false);
                        void fetchSnapshot('empty');
                      }}
                      className="inline-flex items-center min-h-[44px] sm:min-h-[34px] px-3 rounded-lg border border-[#D2C9B8] bg-[#FBF8F3] text-[#1B4332] text-xs font-medium hover:bg-[#F4EFE6]"
                    >
                      ?state=empty (빈 결과)
                    </a>
                    <a
                      href="/?state=error"
                      onClick={(e) => {
                        e.preventDefault();
                        window.history.pushState({}, '', '/?state=error');
                        setShowHelp(false);
                        void fetchSnapshot('error');
                      }}
                      className="inline-flex items-center min-h-[44px] sm:min-h-[34px] px-3 rounded-lg border border-[#D2C9B8] bg-[#FBF8F3] text-[#9B2C2C] text-xs font-medium hover:bg-[#F8ECEC]"
                    >
                      ?state=error (오류)
                    </a>
                  </div>
                </div>
              </section>
            )}

            {/* Quiet 1-line attribution & live/auto-updated week indicator */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-[#545B56] tabular-nums">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                <span className={dataSourceMode === 'live' ? 'font-semibold text-[#1B4332]' : 'font-semibold text-[#545B56]'}>
                  {dataSourceMode === 'live'
                    ? autoWeekUpdated
                      ? `GenRank 라이브 · 최신 주 자동 반영 (${activeMeasurementWeekLabel})`
                      : `GenRank v2 라이브 (${activeMeasurementWeekLabel})`
                    : `주간 스냅샷 표시 중 (${activeMeasurementWeekLabel})`}
                </span>
                <span aria-hidden="true" className="text-[#C9BFA9]">·</span>
                <a
                  href={activeCategoryGenrankUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-[28px] text-[#1B4332] hover:underline whitespace-nowrap"
                >
                  <span>GenRank {activeCategory?.label ?? '유모차'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
                </a>
              </div>

              <button
                type="button"
                onClick={() => void fetchSnapshot('normal')}
                className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[30px] px-2 text-[11px] sm:text-xs font-medium text-[#545B56] hover:text-[#1B4332] whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.6} />
                <span>{dataSourceMode === 'snapshot' ? '실시간 재시도' : '새로고침'}</span>
              </button>
            </div>

            {demoNotice && (
              <div
                role="status"
                className="rounded-lg border border-[#D2C9B8] bg-[#F4EFE6] px-3.5 py-2 text-xs text-[#1F2421] flex flex-wrap items-center justify-between gap-2"
              >
                <span className="break-keep">{demoNotice}</span>
                <button
                  type="button"
                  onClick={() => {
                    window.history.pushState({}, '', '/');
                    void fetchSnapshot('normal');
                  }}
                  className="min-h-[36px] px-2.5 rounded border border-[#D2C9B8] bg-[#FFFFFF] text-[11px] font-semibold text-[#1B4332] whitespace-nowrap cursor-pointer"
                >
                  정상 화면 복귀
                </button>
              </div>
            )}

            {/* ① First-screen element 1: Child input bar */}
            <ChildInputBar
              child={child}
              onChangeChild={setChild}
              categories={snapshot.categories}
              activeCategorySlug={activeCategory?.slug ?? 'products-baby-strollers'}
              onSelectCategory={navigateToCategory}
              onSaveGrowthLog={handleSaveGrowthLog}
              justSavedLog={justSavedLog}
            />

            {/* Main content states: Error / Loading / Empty / Data */}
            {apiError && (
              <ApiErrorState
                message={apiError}
                onRetry={() => void fetchSnapshot('normal')}
                onUseSnapshot={() => {
                  setApiError(null);
                  setDemoNotice(null);
                  setDataSourceMode('snapshot');
                  setFallbackBannerReason('manual_snapshot');
                }}
                onUseDefault={() => {
                  setSearchQuery('');
                  setSelectedSlug(null);
                  setChild(DEFAULT_CHILD);
                  setActiveCategorySlug('products-baby-strollers');
                  window.history.pushState({}, '', '/');
                  void fetchSnapshot('normal');
                }}
              />
            )}

            {loading ? (
              <div className="space-y-3">
                {slowLoading && (
                  <SlowLoadingBanner
                    onUseDefault={() => {
                      activeFetchRef.current?.abort();
                      setLoading(false);
                      setSlowLoading(false);
                      setApiError(null);
                      setDemoNotice(null);
                      setForcedEmptyState(false);
                      setDataSourceMode('snapshot');
                      setFallbackBannerReason('manual_snapshot');
                      window.history.pushState({}, '', '/');
                    }}
                  />
                )}
                <LoadingSkeleton />
              </div>
            ) : activeCategory ? (
              <div className="space-y-3 sm:space-y-4">
                {!apiError && !forcedEmptyState && fallbackBannerReason && (
                  <FallbackSnapshotBanner
                    measurementWeek={activeMeasurementWeekLabel}
                    reason={fallbackBannerReason}
                    onRetry={() => void fetchSnapshot('normal')}
                  />
                )}

                {forcedEmptyState || allCategoryProducts.length === 0 ? (
                  <EmptyCategoryState
                    onRetry={() => {
                      window.history.pushState({}, '', '/');
                      void fetchSnapshot('normal');
                    }}
                    onUseDefault={() => {
                      setSearchQuery('');
                      setSelectedSlug(null);
                      setChild(DEFAULT_CHILD);
                      setForcedEmptyState(false);
                      setDemoNotice(null);
                      setActiveCategorySlug('products-baby-strollers');
                      window.history.pushState({}, '', '/');
                      void fetchSnapshot('normal');
                    }}
                    otherCategories={otherCategories}
                    onSelectCategory={(slug) => {
                      setForcedEmptyState(false);
                      setDemoNotice(null);
                      navigateToCategory(slug);
                    }}
                  />
                ) : (
                  <>
                    {/* ② First-screen element 2: Hero graduation card + P15/P50/P85 + 3 instant horizontal buttons */}
                    <GraduationVerdictBanner
                      result={selectedResult}
                      productOptions={allCategoryProducts}
                      child={child}
                      kdca={kdca}
                      onSelectProduct={setSelectedSlug}
                      measurementWeekLabel={activeMeasurementWeekLabel}
                      categoryGenrankUrl={activeCategoryGenrankUrl}
                      onCopyCarrotDraft={(res) => void handleCopyCarrotDraft(res)}
                      onDownloadIcs={handleDownloadIcs}
                      onOpenShareCard={() => setShowShareCard(true)}
                      carrotCopied={carrotCopied}
                    />

                    {/* ③ First-screen element 3: Compact 1-line revisit growth log strip (with D-XX badge) */}
                    <GrowthLogStrip
                      logs={growthLogs}
                      onSaveLog={handleSaveGrowthLog}
                      onOpenHistory={() => setDrawerTab('log')}
                      justSavedLog={justSavedLog}
                      selectedResult={selectedResult}
                      onDownloadIcs={handleDownloadIcs}
                    />

                    {/* ④ First-screen element 4: Weekly rank shift card */}
                    <WeeklyRankShiftCard
                      shift={
                        rankShiftMap[activeCategory.slug] ?? {
                          categorySlug: activeCategory.slug,
                          categoryLabel: activeCategory.label,
                          genrankUrl: activeCategoryGenrankUrl,
                          weekKey: activeMeasurementWeekLabel,
                          measuredAt: snapshot.measuredAt?.slice(0, 10) ?? '2026-12-20',
                          previousWeekKey: null,
                          sourceMode: dataSourceMode,
                          hasPreviousData: activeCategory.rankings.some((r) => r.prevRank !== null),
                          topRisers: activeCategory.rankings
                            .filter((r) => r.rank !== null && r.prevRank !== null && r.prevRank > r.rank)
                            .map((r) => ({
                              slug: r.slug,
                              name: r.name,
                              rank: r.rank!,
                              prevRank: r.prevRank,
                              delta: r.prevRank! - r.rank!,
                              aiScore: r.aiScore,
                            }))
                            .sort((a, b) => (b.delta ?? 0) - (a.delta ?? 0))
                            .slice(0, 3),
                          topFallers: activeCategory.rankings
                            .filter((r) => r.rank !== null && r.prevRank !== null && r.prevRank < r.rank)
                            .map((r) => ({
                              slug: r.slug,
                              name: r.name,
                              rank: r.rank!,
                              prevRank: r.prevRank,
                              delta: r.prevRank! - r.rank!,
                              aiScore: r.aiScore,
                            }))
                            .sort((a, b) => (a.delta ?? 0) - (b.delta ?? 0))
                            .slice(0, 3),
                          prevTopSlug:
                            [...activeCategory.rankings]
                              .filter((r) => r.prevRank !== null)
                              .sort((a, b) => (a.prevRank ?? 999) - (b.prevRank ?? 999))[0]?.slug ?? null,
                          currentTopSlug:
                            [...activeCategory.rankings]
                              .filter((r) => r.rank !== null)
                              .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999))[0]?.slug ?? null,
                          prevTopName: null,
                          currentTopName: null,
                        }
                      }
                      categoryLabel={activeCategory.label}
                      categorySlug={activeCategory.slug}
                      categoryGenrankUrl={activeCategoryGenrankUrl}
                      measurementWeekLabel={activeMeasurementWeekLabel}
                      allCategoryProducts={allCategoryProducts}
                      onSelectProduct={(slug) => setSelectedSlug(slug)}
                    />

                    {/* ⑤ First-screen element 5: Top-3 mini list + dynamic newsworthy numeric headline */}
                    <section aria-label="상위 3개 제품 미리보기" className="paper-card divide-y divide-[#EFEAE0] overflow-hidden">
                      <div className="px-4 py-2.5 space-y-0.5 bg-[#FBF8F3]/70">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#545B56]">
                          <span className="font-semibold text-[#1F2421]">
                            {activeCategory.slug === 'products-baby-clothing' ? '추천 표준 호수 TOP 3' : 'AI 상위 3개 제품'}
                          </span>
                          <span className="text-[11px] tabular-nums whitespace-nowrap">탭하면 위 카드 변경</span>
                        </div>
                        {gapSummary && (
                          <p className="text-xs text-[#1B4332] font-medium leading-[1.45] break-keep tabular-nums">
                            {gapSummary.headline}
                          </p>
                        )}
                      </div>
                      {allCategoryProducts.slice(0, 3).map((item) => {
                        const isSelected = selectedResult?.item.slug === item.item.slug;
                        const gradLabel =
                          item.spec.specStatus !== 'registered'
                            ? '미등록'
                            : item.status === 'expired'
                              ? '한도 도달'
                              : item.graduationDate
                                ? formatShortDate(item.graduationDate)
                                : '확인 중';
                        const costLabel =
                          item.spec.categoryKey === 'products-baby-clothing'
                            ? item.spec.subType.split('·')[0].trim()
                            : item.dailyCostKrw !== null
                              ? `하루 ${formatKrw(item.dailyCostKrw)}`
                              : '미등록';

                        return (
                          <button
                            key={item.item.slug}
                            type="button"
                            onClick={() => setSelectedSlug(item.item.slug)}
                            className={`w-full px-4 py-3 min-h-[52px] flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                              isSelected ? 'bg-[#EBF3EE]/70' : 'hover:bg-[#FBF8F3]'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-semibold text-[#1F2421] truncate">
                                {item.item.rank !== null ? `#${item.item.rank} ` : ''}
                                {item.spec.name}
                              </p>
                            </div>
                            <div className="shrink-0 text-right tabular-nums text-[11px] sm:text-xs whitespace-nowrap">
                              <span className="font-bold text-[#1B4332]">{gradLabel}</span>
                              <span className="mx-1.5 text-[#C9BFA9]">·</span>
                              <span className="text-[#545B56]">{costLabel}</span>
                            </div>
                          </button>
                        );
                      })}
                    </section>

                    {/* Collapsible deep-dive section ("자세히 보기") keeping mobile first screen <= 2.5 screens */}
                    <details
                      open={isDetailsOpen}
                      onToggle={(e) => setIsDetailsOpen(e.currentTarget.open)}
                      className="group space-y-3"
                    >
                      <summary className="list-none paper-card px-4 py-3.5 min-h-[48px] flex items-center justify-between gap-3 cursor-pointer hover:bg-[#FBF8F3] transition-colors">
                        <div className="min-w-0">
                          <span className="text-sm font-bold text-[#1B4332]">자세히 보기</span>
                          <span className="ml-2 text-xs text-[#545B56]">
                            성장곡선 · 수명 · 가성비 · 반전 발견 · 전체 {allCategoryProducts.length}개 목록
                          </span>
                        </div>
                        <ChevronDown
                          className="w-4 h-4 text-[#1B4332] shrink-0 transition-transform group-open:rotate-180"
                          strokeWidth={2}
                        />
                      </summary>

                      <div className="space-y-4 pt-1">
                        {/* Simplified 2-3 char tabbed visualizations (곡선 / 수명 / 가성비) */}
                        <ChartsTabCard
                          activeTab={chartTab}
                          onChangeTab={setChartTab}
                          isClothing={activeCategory.slug === 'products-baby-clothing'}
                          kdca={kdca}
                          child={child}
                          selectedResult={selectedResult}
                          allResults={allCategoryProducts}
                          recommendedClothingSlug={recommendedClothingSlug}
                          onSelectProduct={setSelectedSlug}
                          categoryLabel={activeCategory.label}
                          categoryGenrankUrl={activeCategoryGenrankUrl}
                          measurementWeekLabel={activeMeasurementWeekLabel}
                        />

                        {/* 2 shareable reversal data discovery cards */}
                        <InsightBanner
                          category={activeCategory}
                          results={allCategoryProducts}
                          selectedResult={selectedResult}
                          child={child}
                          kdca={kdca}
                          measurementWeek={activeMeasurementWeekLabel}
                          isLive={Boolean(snapshot.liveRankings?.[activeCategory.slug])}
                          onJumpToBetterValue={handleJumpToBetterValue}
                          onNotify={showToast}
                        />

                        {/* 3 key calculated facts */}
                        <ThreeKeyFactsCard
                          category={activeCategory}
                          results={allCategoryProducts}
                          child={child}
                          kdca={kdca}
                          measurementWeek={activeMeasurementWeekLabel}
                          isLive={Boolean(snapshot.liveRankings?.[activeCategory.slug])}
                          onSelectProduct={handleSelectProductAndScroll}
                        />

                        <NextActionCard
                          result={selectedResult}
                          allCategoryProducts={allCategoryProducts}
                          child={child}
                          categorySlug={activeCategory.slug}
                          onSelectProduct={handleSelectProductAndScroll}
                          onDownloadIcs={handleDownloadIcs}
                          onNotify={showToast}
                        />

                        {activeCategory.slug === 'products-baby-clothing' ? (
                          <ClothingSizeView
                            category={activeCategory}
                            sizeResults={allCategoryProducts}
                            recommendedSlug={recommendedClothingSlug}
                            selectedSlug={selectedResult?.item.slug ?? null}
                            onSelectSize={handleSelectProductAndScroll}
                            onDownloadIcs={handleDownloadIcs}
                            child={child}
                            clothingBrands={clothingBrands}
                            liveBrands={liveClothingBrands}
                            liveWeekStart={
                              snapshot.liveRankings?.['products-baby-clothing']?.weekStart ??
                              snapshotMeta?.weekStart ??
                              null
                            }
                            measurementWeek={snapshot.measurementWeek}
                            measurementWeekLabel={activeMeasurementWeekLabel}
                            engines={snapshot.engines}
                          />
                        ) : (
                          <details
                            open={isRankListOpen}
                            onToggle={(e) => setIsRankListOpen(e.currentTarget.open)}
                            className="group paper-card overflow-hidden"
                          >
                            <summary className="list-none flex items-center justify-between gap-3 px-4 py-3.5 min-h-[48px] cursor-pointer hover:bg-[#FBF8F3] transition-colors">
                              <div className="min-w-0">
                                <span className="text-sm font-bold text-[#1F2421]">
                                  전체 제품 비교 · 원본 AI 순위 목록 ({allCategoryProducts.length}개)
                                </span>
                                <span className="block sm:inline sm:ml-2 text-[11px] text-[#545B56]">
                                  검색 · 정렬 · 비교함 담기
                                </span>
                              </div>
                              <ChevronDown
                                className="w-4 h-4 text-[#545B56] shrink-0 transition-transform group-open:rotate-180"
                                strokeWidth={1.8}
                              />
                            </summary>

                            <div className="border-t border-[#E5DFD3] p-3 sm:p-4 space-y-3 bg-[#FBF8F3]/40">
                              <div className="relative">
                                <Search
                                  className="w-4 h-4 text-[#6E746F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                                  strokeWidth={1.6}
                                />
                                <input
                                  id="product-search-input"
                                  type="search"
                                  value={searchQuery}
                                  onChange={(e) => setSearchQuery(e.target.value)}
                                  placeholder="모델·브랜드 검색 (예: 요요, 클라우드, 브라이택스)"
                                  aria-label="모델 또는 브랜드 검색"
                                  className="w-full min-h-[44px] pl-9 pr-10 bg-[#FFFFFF] border border-[#D2C9B8] rounded-lg text-sm text-[#1F2421] placeholder:text-[#868C87]"
                                />
                                {searchQuery && (
                                  <button
                                    type="button"
                                    aria-label="검색어 지우기"
                                    onClick={() => setSearchQuery('')}
                                    className="w-11 h-11 flex items-center justify-center absolute right-0 top-1/2 -translate-y-1/2 text-[#545B56] hover:text-[#1F2421] cursor-pointer"
                                  >
                                    <X className="w-4 h-4" strokeWidth={1.6} />
                                  </button>
                                )}
                              </div>

                              {categoryResults.length === 0 ? (
                                <EmptySearchState
                                  query={searchQuery}
                                  onReset={() => setSearchQuery('')}
                                  otherCategories={otherCategories}
                                  onSelectCategory={navigateToCategory}
                                />
                              ) : (
                                <ProductRankList
                                  results={categoryResults}
                                  sortMode={sortMode}
                                  onChangeSort={setSortMode}
                                  selectedSlug={selectedResult?.item.slug ?? null}
                                  onSelectProduct={handleSelectProductAndScroll}
                                  compareSlugs={compareSlugs}
                                  onToggleCompare={toggleCompare}
                                  onDownloadIcs={handleDownloadIcs}
                                  onShowAlternatives={handleShowAlternatives}
                                  onOpenDetail={navigateToDetail}
                                  showAll={showAllProducts}
                                  onToggleShowAll={() => setShowAllProducts((prev) => !prev)}
                                  isSearching={searchQuery.trim().length > 0}
                                  measurementWeekLabel={activeMeasurementWeekLabel}
                                  categoryGenrankUrl={activeCategoryGenrankUrl}
                                />
                              )}
                            </div>
                          </details>
                        )}

                        <GenRankInsightsPanel
                          category={activeCategory}
                          engines={snapshot.engines}
                          measurementWeek={activeMeasurementWeekLabel}
                          hasSnapshotFallbackDetails={dataSourceMode === 'live'}
                          labelOverrides={
                            activeCategory.slug === 'products-baby-clothing'
                              ? Object.fromEntries(
                                  Object.values(clothingBrands.brands).map((b) => [b.slug, b.brandName])
                                )
                              : undefined
                          }
                        />
                      </div>
                    </details>
                  </>
                )}
              </div>
            ) : null}
          </>
        )}
      </main>

      {/* Honest institutional footer with KDCA & GenRank links */}
      <footer className="mt-10 border-t border-[#E5DFD3] bg-[#F4EFE6]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 space-y-4 text-xs text-[#545B56] leading-relaxed">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-semibold text-[#1F2421]">
              몇 달 더 쓰나요? — 아이 성장 졸업 시계
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {snapshot.categories.map((cat) => (
                <a
                  key={cat.slug}
                  href={cat.genrankUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#1B4332] hover:underline"
                >
                  GenRank {cat.label}
                </a>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#E5DFD3] flex flex-col gap-1.5">
            <p>
              성장 곡선 기준 데이터: 질병관리청 × 대한소아청소년과학회 「2017 소아청소년 성장도표」 (
              <a
                href="https://www.data.go.kr/data/15076588/fileData.do"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[#1B4332]"
              >
                https://www.data.go.kr/data/15076588/fileData.do
              </a>
              {' / '}
              <a
                href="https://knhanes.kdca.go.kr/knhanes/grtcht/main.do"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[#1B4332]"
              >
                https://knhanes.kdca.go.kr/knhanes/grtcht/main.do
              </a>
              )
            </p>
            <p>
              AI 추천 순위·매트릭스·인용 데이터: GenRank.com API v2 (측정 주 {activeMeasurementWeekLabel}).
              제조사 공식 사용 한도가 미확인된 모델은 추정하지 않고 “한도 미등록”으로 표시합니다.
            </p>
          </div>
        </div>
      </footer>

      <CompareAndLogDrawer
        openTab={drawerTab}
        onClose={() => setDrawerTab(null)}
        onSwitchTab={setDrawerTab}
        compareResults={compareResults}
        onRemoveCompare={toggleCompare}
        onDownloadIcs={handleDownloadIcs}
        growthLogs={growthLogs}
        onLoadLog={(entry) => {
          setChild({
            sex: entry.sex,
            ageMonths: entry.ageMonths,
            birthDate: ageMonthsToBirthDate(entry.ageMonths),
            heightCm: entry.heightCm,
            weightKg: entry.weightKg,
          });
          setDrawerTab(null);
          showToast('저장된 성장 기록을 불러왔습니다.');
        }}
        onDeleteLog={(id) => {
          const next = growthLogs.filter((l) => l.id !== id);
          setGrowthLogs(next);
          saveGrowthLogs(next);
        }}
      />

      <GraduationShareCard
        open={showShareCard}
        onClose={() => setShowShareCard(false)}
        result={selectedResult}
        child={child}
        kdca={kdca}
        measurementWeekLabel={activeMeasurementWeekLabel}
        onNotify={showToast}
      />

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-lg bg-[#1F2421] text-[#FFFFFF] text-xs font-medium shadow-sm whitespace-nowrap"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
