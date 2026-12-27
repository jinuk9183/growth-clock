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

  const deltaParts: string[] = [];
  if (hasComparison) {
    if (heightDiff !== null) deltaParts.push(`키 ${formatSigned(heightDiff, 'cm')}`);
    if (weightDiff !== null) deltaParts.push(`몸무게 ${formatSigned(weightDiff, 'kg')}`);
    if (gradShift !== null && gradShift !== 0) {
      deltaParts.push(`졸업 ${formatSigned(gradShift, '개월')}`);
    }
  }

  return (
    <section
      aria-label="성장 기록 저장 및 직전 대비 변화"
      className="border-t border-b border-[#E5DFD3] py-2.5 px-1 flex flex-wrap items-center justify-between gap-2"
    >
      <button
        type="button"
        onClick={logs.length > 0 ? onOpenHistory : onSaveLog}
        className="inline-flex items-center gap-2 min-h-[44px] text-left text-xs text-[#545B56] hover:text-[#1B4332] tabular-nums min-w-0 cursor-pointer"
      >
        <History className="w-3.5 h-3.5 shrink-0 text-[#1B4332]" strokeWidth={1.7} />
        <span className="truncate">
          {hasComparison ? (
            <>
              <strong className="font-semibold text-[#1F2421]">기록 {logs.length}건</strong>
              <span className="mx-1.5 text-[#C9BFA9]">·</span>
              <span>{deltaParts.join(' · ')}</span>
            </>
          ) : logs.length === 1 ? (
            <>
              <strong className="font-semibold text-[#1F2421]">기록 1건</strong>
              <span className="mx-1.5 text-[#C9BFA9]">·</span>
              <span>다음 측정부터 변화 비교</span>
            </>
          ) : (
            <>
              <strong className="font-semibold text-[#1F2421]">성장 기록 0건</strong>
              <span className="mx-1.5 text-[#C9BFA9]">·</span>
              <span>저장 시 직전 대비 변화 추적</span>
            </>
          )}
        </span>
      </button>

      <button
        type="button"
        onClick={onSaveLog}
        className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors shrink-0 cursor-pointer ${
          justSavedLog
            ? 'bg-[#2D6A4F] text-[#FFFFFF]'
            : 'border border-[#D2C9B8] bg-[#FFFFFF] text-[#1B4332] hover:bg-[#F4EFE6]'
        }`}
      >
        {justSavedLog ? (
          <Check className="w-3.5 h-3.5" strokeWidth={2.2} />
        ) : (
          <BookmarkPlus className="w-3.5 h-3.5" strokeWidth={1.7} />
        )}
        <span>{justSavedLog ? '저장 완료' : '오늘 기록 저장'}</span>
      </button>
    </section>
  );
}
