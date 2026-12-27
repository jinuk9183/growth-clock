import { BookmarkPlus, Check, History } from 'lucide-react';
import type { GrowthLogEntry } from '../types';

interface GrowthLogStripProps {
  logs: GrowthLogEntry[];
  onSaveLog: () => void;
  onOpenHistory: () => void;
  justSavedLog: boolean;
}

function formatSigned(val: number, unit: string): string {
  if (val === 0) return `0${unit}`;
  return `${val > 0 ? '+' : ''}${val}${unit}`;
}

export function GrowthLogStrip({
  logs,
  onSaveLog,
  onOpenHistory,
  justSavedLog,
}: GrowthLogStripProps) {
  const latest = logs[0] ?? null;
  const previous = logs[1] ?? null;
  const hasComparison = Boolean(latest && previous);

  const heightDiff =
    latest && previous
      ? (latest.heightDiffCm ?? Math.round((latest.heightCm - previous.heightCm) * 10) / 10)
      : null;
  const weightDiff =
    latest && previous
      ? (latest.weightDiffKg ?? Math.round((latest.weightKg - previous.weightKg) * 10) / 10)
      : null;
  const gradShift = latest?.graduationShiftMonths ?? null;

  return (
    <section
      aria-label="재방문 성장 기록 저장 및 직전 측정 비교"
      className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0 flex-1 space-y-1">
        {hasComparison && latest ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-[13px] text-[#1F2421] tabular-nums break-keep">
            <span className="inline-flex items-center gap-1 font-bold text-[#1B4332] whitespace-nowrap">
              <History className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
              <span>직전 대비 변화</span>
            </span>
            {heightDiff !== null && (
              <span className="px-2 py-0.5 rounded bg-[#EBF3EE] text-[#1B4332] font-semibold whitespace-nowrap">
                키 {formatSigned(heightDiff, 'cm')}
              </span>
            )}
            {weightDiff !== null && (
              <span className="px-2 py-0.5 rounded bg-[#EBF3EE] text-[#1B4332] font-semibold whitespace-nowrap">
                몸무게 {formatSigned(weightDiff, 'kg')}
              </span>
            )}
            {gradShift !== null && gradShift !== 0 && (
              <span className="px-2 py-0.5 rounded bg-[#FAF0EC] text-[#C85A32] font-semibold whitespace-nowrap">
                졸업일 {formatSigned(gradShift, '개월')}
              </span>
            )}
            <span className="text-[11px] text-[#6E746F]">
              (저장 기록 {logs.length}건 · 임박 D-XX 자동 표시)
            </span>
          </div>
        ) : (
          <p className="text-xs text-[#545B56] leading-relaxed break-keep tabular-nums">
            <strong className="font-semibold text-[#1B4332]">재방문 변화 추적:</strong>{' '}
            성장 기록 저장 시 직전 측정 대비 키(+cm)·몸무게(+kg)·졸업일(±N개월) 변화를 추적하고, 6개월 이내 졸업 임박 제품에{' '}
            <strong className="font-semibold text-[#C83E2B]">D-XX</strong> 배지를 띄웁니다.
            {logs.length === 1 ? ' (첫 기록 1건 저장됨 · 다음 측정부터 변화 표시)' : ''}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {logs.length > 0 && (
          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3 rounded-lg border border-[#D2C9B8] bg-[#FBF8F3] hover:bg-[#F4EFE6] text-xs font-medium text-[#1F2421] whitespace-nowrap cursor-pointer tabular-nums"
          >
            <History className="w-3.5 h-3.5" strokeWidth={1.7} />
            <span>기록 {logs.length}건</span>
          </button>
        )}

        <button
          type="button"
          onClick={onSaveLog}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
            justSavedLog
              ? 'bg-[#2D6A4F] text-[#FFFFFF]'
              : 'bg-[#1B4332] hover:bg-[#143326] text-[#FFFFFF]'
          }`}
        >
          {justSavedLog ? (
            <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
          ) : (
            <BookmarkPlus className="w-3.5 h-3.5" strokeWidth={1.8} />
          )}
          <span>{justSavedLog ? '저장 완료' : '오늘 기록 저장'}</span>
        </button>
      </div>
    </section>
  );
}
