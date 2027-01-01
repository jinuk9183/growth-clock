// 역할: 홈(/), 카테고리(/c/:slug), 제품(/item/:slug) 전환 시 document.title, description, OpenGraph, Twitter, canonical 메타 태그를 동적 갱신하는 훅
import { useEffect } from 'react';
import { formatKrw, formatShortDate } from '../lib/growth';
import { USE_MOMENT_COPY } from '../lib/genrankLinks';
import type { GenRankCategory, ProductGraduationResult } from '../types';

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string) {
  let el = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

interface UsePageMetaParams {
  activeCategory: GenRankCategory | undefined;
  detailResult: ProductGraduationResult | null;
  selectedResult: ProductGraduationResult | null;
  allCategoryCount: number;
  measurementWeekLabel: string;
}

export function usePageMeta({
  activeCategory,
  detailResult,
  selectedResult,
  allCategoryCount,
  measurementWeekLabel,
}: UsePageMetaParams) {
  useEffect(() => {
    const origin =
      typeof window !== 'undefined' && window.location.origin
        ? window.location.origin
        : 'https://growth-clock-xivw.vercel.app';
    const pathname =
      typeof window !== 'undefined' ? window.location.pathname : '/';
    const canonicalUrl = `${origin}${pathname === '' ? '/' : pathname}`;

    let title = '몇 달 더 쓰나요? — 아이 성장 졸업 시계';
    let description = USE_MOMENT_COPY;
    let ogImageUrl = `${origin}/og-image.png?scope=home`;
    let ogImageAlt = '몇 달 더 쓰나요? 아이 성장 졸업 시계 대표 이미지';

    if (detailResult) {
      const gradDateText =
        detailResult.graduationDate && detailResult.remainingMonths !== null && detailResult.remainingMonths > 0
          ? formatShortDate(detailResult.graduationDate)
          : null;
      const remText =
        detailResult.remainingMonths !== null && detailResult.remainingMonths > 0
          ? `${gradDateText ? `${gradDateText} 졸업 · ` : ''}${detailResult.remainingMonths.toFixed(1)}개월 남음`
          : detailResult.spec.specStatus === 'registered'
            ? '사용 한도 도달'
            : '공식 한도 미등록';
      const costText =
        detailResult.dailyCostKrw !== null ? ` · 하루 ${formatKrw(detailResult.dailyCostKrw)}` : '';

      title = `${detailResult.spec.name} 몇 달 더 쓰나요? (${remText})`;
      description = `${detailResult.spec.name}: ${remText}${costText} · ${detailResult.limitingDetail}. (${measurementWeekLabel})`;
      ogImageUrl = `${origin}/og-image.png?scope=item&i=${encodeURIComponent(detailResult.item.slug)}`;
      ogImageAlt = `${detailResult.spec.name} 졸업 시계 (${remText})`;
    } else if (activeCategory && pathname.startsWith('/c/')) {
      const selSummary =
        selectedResult && selectedResult.remainingMonths !== null && selectedResult.remainingMonths > 0
          ? ` 대표 ${selectedResult.spec.name.split(' (')[0]} ${
              selectedResult.graduationDate ? `${formatShortDate(selectedResult.graduationDate)} 졸업 · ` : ''
            }${selectedResult.remainingMonths.toFixed(1)}개월 남음${
              selectedResult.dailyCostKrw !== null ? ` · 하루 ${formatKrw(selectedResult.dailyCostKrw)}` : ''
            }.`
          : '';
      title =
        activeCategory.slug === 'products-baby-clothing'
          ? '유아동 의류 표준 호수 계산기 (80~140호) | 몇 달 더 쓰나요?'
          : `${activeCategory.label} 졸업 시계 & 하루당 비용 비교 | 몇 달 더 쓰나요?`;
      description = `${activeCategory.label} ${allCategoryCount}개 기준.${selSummary} (${measurementWeekLabel})`;
      ogImageUrl = `${origin}/og-image.png?scope=category&c=${encodeURIComponent(activeCategory.slug)}`;
      ogImageAlt = `${activeCategory.label} 졸업 시계 & 하루당 비용 비교`;
    } else if (selectedResult && selectedResult.remainingMonths !== null && selectedResult.remainingMonths > 0) {
      const gradText = selectedResult.graduationDate ? `${formatShortDate(selectedResult.graduationDate)} 졸업 · ` : '';
      const costText = selectedResult.dailyCostKrw !== null ? ` · 하루 ${formatKrw(selectedResult.dailyCostKrw)}` : '';
      description = `${USE_MOMENT_COPY} 현재 선택 ${selectedResult.spec.name.split(' (')[0]}: ${gradText}${selectedResult.remainingMonths.toFixed(1)}개월 남음${costText}.`;
    }

    document.title = title;
    upsertMetaTag('name', 'description', description);
    upsertMetaTag('property', 'og:title', title);
    upsertMetaTag('property', 'og:description', description);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('property', 'og:image', ogImageUrl);
    upsertMetaTag('property', 'og:image:alt', ogImageAlt);
    upsertMetaTag('name', 'twitter:title', title);
    upsertMetaTag('name', 'twitter:description', description);
    upsertMetaTag('name', 'twitter:image', ogImageUrl);
    upsertMetaTag('name', 'twitter:image:alt', ogImageAlt);
    upsertCanonicalLink(canonicalUrl);
  }, [activeCategory, detailResult, selectedResult, allCategoryCount, measurementWeekLabel]);
}
