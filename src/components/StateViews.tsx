// 역할: 로딩 스켈레톤, 지연 배너, 빈 검색·빈 카테고리, API 오류·스냅샷 폴백 상태 UI 컴포넌트 모음
import { AlertCircle, RefreshCw, SearchX } from 'lucide-react';

export function LoadingSkeleton() {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="데이터를 불러오는 중입니다">
      <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl p-5 space-y-3">
        <div className="h-4 w-40 bg-[#EFEAE0] rounded" />
        <div className="h-6 w-72 bg-[#EFEAE0] rounded" />
        <div className="h-52 w-full bg-[#F4EFE6] rounded-lg" />
      </div>
      <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl divide-y divide-[#EFEAE0]">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="p-5 flex items-center justify-between gap-4">
            <div className="space-y-2 flex-1">
              <div className="h-3 w-32 bg-[#EFEAE0] rounded" />
              <div className="h-5 w-52 bg-[#EFEAE0] rounded" />
              <div className="h-2 w-64 bg-[#F4EFE6] rounded" />
            </div>
            <div className="space-y-2 w-28">
              <div className="h-5 w-20 bg-[#EFEAE0] rounded ml-auto" />
              <div className="h-4 w-16 bg-[#F4EFE6] rounded ml-auto" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface EmptySearchStateProps {
  query: string;
  onReset: () => void;
  otherCategories?: Array<{ slug: string; label: string }>;
  onSelectCategory?: (slug: string) => void;
}

export function EmptySearchState({
  query,
  onReset,
  otherCategories = [],
  onSelectCategory,
}: EmptySearchStateProps) {
  return (
    <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl p-6 sm:p-8 text-center">
      <div className="w-11 h-11 mx-auto rounded-full bg-[#F4EFE6] flex items-center justify-center text-[#545B56] mb-3">
        <SearchX className="w-5 h-5" strokeWidth={1.6} />
      </div>
      <h3 className="text-base font-semibold text-[#1F2421] break-keep">
        “{query}” 검색 결과가 없습니다
      </h3>
      <p className="mt-1.5 text-sm text-[#545B56] break-keep">
        모델명 또는 브랜드 철자를 확인하거나 다른 카테고리 탭에서 찾아보세요.
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onReset}
          className="min-h-[44px] px-4 text-sm font-medium bg-[#1B4332] hover:bg-[#143326] text-[#FFFFFF] rounded-lg transition-colors cursor-pointer"
        >
          검색어 초기화
        </button>
        {onSelectCategory &&
          otherCategories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => onSelectCategory(cat.slug)}
              className="min-h-[44px] px-3.5 text-xs sm:text-sm font-medium bg-[#FBF8F3] border border-[#D2C9B8] text-[#1B4332] hover:bg-[#F4EFE6] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              {cat.label} 이동
            </button>
          ))}
      </div>
    </div>
  );
}

interface ApiErrorStateProps {
  message: string;
  onRetry: () => void;
  onUseSnapshot: () => void;
  onUseDefault?: () => void;
}

export function ApiErrorState({ message, onRetry, onUseSnapshot, onUseDefault }: ApiErrorStateProps) {
  return (
    <div
      role="alert"
      className="bg-[#F8ECEC] border border-[#E4C2C2] rounded-xl p-5 sm:p-6 text-center space-y-3"
    >
      <div className="w-10 h-10 mx-auto rounded-full bg-[#FFFFFF] flex items-center justify-center text-[#9B2C2C]">
        <AlertCircle className="w-5 h-5" strokeWidth={1.6} />
      </div>
      <div className="space-y-1">
        <h3 className="text-sm sm:text-base font-semibold text-[#9B2C2C] break-keep">
          GenRank.com 실시간 데이터를 불러오지 못했습니다
        </h3>
        <p className="text-xs sm:text-sm text-[#545B56] leading-[1.55] break-keep">
          {message} · 현재 화면은 <strong className="font-semibold text-[#1F2421]">저장된 주간 스냅샷으로 표시 중</strong>입니다.
          아래 버튼으로 다시 시도하거나 기본 조건으로 바로 돌아갈 수 있습니다.
        </p>
      </div>
      <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 text-xs sm:text-sm font-semibold bg-[#1B4332] text-[#FFFFFF] rounded-lg hover:bg-[#143326] whitespace-nowrap cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" strokeWidth={1.6} />
          <span>다시 불러오기</span>
        </button>
        <button
          type="button"
          onClick={onUseSnapshot}
          className="min-h-[44px] px-4 text-xs sm:text-sm font-medium bg-[#FFFFFF] border border-[#D2C9B8] text-[#1F2421] rounded-lg hover:bg-[#FBF8F3] whitespace-nowrap cursor-pointer"
        >
          스냅샷만 보기
        </button>
        {onUseDefault && (
          <button
            type="button"
            onClick={onUseDefault}
            className="min-h-[44px] px-4 text-xs sm:text-sm font-medium bg-[#FBF8F3] border border-[#D2C9B8] text-[#1B4332] rounded-lg hover:bg-[#F4EFE6] whitespace-nowrap cursor-pointer"
          >
            기본 조건으로 보기
          </button>
        )}
      </div>
    </div>
  );
}

interface SlowLoadingBannerProps {
  onUseDefault?: () => void;
}

export function SlowLoadingBanner({ onUseDefault }: SlowLoadingBannerProps) {
  return (
    <div
      role="status"
      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-lg border border-[#E5D3B3] bg-[#FEF9EC] px-3.5 py-3 text-xs sm:text-sm text-[#7C3409]"
    >
      <div className="space-y-0.5 min-w-0">
        <p className="font-semibold break-keep">응답이 지연되고 있습니다 (2초 초과)</p>
        <p className="text-xs text-[#7C3409] leading-[1.5] break-keep">
          실시간 GenRank 데이터를 기다리는 중입니다. 8초가 지나면 주간 스냅샷으로 자동 전환됩니다.
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {onUseDefault && (
          <button
            type="button"
            onClick={onUseDefault}
            className="min-h-[44px] px-3.5 rounded-lg border border-[#D9B980] bg-[#FFFFFF] text-xs font-semibold text-[#7C3409] hover:bg-[#FFFDF7] whitespace-nowrap cursor-pointer"
          >
            기본 조건으로 보기
          </button>
        )}
      </div>
    </div>
  );
}

interface FallbackSnapshotBannerProps {
  measurementWeek: string;
  reason?: string | null;
  onRetry: () => void;
}

export function FallbackSnapshotBanner({
  measurementWeek,
  reason,
  onRetry,
}: FallbackSnapshotBannerProps) {
  return (
    <div
      role="status"
      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-lg border border-[#E5B8A5] bg-[#FAF0EC] px-3.5 py-2.5 text-xs text-[#7F2F1D]"
    >
      <div className="min-w-0 break-keep leading-relaxed">
        <strong className="font-semibold">주간 스냅샷 표시 중</strong>{' '}
        <span className="tabular-nums">({measurementWeek})</span> · 실시간 API 대신 저장 데이터로 계산했습니다.
        {reason === 'rate_limited' ? ' (요청 한도 초과)' : ''}
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 rounded-md border border-[#D2C9B8] bg-[#FFFFFF] text-[#1F2421] font-semibold hover:bg-[#FBF8F3] whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.8} />
        <span>실시간 재시도</span>
      </button>
    </div>
  );
}

interface EmptyCategoryStateProps {
  onRetry: () => void;
  onUseDefault?: () => void;
  otherCategories?: Array<{ slug: string; label: string }>;
  onSelectCategory?: (slug: string) => void;
}

export function EmptyCategoryState({
  onRetry,
  onUseDefault,
  otherCategories = [],
  onSelectCategory,
}: EmptyCategoryStateProps) {
  return (
    <div className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl p-6 sm:p-8 text-center">
      <div className="w-11 h-11 mx-auto rounded-full bg-[#F4EFE6] flex items-center justify-center text-[#545B56] mb-3">
        <SearchX className="w-5 h-5" strokeWidth={1.6} />
      </div>
      <h3 className="text-base font-semibold text-[#1F2421]">
        표시할 제품 데이터가 비어 있습니다
      </h3>
      <p className="mt-1.5 text-sm text-[#545B56] leading-[1.55] break-keep">
        일시적인 응답 누락이거나 필터가 비어 있습니다. 다시 불러오거나 기본 조건으로 돌아가 확인해 주세요.
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-4 text-sm font-medium bg-[#1B4332] hover:bg-[#143326] text-[#FFFFFF] rounded-lg whitespace-nowrap cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" strokeWidth={1.6} />
          <span>다시 불러오기</span>
        </button>
        {onUseDefault && (
          <button
            type="button"
            onClick={onUseDefault}
            className="min-h-[44px] px-4 text-sm font-medium bg-[#FBF8F3] border border-[#D2C9B8] text-[#1B4332] hover:bg-[#F4EFE6] rounded-lg whitespace-nowrap cursor-pointer"
          >
            기본 조건으로 보기
          </button>
        )}
        {onSelectCategory &&
          otherCategories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => onSelectCategory(cat.slug)}
              className="min-h-[44px] px-3.5 text-xs sm:text-sm font-medium bg-[#FFFFFF] border border-[#D2C9B8] text-[#545B56] hover:bg-[#F4EFE6] rounded-lg cursor-pointer whitespace-nowrap"
            >
              {cat.label} 이동
            </button>
          ))}
      </div>
    </div>
  );
}

