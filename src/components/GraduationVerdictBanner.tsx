import { ArrowUpRight } from 'lucide-react';
import { formatKrw, formatShortDate } from '../lib/growth';
import { resolveGenRankUrl } from '../lib/genrankLinks';
import type { ProductGraduationResult } from '../types';

interface GraduationVerdictBannerProps {
  result: ProductGraduationResult | null;
  productOptions: ProductGraduationResult[];
  onSelectProduct: (slug: string) => void;
  measurementWeekLabel: string;
  categoryGenrankUrl: string;
}

export function GraduationVerdictBanner({
  result,
  productOptions,
  onSelectProduct,
  measurementWeekLabel,
  categoryGenrankUrl,
}: GraduationVerdictBannerProps) {
  if (!result) return null;

  const isRegistered = result.spec.specStatus === 'registered';
  const isExpired = result.status === 'expired';
  const isSoon = result.status === 'soon';

  const dateText =
    result.graduationDate && result.remainingMonths !== null && result.remainingMonths > 0
      ? `${formatShortDate(result.graduationDate)}까지`
      : null;

  const headlineColor = isExpired
    ? 'text-[#9B2C2C]'
    : isSoon
      ? 'text-[#C85A32]'
      : isRegistered
        ? 'text-[#1B4332]'
        : 'text-[#545B56]';

  const borderColor = isExpired
    ? 'border-[#E4C2C2]'
    : isSoon
      ? 'border-[#E5B8A5]'
      : 'border-[#1B4332]/30';

  const bgColor = isExpired
    ? 'bg-[#F8ECEC]'
    : isSoon
      ? 'bg-[#FAF0EC]'
      : 'bg-[#EBF3EE]';

  const isClothingSize = result.spec.categoryKey === 'products-baby-clothing';

  const verdictLine = !isRegistered
    ? `${result.spec.name} · 공식 한도 미등록`
    : isExpired
      ? `${result.spec.name} · ${isClothingSize ? '이미 졸업 (윗 호수 권장)' : '이미 사용 한도 초과'}`
      : `${result.spec.name} · ${dateText ?? '확인 중'} (딱 ${result.remainingMonths?.toFixed(1)}개월 남음)`;

  return (
    <section
      id="graduation-verdict-anchor"
      aria-label="선택 제품 한눈에 보기 졸업 결론"
      className={`scroll-mt-16 rounded-xl border ${borderColor} ${bgColor} px-4 py-3 sm:px-5 sm:py-3.5`}
    >
      {/* Top row: Quick product selector + label */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between mb-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs font-medium text-[#545B56]">
            {isClothingSize ? '선택 표준 호수 졸업 결론' : '선택 제품 졸업 결론'}
          </p>
          {isRegistered && result.remainingMonths !== null && result.remainingMonths > 0 && result.remainingMonths <= 6 && (
            <span className="inline-flex items-center px-2 py-0.5 rounded bg-[#FFFFFF] border border-[#E5B8A5] text-[11px] font-bold text-[#C83E2B] tabular-nums whitespace-nowrap">
              졸업 임박 D-{Math.max(1, Math.round(result.remainingMonths * 30.4375))}
            </span>
          )}
        </div>

        {productOptions.length > 0 && (
          <div className="flex items-center gap-2 min-w-0 w-full sm:w-auto">
            <label htmlFor="quick-product-select" className="text-xs text-[#545B56] whitespace-nowrap shrink-0">
              {isClothingSize ? '표준 호수' : '제품 선택'}
            </label>
            <select
              id="quick-product-select"
              value={result.item.slug}
              onChange={(e) => onSelectProduct(e.target.value)}
              className="min-h-[44px] min-w-0 flex-1 sm:flex-none max-w-full sm:max-w-[280px] px-2.5 bg-[#FFFFFF] border border-[#D2C9B8] rounded-lg text-xs sm:text-sm font-medium text-[#1F2421] truncate cursor-pointer"
            >
              {productOptions.map((opt) => (
                <option key={opt.item.slug} value={opt.item.slug}>
                  {isClothingSize
                    ? opt.spec.name
                    : opt.item.rank !== null
                      ? `${opt.spec.name} (AI #${opt.item.rank})`
                      : `${opt.spec.name} (공식 스펙 비교)`}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <h2
        className={`text-lg sm:text-[22px] font-bold tracking-tight leading-snug break-keep tabular-nums ${headlineColor}`}
      >
        {verdictLine}
      </h2>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs font-medium tabular-nums">
        <span className="inline-flex items-center min-h-[36px] px-2.5 py-1.5 rounded-md bg-[#FFFFFF] border border-[#E5DFD3] text-[#1F2421]">
          종료 사유: {result.limitingDetail}
        </span>

        {isClothingSize ? (
          <>
            <span className="inline-flex items-center min-h-[36px] px-2.5 py-1.5 rounded-md bg-[#FFFFFF] border border-[#E5DFD3] text-[#1F2421]">
              기준: KS K 0051 (신장 ±5cm · 체중 참고)
            </span>
            <a
              href={resolveGenRankUrl(result.spec.categoryKey, categoryGenrankUrl)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 min-h-[44px] px-2.5 py-1.5 rounded-md bg-[#FFFFFF] border border-[#E5DFD3] text-[#1B4332] hover:underline break-keep"
            >
              <span>GenRank 의류 출처 ({measurementWeekLabel})</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
            </a>
          </>
        ) : (
          <>
            <span className="inline-flex items-center min-h-[36px] px-2.5 py-1.5 rounded-md bg-[#FFFFFF] border border-[#E5DFD3] text-[#1F2421]">
              {result.dailyCostKrw !== null
                ? `하루 ${formatKrw(result.dailyCostKrw)}`
                : '하루 비용 산출 불가'}
            </span>

            {result.item.rank !== null ? (
              <a
                href={resolveGenRankUrl(result.spec.categoryKey, result.item.genrankUrl || categoryGenrankUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 min-h-[44px] px-2.5 py-1.5 rounded-md bg-[#FFFFFF] border border-[#E5DFD3] text-[#1B4332] hover:underline"
              >
                <span>
                  AI #{result.item.rank}
                  {result.item.aiScore > 0 ? ` (${result.item.aiScore.toFixed(1)}점)` : ''} · GenRank 출처 ({measurementWeekLabel})
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
              </a>
            ) : (
              <a
                href={resolveGenRankUrl(result.spec.categoryKey, categoryGenrankUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 min-h-[44px] px-2.5 py-1.5 rounded-md bg-[#FFFFFF] border border-[#E5DFD3] text-[#545B56] hover:text-[#1B4332] hover:underline"
              >
                <span>AI 미집계 · GenRank 카테고리 ({measurementWeekLabel})</span>
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} />
              </a>
            )}
          </>
        )}
      </div>
    </section>
  );
}
