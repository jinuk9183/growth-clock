// 역할: 제품 상세 페이지(/item/:slug) 요약, 성장 속도 3시나리오(P15/P50/P85) 비교, 성장곡선, 대안 모델 추천 컴포넌트
import { ArrowLeft, ArrowUpRight, Bookmark, CalendarPlus, Check } from 'lucide-react';
import { formatKoreanAge, formatKrw, formatShortDate } from '../lib/growth';
import { resolveGenRankUrl } from '../lib/genrankLinks';
import type { ChildProfile, KdcaGrowthDataset, ProductGraduationResult } from '../types';
import { GrowthCurveChart } from './GrowthCurveChart';
import { GrowthScenarioStrip } from './GrowthScenarioStrip';

interface ProductDetailViewProps {
  result: ProductGraduationResult;
  alternatives: ProductGraduationResult[];
  child: ChildProfile;
  kdca: KdcaGrowthDataset;
  isCompared: boolean;
  measurementWeekLabel: string;
  categoryGenrankUrl: string;
  onBack: () => void;
  onToggleCompare: (slug: string) => void;
  onDownloadIcs: (result: ProductGraduationResult) => void;
  onOpenAlternative: (slug: string) => void;
}

export function ProductDetailView({
  result,
  alternatives,
  child,
  kdca,
  isCompared,
  measurementWeekLabel,
  categoryGenrankUrl,
  onBack,
  onToggleCompare,
  onDownloadIcs,
  onOpenAlternative,
}: ProductDetailViewProps) {
  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 min-h-[44px] text-sm font-medium text-[#1B4332] hover:underline cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" strokeWidth={1.6} />
        <span>목록으로 돌아가기</span>
      </button>

      <header className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl p-5 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#545B56]">
          <span>{result.spec.brand}</span>
          <span aria-hidden="true">·</span>
          <span>{result.spec.subType}</span>
          <span aria-hidden="true">·</span>
          {result.item.rank !== null ? (
            <a
              href={resolveGenRankUrl(result.spec.categoryKey, result.item.genrankUrl || categoryGenrankUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 min-h-[44px] text-[#1B4332] font-medium hover:underline tabular-nums"
            >
              <span>GenRank AI #{result.item.rank} · 출처 ({measurementWeekLabel})</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
            </a>
          ) : (
            <a
              href={resolveGenRankUrl(result.spec.categoryKey, categoryGenrankUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 min-h-[44px] text-[#545B56] hover:text-[#1B4332] hover:underline tabular-nums"
            >
              <span>AI 미집계 · GenRank 카테고리 ({measurementWeekLabel})</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
            </a>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold text-[#1F2421] tracking-tight break-keep">
          {result.spec.name}
        </h1>

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#E5DFD3] tabular-nums">
          <div>
            <dt className="text-xs text-[#6E746F]">남은 사용 기간</dt>
            <dd className="text-xl font-bold text-[#1B4332] mt-0.5">
              {result.remainingMonths === null
                ? '한도 미등록'
                : result.remainingMonths <= 0
                  ? '사용 종료'
                  : `${result.remainingMonths.toFixed(1)}개월`}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E746F]">하루당 진짜 비용</dt>
            <dd className="text-xl font-bold text-[#1F2421] mt-0.5">
              {result.dailyCostKrw !== null ? formatKrw(result.dailyCostKrw) : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E746F]">참고가 (KRW)</dt>
            <dd className="text-xl font-bold text-[#1F2421] mt-0.5">
              {result.spec.priceKrw > 0 ? formatKrw(result.spec.priceKrw) : '표준 호수 기준'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E746F]">졸업 예상 시점</dt>
            <dd className="text-base font-semibold text-[#1F2421] mt-1">
              {result.graduationDate && result.graduationAgeMonths !== null
                ? `${formatShortDate(result.graduationDate)} (${formatKoreanAge(result.graduationAgeMonths)})`
                : '확인 불가'}
            </dd>
          </div>
        </dl>

        <div className="pt-4 border-t border-[#EFEAE0] text-xs sm:text-sm text-[#545B56] space-y-1">
          <p>
            <strong className="text-[#1F2421]">공식 사용 한도:</strong>{' '}
            {result.spec.specNote}
          </p>
          <p className="text-xs text-[#6E746F] leading-relaxed">
            AI 순위 출처:{' '}
            <a
              href={resolveGenRankUrl(result.spec.categoryKey, result.item.genrankUrl || categoryGenrankUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-[#1B4332]"
            >
              GenRank.com ({measurementWeekLabel})
            </a>
            {' · '}성장 기준 출처:{' '}
            <a
              href="https://www.data.go.kr/data/15076588/fileData.do"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#1B4332]"
            >
              공공데이터포털(15076588)
            </a>{' '}
            ·{' '}
            <a
              href="https://knhanes.kdca.go.kr/knhanes/grtcht/main.do"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-[#1B4332]"
            >
              질병관리청 2017 성장도표
            </a>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => onToggleCompare(result.item.slug)}
            className={`inline-flex items-center gap-1.5 min-h-[44px] px-4 text-sm font-medium rounded-lg border transition-colors cursor-pointer ${
              isCompared
                ? 'bg-[#1B4332] text-[#FFFFFF] border-[#1B4332]'
                : 'bg-[#FFFFFF] text-[#1F2421] border-[#D2C9B8] hover:bg-[#F4EFE6]'
            }`}
          >
            {isCompared ? <Check className="w-4 h-4" strokeWidth={2} /> : <Bookmark className="w-4 h-4" strokeWidth={1.6} />}
            <span>{isCompared ? '비교함에 담김' : '후보 비교함 담기'}</span>
          </button>

          {result.remainingMonths !== null && result.remainingMonths > 0 && (
            <button
              type="button"
              onClick={() => onDownloadIcs(result)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 text-sm font-medium rounded-lg border border-[#D2C9B8] bg-[#FFFFFF] text-[#1F2421] hover:bg-[#F4EFE6] cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4" strokeWidth={1.6} />
              <span>졸업일·D-90 알림 저장 (.ics)</span>
            </button>
          )}
        </div>
      </header>

      <GrowthScenarioStrip result={result} child={child} kdca={kdca} variant="detailed" />

      <GrowthCurveChart kdca={kdca} child={child} selectedResult={result} />

      {alternatives.length > 0 && (
        <section className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl p-5 space-y-3">
          <h2 className="text-base font-semibold text-[#1F2421]">졸업이 더 늦은 같은 카테고리 대안</h2>
          <div className="divide-y divide-[#EFEAE0]">
            {alternatives.map((alt) => (
              <div key={alt.item.slug} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#1F2421]">{alt.spec.name}</div>
                  <div className="text-xs text-[#545B56] tabular-nums">
                    {alt.item.rank !== null ? `AI #${alt.item.rank}` : 'AI 미집계'} · 남은 기간{' '}
                    {alt.remainingMonths?.toFixed(1)}개월 · 하루{' '}
                    {alt.dailyCostKrw ? formatKrw(alt.dailyCostKrw) : '—'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenAlternative(alt.item.slug)}
                  className="min-h-[44px] px-3.5 text-xs sm:text-sm font-medium bg-[#F4EFE6] text-[#1B4332] hover:bg-[#E5DFD3] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  대안 보기
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
