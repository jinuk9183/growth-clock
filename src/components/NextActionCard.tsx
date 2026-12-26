import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarPlus,
  Check,
  Copy,
  Link2,
  Share2,
} from 'lucide-react';
import { formatKrw, formatShortDate } from '../lib/growth';
import { buildShareUrl, copyTextSafely } from '../lib/shareUrl';
import type { ChildProfile, ProductGraduationResult } from '../types';

interface NextActionCardProps {
  result: ProductGraduationResult | null;
  allCategoryProducts: ProductGraduationResult[];
  child: ChildProfile;
  categorySlug: string;
  onSelectProduct: (slug: string) => void;
  onDownloadIcs: (result: ProductGraduationResult) => void;
  onNotify: (msg: string) => void;
}

export function NextActionCard({
  result,
  allCategoryProducts,
  child,
  categorySlug,
  onSelectProduct,
  onDownloadIcs,
  onNotify,
}: NextActionCardProps) {
  const [copiedKey, setCopiedKey] = useState<'carrot' | 'family' | 'link' | null>(null);

  if (!result) return null;

  const isRegistered = result.spec.specStatus === 'registered';
  const isClothing = categorySlug === 'products-baby-clothing';
  const hasGradDate = Boolean(
    isRegistered && result.graduationDate && result.remainingMonths !== null
  );

  // D-90 recommended sell date
  const sellDate =
    hasGradDate && result.graduationDate
      ? new Date(Math.max(Date.now(), result.graduationDate.getTime() - 90 * 24 * 60 * 60 * 1000))
      : null;

  const gradText =
    hasGradDate && result.graduationDate && result.remainingMonths !== null
      ? result.remainingMonths <= 0
        ? '이미 사용 한도 도달'
        : `${formatShortDate(result.graduationDate)}까지 (${result.remainingMonths.toFixed(1)}개월 남음)`
      : '공식 한도 미등록';

  const sellTimingText = sellDate ? formatShortDate(sellDate) : '확인 필요';
  const priceText =
    result.spec.priceKrw > 0 ? `참고 정가 ${formatKrw(result.spec.priceKrw)}` : '표준 호수 기준';

  // Auto-generated Daangn listing copy (ZERO fabricated used prices!)
  const carrotDraft = [
    `[판매] ${result.spec.name}`,
    ``,
    `• 브랜드/구분: ${result.spec.brand} · ${result.spec.subType}`,
    `• 참고 정가: ${result.spec.priceKrw > 0 ? formatKrw(result.spec.priceKrw) : '품목별 상이'} (실제 판매가는 상태 확인 후 직접 기재)`,
    `• 예상 사용 기간: ${result.remainingMonths !== null && result.remainingMonths > 0 ? `우리 아이 기준 앞으로 약 ${result.remainingMonths.toFixed(1)}개월 더 사용 가능` : '현재 한도 도달 기준'}`,
    `• 권장 정리 시점: ${sellTimingText} 전후 (졸업 약 90일 전)`,
    `• 공식 사용 한도: ${result.limitingDetail}`,
    `• 상태/구성품: (여기에 실제 사용 개월, 세탁 여부, 직거래 지역을 적어 주세요)`,
  ].join('\n');

  // Auto-generated family / hand-down summary
  const familySummary = [
    `[아이 성장 졸업 시계 요약]`,
    `• 현재 기준: ${child.sex === 'male' ? '남아' : '여아'} · ${Math.round(child.ageMonths)}개월 · ${child.heightCm}cm · ${child.weightKg}kg`,
    `• 제품: ${result.spec.name} (${priceText})`,
    `• 예상 졸업: ${gradText}`,
    `• 먼저 오는 기준: ${result.limitingDetail}`,
    result.dailyCostKrw !== null ? `• 하루당 비용: 약 ${formatKrw(result.dailyCostKrw)}/일` : null,
    result.item.rank !== null ? `• GenRank AI 순위: #${result.item.rank}${result.item.aiScore > 0 ? ` (${result.item.aiScore.toFixed(1)}점)` : ''}` : null,
    sellDate ? `• 권장 판매·물려주기 준비: ${sellTimingText} (졸업 D-90)` : null,
    `• 출처: 질병관리청 2017 성장도표 × GenRank.com`,
  ]
    .filter(Boolean)
    .join('\n');

  const shareUrl = buildShareUrl(child, categorySlug, result.item.slug);
  const searchKeyword = result.spec.name.split(' (')[0];
  const daangnUrl = `https://www.daangn.com/kr/buy-sell/?search=${encodeURIComponent(searchKeyword)}`;

  // Next-stage upgrade candidates (longer lifespan than selected product)
  const nextStageCandidates = allCategoryProducts
    .filter(
      (r) =>
        r.item.slug !== result.item.slug &&
        r.spec.specStatus === 'registered' &&
        r.remainingMonths !== null &&
        r.remainingMonths > Math.max(0, result.remainingMonths ?? 0)
    )
    .sort((a, b) => {
      if (isClothing) {
        // Pick the very next sizes up for clothing
        return (a.remainingMonths ?? 999) - (b.remainingMonths ?? 999);
      }
      // For gear, prefer AI ranked + affordable longer-lasting models
      const aDiff = (a.remainingMonths ?? 0) - Math.max(0, result.remainingMonths ?? 0);
      const bDiff = (b.remainingMonths ?? 0) - Math.max(0, result.remainingMonths ?? 0);
      if ((a.item.rank !== null) !== (b.item.rank !== null)) {
        return a.item.rank !== null ? -1 : 1;
      }
      return bDiff - aDiff;
    })
    .slice(0, 2);

  const handleCopy = async (key: 'carrot' | 'family' | 'link', text: string, okMsg: string) => {
    const ok = await copyTextSafely(text);
    if (ok) {
      setCopiedKey(key);
      onNotify(okMsg);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } else {
      onNotify('복사에 실패했습니다. 브라우저 권한을 확인해 주세요.');
    }
  };

  return (
    <section
      aria-label="졸업 뒤 바로 할 일"
      className="bg-[#FFFFFF] border border-[#E5DFD3] rounded-xl p-3.5 sm:p-5 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#EFEAE0]">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-[#1F2421] tracking-tight">
            졸업 뒤 바로 할 일
          </h2>
          <p className="text-[11px] sm:text-xs text-[#545B56] mt-0.5 tabular-nums break-keep">
            {result.spec.name} 기준
            {sellDate ? ` · 권장 정리 시점 ${sellTimingText} (졸업 D-90)` : ''}
          </p>
        </div>

        {hasGradDate && result.remainingMonths !== null && result.remainingMonths > 0 && (
          <button
            type="button"
            onClick={() => onDownloadIcs(result)}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 text-xs font-semibold rounded-lg bg-[#1B4332] hover:bg-[#143326] text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarPlus className="w-3.5 h-3.5" strokeWidth={1.8} />
            <span>졸업일 + D-90 판매 알림 저장 (.ics)</span>
          </button>
        )}
      </div>

      {/* Action buttons row: Daangn post + Family summary + Share link */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {/* ① Daangn sell post copy */}
        <div className="min-w-0 rounded-lg border border-[#ECE7DC] bg-[#FBF8F3]/70 p-3 flex flex-col justify-between gap-2.5">
          <div>
            <p className="text-xs font-bold text-[#1F2421]">
              ① 당근 판매 글 초안 복사
            </p>
            <p className="mt-1 text-[11px] text-[#545B56] leading-relaxed break-keep">
              참고 정가·예상 사용 기간·권장 정리 시점(D-90)만 사실대로 채운 판매 글입니다. 중고 시세는 직접 확인해 적어 주세요.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void handleCopy(
                  'carrot',
                  carrotDraft,
                  '당근 판매 글 초안을 복사했습니다. 가격과 상태를 채워 올리세요.'
                )
              }
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 text-xs font-semibold rounded-md border border-[#D2C9B8] bg-[#FFFFFF] hover:bg-[#F4EFE6] text-[#1F2421] whitespace-nowrap cursor-pointer"
            >
              {copiedKey === 'carrot' ? (
                <Check className="w-3.5 h-3.5 text-[#1B4332]" strokeWidth={2} />
              ) : (
                <Copy className="w-3.5 h-3.5" strokeWidth={1.6} />
              )}
              <span>{copiedKey === 'carrot' ? '복사됨' : '판매 글 복사'}</span>
            </button>

            <a
              href={daangnUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 min-h-[38px] px-2.5 text-xs font-medium text-[#1B4332] hover:underline whitespace-nowrap"
            >
              <span>당근 검색 열기</span>
              <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.6} />
            </a>
          </div>
        </div>

        {/* ② Family hand-down summary + URL share */}
        <div className="min-w-0 rounded-lg border border-[#ECE7DC] bg-[#FBF8F3]/70 p-3 flex flex-col justify-between gap-2.5">
          <div>
            <p className="text-xs font-bold text-[#1F2421]">
              ② 물려주기 / 가족 공유 요약
            </p>
            <p className="mt-1 text-[11px] text-[#545B56] leading-relaxed break-keep">
              우리 아이 키·몸무게 기준과 남은 개월을 한 문단으로 복사하거나, 현재 조건이 담긴 링크로 배우자·가족에게 보내세요.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void handleCopy(
                  'family',
                  familySummary,
                  '가족 공유·물려주기 요약 문구를 복사했습니다.'
                )
              }
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 text-xs font-semibold rounded-md border border-[#D2C9B8] bg-[#FFFFFF] hover:bg-[#F4EFE6] text-[#1F2421] whitespace-nowrap cursor-pointer"
            >
              {copiedKey === 'family' ? (
                <Check className="w-3.5 h-3.5 text-[#1B4332]" strokeWidth={2} />
              ) : (
                <Share2 className="w-3.5 h-3.5" strokeWidth={1.6} />
              )}
              <span>{copiedKey === 'family' ? '요약 복사됨' : '요약 복사'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                void handleCopy(
                  'link',
                  shareUrl,
                  '현재 아이 조건이 저장된 공유 링크를 복사했습니다.'
                )
              }
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 text-xs font-medium rounded-md border border-[#D2C9B8] bg-[#FFFFFF] hover:bg-[#F4EFE6] text-[#1B4332] whitespace-nowrap cursor-pointer"
            >
              {copiedKey === 'link' ? (
                <Check className="w-3.5 h-3.5" strokeWidth={2} />
              ) : (
                <Link2 className="w-3.5 h-3.5" strokeWidth={1.6} />
              )}
              <span>{copiedKey === 'link' ? '링크 복사됨' : '조건 링크 복사'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ③ Next-stage upgrade recommendations */}
      {nextStageCandidates.length > 0 && (
        <div className="pt-2.5 border-t border-[#EFEAE0] space-y-2">
          <p className="text-xs font-bold text-[#1F2421]">
            ③ 다음 단계 갈아타기 추천
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {nextStageCandidates.map((cand) => (
              <div
                key={cand.item.slug}
                className="min-w-0 rounded-lg border border-[#E5DFD3] bg-[#FBF8F3] px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(cand.item.slug)}
                    className="text-left group cursor-pointer max-w-full"
                  >
                    <div className="text-xs sm:text-sm font-semibold text-[#1F2421] group-hover:text-[#1B4332] truncate">
                      {cand.spec.name}
                    </div>
                    <div className="text-[11px] text-[#545B56] tabular-nums mt-0.5 truncate">
                      {cand.remainingMonths?.toFixed(1)}개월 사용
                      {cand.dailyCostKrw !== null ? ` · 하루 ${formatKrw(cand.dailyCostKrw)}` : ''}
                      {cand.item.rank !== null ? ` · AI #${cand.item.rank}` : ' · 공식 스펙'}
                    </div>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {cand.item.rank !== null && (
                    <a
                      href={cand.item.genrankUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`${cand.spec.name} GenRank 출처`}
                      className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded border border-[#D2C9B8] bg-[#FFFFFF] text-[#1B4332] hover:bg-[#EBF3EE]"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.7} />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectProduct(cand.item.slug)}
                    className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded bg-[#1B4332] hover:bg-[#143326] text-[#FFFFFF] text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <span>비교</span>
                    <ArrowRight className="w-3 h-3" strokeWidth={1.8} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
