import { useState } from 'react';
import { ArrowUpRight, ChevronDown, ChevronUp } from 'lucide-react';
import { formatKrw } from '../lib/growth';
import { resolveGenRankUrl } from '../lib/genrankLinks';
import type { GenRankCategory, ProductGraduationResult } from '../types';

interface InsightBannerProps {
  category: GenRankCategory;
  results: ProductGraduationResult[];
  measurementWeek: string;
  isLive?: boolean;
  onJumpToBetterValue: (slug: string) => void;
}

export function InsightBanner({
  category,
  results,
  measurementWeek,
  isLive = false,
  onJumpToBetterValue,
}: InsightBannerProps) {
  const [expanded, setExpanded] = useState(false);

  const registered = results.filter(
    (r) => r.status !== 'unregistered' && r.remainingMonths !== null && r.dailyCostKrw !== null
  );
  const topAi = results.find((r) => r.item.rank === 1);
  const shortestTop3 = [...registered]
    .filter((r) => r.item.rank !== null && r.item.rank <= 3)
    .sort((a, b) => (a.remainingMonths ?? 999) - (b.remainingMonths ?? 999))[0];
  const bestDailyCost = [...registered].sort(
    (a, b) => (a.dailyCostKrw ?? Infinity) - (b.dailyCostKrw ?? Infinity)
  )[0];

  const citationRatio = category.citations?.mentionsLimitRatio ?? category.limitMentionRatio;
  const totalCitations = category.citations?.totalCitations ?? 0;
  const mentionsLimitCount = category.citations?.mentionsLimitCount ?? 0;

  const hasReversal =
    Boolean(shortestTop3 && bestDailyCost && shortestTop3.item.slug !== bestDailyCost.item.slug);

  return (
    <section
      aria-label="이번 주 데이터 핵심 발견"
      className="border border-[#D2C9B8] bg-[#F4EFE6] rounded-lg overflow-hidden"
    >
      {/* Compact summary bar (allows clean 2-line wrap on mobile, never truncates numbers) */}
      <div className="px-3.5 py-2.5 sm:px-4 flex items-center justify-between gap-2.5">
        <div className="min-w-0 flex-1 text-xs sm:text-[13px] text-[#1F2421] leading-snug tabular-nums break-keep">
          <span className="font-bold text-[#1B4332] mr-1.5 whitespace-nowrap">
            핵심 발견
          </span>
          {hasReversal && shortestTop3 && bestDailyCost ? (
            <span>
              <strong className="font-semibold">AI #{shortestTop3.item.rank}</strong>{' '}
              {shortestTop3.spec.name.split(' (')[0]}:{' '}
              <span className="text-[#C83E2B] font-semibold whitespace-nowrap">
                {shortestTop3.remainingMonths && shortestTop3.remainingMonths > 0
                  ? `딱 ${shortestTop3.remainingMonths.toFixed(1)}개월`
                  : '초과'}
                {shortestTop3.dailyCostKrw ? ` · 하루 ${formatKrw(shortestTop3.dailyCostKrw)}` : ''}
              </span>
              <span className="hidden sm:inline">
                {' → '}
                {bestDailyCost.spec.name.split(' (')[0]}{' '}
                <span className="text-[#1B4332] font-semibold">
                  하루 {formatKrw(bestDailyCost.dailyCostKrw ?? 0)}
                </span>
              </span>
            </span>
          ) : topAi ? (
            <span>
              AI 1위 {topAi.spec.name} · 한도 언급률 {citationRatio.toFixed(1)}%
            </span>
          ) : (
            <span>공식 한도 대조 결과 · 한도 언급률 {citationRatio.toFixed(1)}%</span>
          )}
        </div>

        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-md bg-[#FFFFFF] border border-[#D2C9B8] text-xs font-medium text-[#1B4332] hover:bg-[#FBF8F3] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{expanded ? '접기' : '근거 보기'}</span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.8} />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.8} />
          )}
        </button>
      </div>

      {/* Expandable detailed evidence */}
      {expanded && (
        <div className="px-3.5 pb-3.5 pt-2.5 sm:px-4 sm:pb-4 border-t border-[#DFD7C7] bg-[#FBF8F3]/60 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5 min-w-0 text-xs sm:text-sm text-[#1F2421] leading-relaxed">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#545B56] tabular-nums">
              <span>
                {isLive
                  ? `GenRank v2 라이브 (${measurementWeek} 기준)`
                  : `측정 주 ${measurementWeek}`}
              </span>
              <span aria-hidden="true">·</span>
              <a
                href={resolveGenRankUrl(category.slug, category.genrankUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-[28px] text-[#1B4332] hover:underline"
              >
                <span>출처: GenRank.com ({category.label})</span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
              </a>
            </div>

            <p className="break-keep">
              {hasReversal && shortestTop3 && bestDailyCost ? (
                <>
                  AI 상위권{' '}
                  <strong className="font-semibold">{shortestTop3.spec.name}</strong>
                  (AI #{shortestTop3.item.rank})은 현재 우리 아이 기준으로{' '}
                  <strong className="font-semibold text-[#C85A32] tabular-nums">
                    {shortestTop3.remainingMonths && shortestTop3.remainingMonths > 0
                      ? `약 ${shortestTop3.remainingMonths}개월`
                      : '이미 한도 초과'}
                  </strong>
                  {shortestTop3.dailyCostKrw ? ` (하루 ${formatKrw(shortestTop3.dailyCostKrw)})` : ''}입니다.
                  반면 <strong className="font-semibold">{bestDailyCost.spec.name}</strong>
                  {bestDailyCost.item.rank !== null
                    ? `(AI #${bestDailyCost.item.rank})`
                    : '(공식 스펙 비교)'}
                  는{' '}
                  <strong className="font-semibold text-[#2D6A4F] tabular-nums">
                    하루 {formatKrw(bestDailyCost.dailyCostKrw ?? 0)}
                  </strong>
                  로 가성비 역전이 발생합니다.
                </>
              ) : topAi ? (
                <>
                  현재 AI 1위 추천 <strong className="font-semibold">{topAi.spec.name}</strong>
                  의 남은 사용 기간과 하루당 실제 비용을 성장도표 기준으로 계산했습니다.
                </>
              ) : (
                <>성장 수치와 제조사 공식 한도를 대조해 실제 사용 가능 기간을 계산합니다.</>
              )}
            </p>

            <p className="text-xs text-[#545B56] tabular-nums">
              AI 인용 출처 {totalCitations}건 중 공식 신장·체중 사용 한도를 언급한 비율:{' '}
              <strong className="font-semibold text-[#1F2421]">{citationRatio.toFixed(1)}%</strong>{' '}
              ({mentionsLimitCount}건)
            </p>
          </div>

          {bestDailyCost && (
            <button
              type="button"
              onClick={() => onJumpToBetterValue(bestDailyCost.item.slug)}
              className="min-h-[40px] px-4 text-xs sm:text-sm font-medium bg-[#1B4332] hover:bg-[#143326] text-[#FFFFFF] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start lg:self-center cursor-pointer"
            >
              졸업 더 늦은 대안 보기
            </button>
          )}
        </div>
      )}
    </section>
  );
}
