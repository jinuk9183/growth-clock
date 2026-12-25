import type {
  ClothingBrandMeta,
  ClothingBrandsDataset,
  GenRankItem,
  LiveGenRankItem,
  ProductLimitSpec,
} from '../types';

const BRAND_ALIASES: Array<[string, string]> = [
  ['조이', 'joie'],
  ['싸이벡스', 'cybex'],
  ['부가부', 'bugaboo'],
  ['스토케', 'stokke'],
  ['브라이택스', 'britax'],
  ['리안', 'ryan'],
  ['줄즈', 'joolz'],
  ['맥시코시', 'maxicosi'],
  ['실버크로스', 'silvercross'],
  ['잉글레시나', 'inglesina'],
  ['다이치', 'daiichi'],
  ['순성', 'soonsung'],
  ['타보', 'taabo'],
  ['에그', 'egg'],
  ['에르고베이비', 'ergobaby'],
  ['베이비뵨', 'babybjorn'],
  ['포그내', 'pognae'],
  ['코니', 'konny'],
  ['아이엔젤', 'iangel'],
  ['아티포페', 'artipoppe'],
  ['탑텐키즈', 'toptenkids'],
  ['뉴발란스키즈', 'newbalancekids'],
  ['노스페이스키즈', 'northfacekids'],
  ['블루독베이비', 'bluedogbaby'],
  ['블루독', 'bluedog'],
  ['밍크뮤', 'minkmui'],
  ['자라키즈', 'zarakids'],
  ['모이몰른', 'moimoln'],
  ['아가방', 'agabang'],
  ['알로앤루', 'alloandlugh'],
  ['베베드피노', 'bebedepino'],
];

const NOISE_WORDS = [
  'isize',
  '베이스포함',
  '에어메쉬',
  '소프트플렉스',
  '메쉬',
  '올인원',
  '국내에디션',
  '연식별상이',
  '리뉴',
  '뉴',
  'renew',
  '3d',
  '6plus',
];

export function normalizeRankText(raw: string): string {
  let s = raw
    .toLowerCase()
    .replace(/[\u00C0-\u024F]/g, (ch) => ch.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\+/g, 'plus')
    .replace(/[^a-z0-9가-힣]/g, '');

  for (const [ko, en] of BRAND_ALIASES) {
    s = s.replaceAll(ko, en);
  }
  for (const noise of NOISE_WORDS) {
    s = s.replaceAll(noise, '');
  }
  return s;
}

function getCoreModelAliases(spec: ProductLimitSpec): string[] {
  const aliases = new Set<string>();
  const fullNorm = normalizeRankText(spec.name);
  const slugNorm = normalizeRankText(spec.slug);
  const brandNorm = normalizeRankText(spec.brand);

  if (fullNorm) aliases.add(fullNorm);
  if (slugNorm) aliases.add(slugNorm);

  // Strip brand prefix to get distinct model identifier (e.g. 'ispin360', 'cloudt', 'omnibreeze')
  const modelOnly = brandNorm && fullNorm.startsWith(brandNorm)
    ? fullNorm.slice(brandNorm.length)
    : '';
  if (modelOnly.length >= 3) {
    aliases.add(brandNorm + modelOnly);
  }

  // Known Korean/English model synonyms for crisp exactness
  const modelMap: Record<string, string[]> = {
    'joie-ispin-360': ['joieispin360', 'ispin360', '아이스핀360'],
    'cybex-cloud-t': ['cybexcloudt', 'cloudt', '클라우드t'],
    'cybex-sirona-t': ['cybexsironat', 'sironat', '시로나t'],
    'cybex-coya': ['cybexcoya', '코야'],
    'cybex-libelle': ['cybexlibelle', '리베르'],
    'bugaboo-fox-5': ['bugaboofox5', 'fox5', '폭스5'],
    'bugaboo-butterfly': ['bugaboobutterfly', 'butterfly', '버터플라이'],
    'bugaboo-bee-6': ['bugaboobee6', 'bee6', '비6'],
    'stokke-yoyo-3': ['stokkeyoyo3', 'yoyo3', '요요3', '베이비젠요요3', '요요'],
    'joolz-aer-plus': ['joolzaerplus', 'joolzaer', 'aerplus', '에어플러스'],
    'ryan-solo': ['ryansolo', '리안솔로'],
    'ryan-gram-plus': ['ryangramplus', 'gramplus', '그램플러스'],
    'britax-dualfix-pro': ['britaxdualfixpro', 'dualfixpro', '듀얼픽스프로'],
    'britax-dualfix-plus': ['britaxdualfixplus', 'dualfixplus', '듀얼픽스플러스'],
    'britax-kidfix-pro': ['britaxkidfixpro', 'kidfixpro', '키드픽스프로'],
    'britax-advansafix-pro': ['britaxadvansafixpro', 'advansafixpro', '어드밴자픽스프로'],
    'maxi-cosi-mica-pro-eco': ['maxicosimicaproeco', 'micapro', '미카프로'],
    'silver-cross-dune-unregistered': ['silvercrossdune', '실버크로스듄'],
    'inglesina-quid-2': ['inglesinaquid2', 'quid2', '퀴드2'],
    'daiichi-onefix-360': ['daiichionefix360', 'onefix360', '원픽스360'],
    'soonsung-dukle-fin': ['soonsungduklefin', 'duklefin', '듀클핀'],
    'taabo-basic': ['taabobasic', '타보베이직'],
    'egg-z': ['eggz', '에그z'],
    'ergobaby-omni-breeze': ['ergobabyomnibreeze', 'omnibreeze', '옴니브리즈'],
    'ergobaby-adapt': ['ergobabyadapt', '어댑트'],
    'ergobaby-hipseat-alta': ['ergobabyalta', '알타힙시트', '알타'],
    'babybjorn-harmony': ['babybjornharmony', '하모니'],
    'babybjorn-mini': ['babybjornmini', '베이비뵨미니'],
    'pognae-max': ['pognaemax', '포그내맥스'],
    'pognae-no5-plus': ['pognaeno5plus', 'pognaeno5', '포그내넘버5', '넘버5'],
    'konny-baby-carrier-flex': ['konnyflex', '코니플렉스', '코니아기띠flex'],
    'konny-summer-airmesh': ['konnysummer', '코니썸머'],
    'iangel-dr-dial': ['iangeldrdial', '닥터다이얼', '아이엔젤'],
    'artipoppe-zeitgeist': ['artipoppezeitgeist', '자이트가이스트', '아티포페'],
  };

  for (const extra of modelMap[spec.slug] ?? []) {
    aliases.add(normalizeRankText(extra));
  }

  return Array.from(aliases).filter((a) => a.length >= 3);
}

/**
 * Matches a product catalog spec against GenRank API v2 live rankings list.
 * For the broad `products-baby` category, only matches explicit model or distinctive carrier brand entries.
 */
export function matchSpecToLiveRanking(
  spec: ProductLimitSpec,
  liveList: LiveGenRankItem[]
): LiveGenRankItem | null {
  if (liveList.length === 0) return null;

  const specSlugNorm = spec.slug.toLowerCase();
  const specNameNorm = normalizeRankText(spec.name);
  const aliases = getCoreModelAliases(spec);

  // 1. Exact slug or normalized full name match
  for (const item of liveList) {
    if (item.slug.toLowerCase() === specSlugNorm) return item;
    if (normalizeRankText(item.name) === specNameNorm) return item;
  }

  // 2. Strong model alias match (highest rank wins if multiple live editions exist)
  let bestModelMatch: LiveGenRankItem | null = null;
  for (const item of liveList) {
    const liveNorm = normalizeRankText(item.name);
    const liveSlugNorm = normalizeRankText(item.slug);
    const matched = aliases.some(
      (alias) =>
        alias.length >= 4 &&
        (liveNorm.includes(alias) || liveSlugNorm.includes(alias))
    );
    if (matched && (!bestModelMatch || item.rank < bestModelMatch.rank)) {
      bestModelMatch = item;
    }
  }
  if (bestModelMatch) return bestModelMatch;

  // 3. Conservative brand-only match for products-baby-strollers or products-baby
  // ONLY when there is a single unambiguous flagship entry or brand matches exactly
  const brandNorm = normalizeRankText(spec.brand);
  if (brandNorm.length >= 4) {
    const brandMatches = liveList.filter((item) => {
      const liveNorm = normalizeRankText(item.name);
      return liveNorm === brandNorm;
    });
    if (brandMatches.length === 1) {
      // Only apply brand-level match if this model is the primary flagship or first carrier
      const primarySlugs = new Set([
        'ergobaby-omni-breeze',
        'babybjorn-harmony',
        'pognae-max',
        'konny-baby-carrier-flex',
        'iangel-dr-dial',
        'artipoppe-zeitgeist',
        'stokke-yoyo-3',
        'joolz-aer-plus',
        'ryan-solo',
        'daiichi-onefix-360',
        'soonsung-dukle-fin',
      ]);
      if (primarySlugs.has(spec.slug)) {
        return brandMatches[0];
      }
    }
  }

  return null;
}

/**
 * Matches a GenRank live clothing brand entry to local metadata in clothing-brands.json (if any).
 */
export function findClothingBrandMeta(
  liveItem: LiveGenRankItem,
  dataset: ClothingBrandsDataset
): ClothingBrandMeta | null {
  const liveNorm = normalizeRankText(liveItem.name);
  const liveSlugNorm = normalizeRankText(liveItem.slug);

  for (const meta of Object.values(dataset.brands)) {
    const metaKo = normalizeRankText(meta.brandName);
    const metaEn = normalizeRankText(meta.brandEn);
    if (
      liveNorm === metaKo ||
      liveNorm === metaEn ||
      liveSlugNorm === normalizeRankText(meta.slug) ||
      (metaKo.length >= 3 && liveNorm.includes(metaKo)) ||
      (metaEn.length >= 4 && liveNorm.includes(metaEn))
    ) {
      return meta;
    }
  }
  return null;
}

/**
 * Converts a live clothing ranking entry into a UI GenRankItem pointing at GenRank.com.
 */
export function liveToClothingGenRankItem(
  live: LiveGenRankItem,
  categoryGenrankUrl: string
): GenRankItem {
  const safeUrl = categoryGenrankUrl.startsWith('https://')
    ? categoryGenrankUrl
    : 'https://www.genrank.com/ko-kr/c/products-baby-clothing';
  return {
    rank: live.rank,
    slug: live.slug,
    name: live.name,
    brand: live.name,
    aiScore: live.score,
    mentionShare: 0,
    prevRank: live.previous_rank,
    genrankUrl: safeUrl,
    isLiveMatched: true,
  };
}
