import { ArrowUpRight } from 'lucide-react';
import { formatKrw } from '../lib/growth';
import type { GenRankCategory, ProductGraduationResult } from '../types';

interface InsightBannerProps {
  category: GenRankCategory;
  results: ProductGraduationResult[];
  measurementWeek: string;
  onJumpToBetterValue: (slug: string) => void;
}

export function InsightBanner({
  category,
  results,
  measurementWeek,
  onJumpToBetterValue,
}: InsightBannerProps) {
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

  return (
    <section
      aria-label="이번 주 데이터 핵심 발견"
      className="border-y border-[#D2C9B8] bg-[#F4EFE6] px-4 py-4 sm:px-6 sm:py-5 rounded-lg"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#545B56]">
            <span className="font-semibold text-[#1B4332]">이번 주 핵심 발견</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">측정 주 {measurementWeek}</span>
            <span aria-hidden="true">·</span>
            <a
              href={category.genrankUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 text-[#1B4332] hover:underline"
            >
              <span>출처: GenRank.com ({category.label})</span>
              <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.6} />
            </a>
          </div>

          <p className="text-sm sm:text-[15px] text-[#1F2421] leading-relaxed break-keep">
            {shortestTop3 && bestDailyCost && shortestTop3.item.slug !== bestDailyCost.item.slug ? (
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
            className="min-h-[44px] px-4 text-sm font-medium bg-[#1B4332] hover:bg-[#143326] text-[#FFFFFF] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start lg:self-center cursor-pointer"
          >
            졸업 더 늦은 대안 보기
          </button>
        )}
      </div>
    </section>
  );
}
