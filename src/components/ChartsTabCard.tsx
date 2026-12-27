import { ArrowUpRight, BarChart3, CalendarRange, TrendingUp } from 'lucide-react';
import { GrowthCurveChart } from './GrowthCurveChart';
import { LifespanTimelineChart } from './LifespanTimelineChart';
import { ValueScatterChart } from './ValueScatterChart';
import { resolveGenRankUrl } from '../lib/genrankLinks';
import type { ChildProfile, KdcaGrowthDataset, ProductGraduationResult } from '../types';

export type ChartTabId = 'curve' | 'timeline' | 'scatter';

interface ChartsTabCardProps {
  activeTab: ChartTabId;
  onChangeTab: (tab: ChartTabId) => void;
  isClothing: boolean;
  kdca: KdcaGrowthDataset;
  child: ChildProfile;
  selectedResult: ProductGraduationResult | null;
  allResults: ProductGraduationResult[];
  recommendedClothingSlug?: string | null;
  onSelectProduct: (slug: string) => void;
  categoryLabel: string;
  categoryGenrankUrl: string;
  measurementWeekLabel: string;
}

export function ChartsTabCard({
  activeTab,
  onChangeTab,
  isClothing,
  kdca,
  child,
  selectedResult,
  allResults,
  recommendedClothingSlug = null,
  onSelectProduct,
  categoryLabel,
  categoryGenrankUrl,
  measurementWeekLabel,
}: ChartsTabCardProps) {
  const tabs: Array<{ id: ChartTabId; label: string; icon: typeof TrendingUp }> = isClothing
    ? [
        { id: 'curve', label: '성장곡선', icon: TrendingUp },
        { id: 'timeline', label: '수명 막대 비교', icon: CalendarRange },
      ]
    : [
        { id: 'curve', label: '성장곡선', icon: TrendingUp },
        { id: 'timeline', label: '수명 막대 비교', icon: CalendarRange },
        { id: 'scatter', label: '가성비 사분면', icon: BarChart3 },
      ];

  const resolvedTab: ChartTabId =
    isClothing && activeTab === 'scatter' ? 'curve' : activeTab;

  return (
    <section
      aria-label="성장곡선 및 수명 비교 시각화"
      className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl overflow-hidden"
    >
      {/* Top unified visualization switcher */}
      <div className="px-3 py-2.5 sm:px-5 sm:py-3 border-b border-[#E5DFD3] bg-[#FBF8F3]/70 flex items-center justify-between gap-2">
        <div
          className="inline-flex items-center gap-1 p-1 bg-[#F4EFE6] rounded-lg max-w-full overflow-x-auto no-scrollbar"
          role="tablist"
          aria-label="시각화 차트 전환"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = resolvedTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeTab(tab.id)}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 sm:px-3.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#FFFFFF] text-[#1B4332] border border-[#E5DFD3] shadow-[0_1px_2px_rgba(31,36,33,0.05)]'
                    : 'text-[#545B56] hover:text-[#1F2421]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <span className="hidden md:inline text-[11px] text-[#6E746F] whitespace-nowrap shrink-0">
          {resolvedTab === 'curve'
            ? '질병관리청 2017 표준 곡선'
            : resolvedTab === 'timeline'
              ? '남은 기간 가로 막대 비교'
              : 'AI 순위 vs 하루당 비용'}
        </span>
      </div>

      {/* Active chart panel */}
      <div className="p-3.5 sm:p-5" role="tabpanel">
        {resolvedTab === 'curve' && (
          <GrowthCurveChart
            kdca={kdca}
            child={child}
            selectedResult={selectedResult}
            embedded
          />
        )}

        {resolvedTab === 'timeline' && (
          <LifespanTimelineChart
            mode={isClothing ? 'clothing' : 'gear'}
            results={allResults}
            child={child}
            kdca={kdca}
            selectedSlug={selectedResult?.item.slug ?? null}
            recommendedSlug={recommendedClothingSlug}
            onSelect={onSelectProduct}
            embedded
          />
        )}

        {resolvedTab === 'scatter' && !isClothing && (
          <ValueScatterChart
            results={allResults}
            selectedSlug={selectedResult?.item.slug ?? null}
            onSelect={onSelectProduct}
            embedded
          />
        )}
      </div>

      {/* Unified chart source footer */}
      <div className="px-3.5 py-2 sm:px-5 border-t border-[#EFEAE0] bg-[#FBF8F3]/60 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-[#545B56] tabular-nums">
        <a
          href={resolveGenRankUrl(selectedResult?.spec.categoryKey, categoryGenrankUrl)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-[32px] font-medium text-[#1B4332] hover:underline break-keep"
        >
          <span>GenRank {categoryLabel} 출처 ({measurementWeekLabel})</span>
          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
        </a>
        <a
          href="https://www.data.go.kr/data/15076588/fileData.do"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-[32px] text-[#545B56] hover:text-[#1B4332] hover:underline"
        >
          <span>질병관리청 2017 성장도표</span>
          <ArrowUpRight className="w-3 h-3 shrink-0" strokeWidth={1.6} />
        </a>
      </div>
    </section>
  );
}
