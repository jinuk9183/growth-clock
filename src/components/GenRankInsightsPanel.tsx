import { useState } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { resolveGenRankUrl } from '../lib/genrankLinks';
import type { GenRankCategory } from '../types';

interface GenRankInsightsPanelProps {
  category: GenRankCategory;
  engines: string[];
  measurementWeek: string;
  hasSnapshotFallbackDetails?: boolean;
  labelOverrides?: Record<string, string>;
}

export function GenRankInsightsPanel({
  category,
  engines,
  measurementWeek,
  hasSnapshotFallbackDetails = false,
  labelOverrides,
}: GenRankInsightsPanelProps) {
  const [tab, setTab] = useState<'matrix' | 'citations' | 'history'>('matrix');

  return (
    <details
      aria-label="GenRank AI 6곳 편차, 인용 출처 및 주차별 추이"
      className="group bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl overflow-hidden"
    >
      <summary className="list-none [&::-webkit-details-marker]:hidden px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-[#FBF8F3] transition-colors select-none">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm sm:text-base font-semibold text-[#1F2421] tracking-tight truncate">
              {category.label} AI 추천 근거 데이터
            </h2>
            {hasSnapshotFallbackDetails && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#F4EFE6] border border-[#D2C9B8] text-[10px] font-semibold text-[#545B56] whitespace-nowrap shrink-0">
                참고용 스냅샷 포함
              </span>
            )}
          </div>
          <p className="text-[11px] sm:text-xs text-[#545B56] mt-0.5 tabular-nums truncate">
            출처: GenRank.com · 측정 주 {measurementWeek} · 질문 {category.totalPrompts}개 · 한도 언급률{' '}
            {category.citations.mentionsLimitRatio.toFixed(1)}%
          </p>
        </div>

        <span className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-md border border-[#D2C9B8] bg-[#FBF8F3] text-xs font-medium text-[#1B4332] whitespace-nowrap shrink-0">
          <span className="group-open:hidden">펼쳐 보기</span>
          <span className="hidden group-open:inline">접기</span>
          <ChevronDown
            className="w-3.5 h-3.5 transition-transform duration-200 group-open:rotate-180"
            strokeWidth={1.8}
          />
        </span>
      </summary>

      <div className="px-4 pb-4 pt-3 sm:px-6 sm:pb-6 sm:pt-4 border-t border-[#E5DFD3]">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between pb-3 border-b border-[#EFEAE0]">
          <p className="text-xs text-[#545B56] tabular-nums">
            AI 6곳 편차(매트릭스) · 인용 출처 · 주차별 한도 언급률 추이
            {hasSnapshotFallbackDetails
              ? ' (상세 매트릭스·인용 출처는 참고용 스냅샷 포함)'
              : ''}
          </p>

          <div className="flex items-center gap-1 p-1 bg-[#F4EFE6] rounded-lg self-start overflow-x-auto no-scrollbar max-w-full">
            {(
              [
                { id: 'matrix', label: 'AI 6곳 편차' },
                { id: 'citations', label: '인용 출처' },
                { id: 'history', label: '주차별 추이' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[36px] px-3 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                  tab === item.id
                    ? 'bg-[#FFFFFF] text-[#1B4332] border border-[#E5DFD3]'
                    : 'text-[#545B56] hover:text-[#1F2421]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

      {/* /matrix tab */}
      {tab === 'matrix' && (
        <div className="pt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left border-collapse text-xs sm:text-sm tabular-nums">
            <thead>
              <tr className="border-b border-[#E5DFD3] text-[#545B56]">
                <th className="py-2.5 pr-4 font-medium">제품</th>
                {engines.map((engine) => (
                  <th key={engine} className="py-2.5 px-2 text-center font-medium whitespace-nowrap">
                    {engine.replace(' Overview', '').replace(' Briefing', '')}
                  </th>
                ))}
                <th className="py-2.5 pl-3 text-right font-medium whitespace-nowrap">편차</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE0]">
              {category.matrix.map((row) => (
                <tr key={row.slug} className="hover:bg-[#FBF8F3]">
                  <td className="py-3 pr-4 font-medium text-[#1F2421] whitespace-nowrap">
                    {labelOverrides?.[row.slug] ?? row.name}
                  </td>
                  {engines.map((engine) => {
                    const rankVal = row.scores[engine];
                    return (
                      <td
                        key={engine}
                        className={`py-3 px-2 text-center ${
                          rankVal === 1
                            ? 'font-bold text-[#1B4332]'
                            : rankVal >= 6
                              ? 'text-[#C85A32]'
                              : 'text-[#545B56]'
                        }`}
                      >
                        {rankVal ? `#${rankVal}` : '—'}
                      </td>
                    );
                  })}
                  <td className="py-3 pl-3 text-right font-medium text-[#1F2421]">
                    ±{row.spread}위
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-3 flex items-center justify-end">
            <a
              href={resolveGenRankUrl(category.slug, category.genrankUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[32px] text-xs text-[#1B4332] hover:underline"
            >
              <span>GenRank {category.label} 매트릭스 보기 ({measurementWeek})</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
            </a>
          </div>
        </div>
      )}

      {/* /citations tab */}
      {tab === 'citations' && (
        <div className="pt-4 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#EFEAE0]">
            <p className="text-sm text-[#1F2421]">
              전체 AI 인용 <strong className="tabular-nums">{category.citations.totalCitations}건</strong> 중
              사용 한도(키·체중) 기준 언급{' '}
              <strong className="tabular-nums text-[#C85A32]">
                {category.citations.mentionsLimitCount}건 ({category.citations.mentionsLimitRatio.toFixed(1)}%)
              </strong>
            </p>
            <a
              href={resolveGenRankUrl(category.slug, category.genrankUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[32px] text-xs text-[#1B4332] hover:underline"
            >
              <span>GenRank 출처 ({measurementWeek})</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
            </a>
          </div>

          <div className="space-y-3">
            {category.citations.topSources.map((src) => (
              <div key={src.domain} className="space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs sm:text-sm">
                  <div className="min-w-0">
                    <span className="font-medium text-[#1F2421]">{src.domain}</span>
                    <span className="text-[#6E746F] ml-2">{src.note}</span>
                  </div>
                  <div className="tabular-nums text-[#545B56] shrink-0">
                    인용 비중 <strong className="text-[#1F2421]">{src.share.toFixed(1)}%</strong> · 한도 언급률{' '}
                    <strong className={src.mentionsLimitRatio >= 35 ? 'text-[#2D6A4F]' : 'text-[#C85A32]'}>
                      {src.mentionsLimitRatio.toFixed(1)}%
                    </strong>
                  </div>
                </div>
                <div className="h-2 w-full bg-[#EFEAE0] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1B4332] rounded-full"
                    style={{ width: `${Math.min(100, src.share * 2)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* /history tab */}
      {tab === 'history' && (
        <div className="pt-4">
          <div className="w-full overflow-x-auto">
            <svg viewBox="0 0 600 180" className="w-full max-w-[600px] h-auto block" role="img" aria-label="주차별 한도 언급률 추이">
              <line x1="40" x2="576" y1="145" y2="145" stroke="#1F2421" strokeWidth="1" />
              <line x1="40" x2="40" y1="20" y2="145" stroke="#1F2421" strokeWidth="1" />
              {[10, 20, 30].map((v) => {
                const y = 145 - (v / 35) * 120;
                return (
                  <g key={v}>
                    <line x1="40" x2="576" y1={y} y2={y} stroke="#EFEAE0" strokeWidth="1" />
                    <text x="34" y={y + 4} textAnchor="end" fontSize="10" fill="#6E746F" className="tabular-nums">
                      {v}%
                    </text>
                  </g>
                );
              })}
              {(() => {
                const pts = category.history;
                if (pts.length === 0) return null;
                const xAt = (i: number) => 60 + (i / Math.max(1, pts.length - 1)) * 490;
                const yAt = (v: number) => 145 - (v / 35) * 120;
                const pathD = pts
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(p.limitMentionRatio).toFixed(1)}`)
                  .join(' ');
                return (
                  <g>
                    <path d={pathD} fill="none" stroke="#C85A32" strokeWidth="2.2" />
                    {pts.map((p, i) => (
                      <g key={p.week}>
                        <circle cx={xAt(i)} cy={yAt(p.limitMentionRatio)} r="4" fill="#FFFFFF" stroke="#C85A32" strokeWidth="2" />
                        <text x={xAt(i)} y={yAt(p.limitMentionRatio) - 9} textAnchor="middle" fontSize="10" fill="#1F2421" className="tabular-nums">
                          {p.limitMentionRatio.toFixed(1)}%
                        </text>
                        <text x={xAt(i)} y="164" textAnchor="middle" fontSize="10" fill="#545B56" className="tabular-nums">
                          {p.week.replace('2026-', '')}
                        </text>
                      </g>
                    ))}
                  </g>
                );
              })()}
            </svg>
          </div>
          <p className="mt-2 text-xs text-[#545B56]">
            주차별 AI 답변 인용 출처의 사용 한도(신장·체중) 언급 비율 추이
          </p>
        </div>
      )}
      </div>
    </details>
  );
}
