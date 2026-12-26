import { CalendarPlus, Trash2, X } from 'lucide-react';
import { formatKrw, formatShortDate } from '../lib/growth';
import type { GrowthLogEntry, ProductGraduationResult } from '../types';

interface CompareAndLogDrawerProps {
  openTab: 'compare' | 'log' | null;
  onClose: () => void;
  onSwitchTab: (tab: 'compare' | 'log') => void;
  compareResults: ProductGraduationResult[];
  onRemoveCompare: (slug: string) => void;
  onDownloadIcs: (result: ProductGraduationResult) => void;
  growthLogs: GrowthLogEntry[];
  onLoadLog: (entry: GrowthLogEntry) => void;
  onDeleteLog: (id: string) => void;
}

export function CompareAndLogDrawer({
  openTab,
  onClose,
  onSwitchTab,
  compareResults,
  onRemoveCompare,
  onDownloadIcs,
  growthLogs,
  onLoadLog,
  onDeleteLog,
}: CompareAndLogDrawerProps) {
  if (!openTab) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1F2421]/45 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="후보 비교함 및 아이 성장 기록"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl bg-[#FBF8F3] border border-[#E5DFD3] rounded-t-2xl sm:rounded-2xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E5DFD3] bg-[#FFFFFF]">
          <div className="flex items-center gap-1 p-1 bg-[#F4EFE6] rounded-lg">
            <button
              type="button"
              onClick={() => onSwitchTab('compare')}
              className={`min-h-[38px] px-3 text-xs font-medium rounded-md tabular-nums cursor-pointer ${
                openTab === 'compare'
                  ? 'bg-[#FFFFFF] text-[#1B4332] border border-[#E5DFD3]'
                  : 'text-[#545B56]'
              }`}
            >
              후보 비교함 ({compareResults.length})
            </button>
            <button
              type="button"
              onClick={() => onSwitchTab('log')}
              className={`min-h-[38px] px-3 text-xs font-medium rounded-md tabular-nums cursor-pointer ${
                openTab === 'log'
                  ? 'bg-[#FFFFFF] text-[#1B4332] border border-[#E5DFD3]'
                  : 'text-[#545B56]'
              }`}
            >
              성장 기록 ({growthLogs.length})
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#545B56] hover:text-[#1F2421] cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.6} />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="p-5 overflow-y-auto flex-1">
          {openTab === 'compare' ? (
            compareResults.length === 0 ? (
              <p className="text-sm text-[#545B56] py-10 text-center">
                아직 비교함에 담긴 모델이 없습니다. 목록에서 [비교함 담기]를 눌러 나란히 비교하세요.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-left border-collapse text-xs sm:text-sm tabular-nums bg-[#FFFFFF] border border-[#E5DFD3]">
                  <thead>
                    <tr className="border-b border-[#E5DFD3] bg-[#F4EFE6] text-[#545B56]">
                      <th className="p-3 font-medium">모델</th>
                      <th className="p-3 font-medium text-right">참고가</th>
                      <th className="p-3 font-medium text-right">남은 기간</th>
                      <th className="p-3 font-medium text-right">하루 비용</th>
                      <th className="p-3 font-medium text-right">관리</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0]">
                    {compareResults.map((res) => (
                      <tr key={res.item.slug}>
                        <td className="p-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-[#1F2421]">{res.spec.name}</span>
                            {res.remainingMonths !== null && res.remainingMonths > 0 && res.remainingMonths <= 6 && (
                              <span className="px-1.5 py-0.5 rounded bg-[#FAF0EC] border border-[#E5B8A5] text-[10px] font-bold text-[#C83E2B] whitespace-nowrap">
                                D-{Math.max(1, Math.round(res.remainingMonths * 30.4375))}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#6E746F]">
                            {res.item.rank !== null ? `AI #${res.item.rank}` : 'AI 미집계'} ·{' '}
                            {res.graduationDate && res.remainingMonths && res.remainingMonths > 0
                              ? `졸업 ${formatShortDate(res.graduationDate)}`
                              : res.spec.specStatus === 'unregistered'
                                ? '한도 미등록'
                                : '사용 종료'}
                          </div>
                        </td>
                        <td className="p-3 text-right text-[#545B56]">{formatKrw(res.spec.priceKrw)}</td>
                        <td className="p-3 text-right font-semibold text-[#1B4332]">
                          {res.remainingMonths === null
                            ? '—'
                            : res.remainingMonths <= 0
                              ? '종료'
                              : `${res.remainingMonths.toFixed(1)}개월`}
                        </td>
                        <td className="p-3 text-right font-semibold text-[#1F2421]">
                          {res.dailyCostKrw !== null ? formatKrw(res.dailyCostKrw) : '—'}
                        </td>
                        <td className="p-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {res.remainingMonths !== null && res.remainingMonths > 0 && (
                              <button
                                type="button"
                                onClick={() => onDownloadIcs(res)}
                                aria-label="졸업 30일 전 일정 추가"
                                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[#1B4332] hover:bg-[#F4EFE6] rounded cursor-pointer"
                              >
                                <CalendarPlus className="w-4 h-4" strokeWidth={1.6} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onRemoveCompare(res.item.slug)}
                              aria-label="비교함에서 삭제"
                              className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-[#9B2C2C] hover:bg-[#F8ECEC] rounded cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" strokeWidth={1.6} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : growthLogs.length === 0 ? (
            <p className="text-sm text-[#545B56] py-10 text-center">
              저장된 성장 기록이 없습니다. [성장 기록 저장]을 누르면 이 브라우저에 누적 보관됩니다.
            </p>
          ) : (
            <ul className="divide-y divide-[#E5DFD3] bg-[#FFFFFF] border border-[#E5DFD3] rounded-lg">
              {growthLogs.map((entry) => (
                <li key={entry.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0 tabular-nums">
                    <div className="text-xs text-[#545B56]">
                      {entry.recordedAt.slice(0, 10)} · {entry.sex === 'male' ? '남아' : '여아'} ·{' '}
                      {Math.round(entry.ageMonths)}개월
                    </div>
                    <div className="text-sm font-semibold text-[#1F2421] mt-0.5">
                      {entry.heightCm}cm ({entry.heightPercentile}백분위) · {entry.weightKg}kg ({entry.weightPercentile}백분위)
                    </div>
                    {(entry.heightDiffCm != null || entry.weightDiffKg != null || entry.graduationShiftMonths != null) && (
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                        {(entry.heightDiffCm != null || entry.weightDiffKg != null) && (
                          <span className="px-1.5 py-0.5 rounded bg-[#F4EFE6] text-[#1F2421] font-medium">
                            직전 대비 키 {(entry.heightDiffCm ?? 0) >= 0 ? `+${entry.heightDiffCm ?? 0}` : entry.heightDiffCm}cm ·
                            몸무게 {(entry.weightDiffKg ?? 0) >= 0 ? `+${entry.weightDiffKg ?? 0}` : entry.weightDiffKg}kg
                          </span>
                        )}
                        {entry.graduationShiftMonths != null && entry.graduationShiftMonths !== 0 && (
                          <span
                            className={`px-1.5 py-0.5 rounded font-semibold ${
                              entry.graduationShiftMonths < 0
                                ? 'bg-[#FAF0EC] text-[#C83E2B]'
                                : 'bg-[#EBF3EE] text-[#1B4332]'
                            }`}
                          >
                            {entry.trackedProductName ? `${entry.trackedProductName.split(' (')[0]} ` : ''}
                            예상 졸업일 {entry.graduationShiftMonths > 0 ? `+${entry.graduationShiftMonths}` : entry.graduationShiftMonths}개월 바뀌었어요
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadLog(entry)}
                      className="min-h-[38px] px-3 text-xs font-medium bg-[#F4EFE6] text-[#1B4332] hover:bg-[#E5DFD3] rounded-md cursor-pointer"
                    >
                      불러오기
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteLog(entry.id)}
                      aria-label="기록 삭제"
                      className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center text-[#9B2C2C] hover:bg-[#F8ECEC] rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.6} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
