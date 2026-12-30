// 역할: 첫 화면 결론 배너 바로 아래 1줄 재방문 스트립(오늘 기록 저장 · 직전 대비 변화 · D-XX 임박 배지 · .ics 알림 저장) 컴포넌트
import { BookmarkPlus, CalendarPlus, Check, History } from 'lucide-react';
import type { GrowthLogEntry, ProductGraduationResult } from '../types';

interface GrowthLogStripProps {
  logs: GrowthLogEntry[];
  onSaveLog: () => void;
  onOpenHistory: () => void;
  justSavedLog: boolean;
  selectedResult?: ProductGraduationResult | null;
  onDownloadIcs?: (result: ProductGraduationResult) => void;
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
  selectedResult = null,
  onDownloadIcs,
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

  const isRegisteredActive = Boolean(
    selectedResult &&
      selectedResult.spec.specStatus === 'registered' &&
      selectedResult.remainingMonths !== null &&
      selectedResult.remainingMonths > 0
  );
  const dDayRemaining =
    isRegisteredActive && selectedResult?.status === 'soon' && selectedResult.remainingMonths !== null
      ? Math.max(1, Math.round(selectedResult.remainingMonths * 30.4375))
      : null;

  return (
    <section
      aria-label="오늘 성장 기록 저장 및 직전 대비 변화"
      className="border-y border-[#E5DFD3] bg-[#FFFFFF]/70 rounded-xl px-3 sm:px-4 py-1.5 flex items-center justify-between gap-2 min-w-0"
    >
      <button
        type="button"
        onClick={logs.length > 0 ? onOpenHistory : onSaveLog}
        className="inline-flex items-center gap-1.5 sm:gap-2 min-h-[44px] text-left text-xs text-[#545B56] hover:text-[#1B4332] tabular-nums min-w-0 flex-1 cursor-pointer"
      >
        <History className="w-3.5 h-3.5 shrink-0 text-[#1B4332]" strokeWidth={1.7} />
        <span className="truncate leading-snug">
          {dDayRemaining !== null && (
            <span className="mr-1.5 font-bold text-[#C85A32] whitespace-nowrap tabular-nums">
              D-{dDayRemaining}
            </span>
          )}
          {hasComparison ? (
            <>
              <strong className="font-semibold text-[#1F2421] whitespace-nowrap">기록 {logs.length}건</strong>
              <span className="mx-1 text-[#C9BFA9]">·</span>
              <span className="whitespace-nowrap">{deltaParts.join(' · ')}</span>
            </>
          ) : logs.length === 1 ? (
            <>
              <strong className="font-semibold text-[#1F2421] whitespace-nowrap">기록 1건</strong>
              <span className="mx-1 text-[#C9BFA9]">·</span>
              <span>다음 저장 시 변화 비교</span>
            </>
          ) : (
            <>
              <strong className="font-semibold text-[#1F2421] whitespace-nowrap">오늘 기록</strong>
              <span className="mx-1 text-[#C9BFA9]">·</span>
              <span>키·졸업일 변화 추적</span>
            </>
          )}
        </span>
      </button>

      <div className="flex items-center gap-1.5 shrink-0">
        {isRegisteredActive && onDownloadIcs && selectedResult && (
          <button
            type="button"
            onClick={() => onDownloadIcs(selectedResult)}
            aria-label="졸업 알림 .ics 저장"
            className="hidden sm:inline-flex items-center justify-center gap-1 min-h-[44px] px-2.5 rounded-lg border border-[#D2C9B8] bg-[#FBF8F3] hover:bg-[#F4EFE6] text-xs font-medium text-[#1B4332] whitespace-nowrap cursor-pointer"
          >
            <CalendarPlus className="w-3.5 h-3.5 shrink-0" strokeWidth={1.7} />
            <span>.ics</span>
          </button>
        )}

        <button
          type="button"
          onClick={onSaveLog}
          className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors shrink-0 cursor-pointer ${
            justSavedLog
              ? 'bg-[#2D6A4F] text-[#FFFFFF]'
              : 'border border-[#D2C9B8] bg-[#FFFFFF] text-[#1B4332] hover:bg-[#F4EFE6]'
          }`}
        >
          {justSavedLog ? (
            <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
          ) : (
            <BookmarkPlus className="w-3.5 h-3.5 shrink-0" strokeWidth={1.7} />
          )}
          <span>{justSavedLog ? '저장됨' : '오늘 기록 저장'}</span>
        </button>
      </div>
    </section>
  );
}

