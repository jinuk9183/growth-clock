// 역할: Canvas 2D로 1080×1350 세로형 졸업 결과 공유 카드를 직접 그리고 PNG 저장·Web Share API 공유를 지원하는 모달 컴포넌트
import { useEffect, useRef, useState } from 'react';
import { Download, Share2, X } from 'lucide-react';
import { estimatePercentile, formatKrw, formatShortDate } from '../lib/growth';
import type { ChildProfile, KdcaGrowthDataset, ProductGraduationResult } from '../types';

interface GraduationShareCardProps {
  open: boolean;
  onClose: () => void;
  result: ProductGraduationResult | null;
  child: ChildProfile;
  kdca: KdcaGrowthDataset;
  measurementWeekLabel: string;
  onNotify: (msg: string) => void;
}

function wrapKoreanText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current) lines.push(current);

  // Hard wrap single very long line if needed
  if (lines.length === 1 && ctx.measureText(lines[0]).width > maxWidth) {
    let part = '';
    const chars = Array.from(lines[0]);
    const split: string[] = [];
    for (const ch of chars) {
      if (ctx.measureText(part + ch).width > maxWidth) {
        split.push(part);
        part = ch;
        if (split.length === maxLines - 1) break;
      } else {
        part += ch;
      }
    }
    if (part) split.push(part);
    return split.slice(0, maxLines);
  }

  return lines.slice(0, maxLines);
}

function drawShareCardCanvas(
  canvas: HTMLCanvasElement,
  result: ProductGraduationResult,
  child: ChildProfile,
  kdca: KdcaGrowthDataset,
  measurementWeekLabel: string
) {
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isRegistered = result.spec.specStatus === 'registered';
  const isExpired = result.status === 'expired';
  const isSoon = result.status === 'soon';
  const childDisplayName = child.name?.trim() || '우리 아이';
  const sexLabel = child.sex === 'male' ? '남아' : '여아';
  const fontFamily = "'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif";

  const hPct = Math.round(estimatePercentile(kdca.heightCm[child.sex], child.ageMonths, child.heightCm));
  const wPct = Math.round(estimatePercentile(kdca.weightKg[child.sex], child.ageMonths, child.weightKg));
  const activePct = result.limitingFactor === 'weight' ? wPct : hPct;

  // 1) Ivory outer background (#FBF8F3)
  ctx.fillStyle = '#FBF8F3';
  ctx.fillRect(0, 0, W, H);

  // Subtle vertical ruler margin lines on left paper edge
  ctx.strokeStyle = '#E5DFD3';
  ctx.lineWidth = 2;
  for (let y = 84; y <= H - 84; y += 22) {
    const isMajor = (y - 84) % 110 === 0;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(isMajor ? 28 : 16, y);
    ctx.stroke();
  }

  // 2) Inner crisp paper sheet (#FFFFFF, flat hairline border, no shadows or glass)
  const pad = 64;
  const cardX = pad;
  const cardY = pad;
  const cardW = W - pad * 2;
  const cardH = H - pad * 2;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = '#D2C9B8';
  ctx.lineWidth = 2;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  // Top paper-ruler ticks along card top edge
  for (let x = cardX + 24; x <= cardX + cardW - 24; x += 18) {
    const major = (x - (cardX + 24)) % 90 === 0;
    ctx.strokeStyle = major ? '#8A806C' : '#C9BFA9';
    ctx.lineWidth = major ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x, cardY);
    ctx.lineTo(x, cardY + (major ? 26 : 14));
    ctx.stroke();
  }

  const innerX = cardX + 76;
  const innerW = cardW - 152;

  // (a) Brand wordmark
  ctx.fillStyle = '#1B4332';
  ctx.font = `700 34px ${fontFamily}`;
  ctx.textBaseline = 'top';
  ctx.fillText('몇 달 더 쓰나요?', innerX, cardY + 76);

  ctx.fillStyle = '#6E746F';
  ctx.font = `500 22px ${fontFamily}`;
  ctx.fillText('아이 성장 졸업 시계', innerX, cardY + 124);

  // Hairline divider
  ctx.strokeStyle = '#E5DFD3';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, cardY + 178);
  ctx.lineTo(innerX + innerW, cardY + 178);
  ctx.stroke();

  // (b) Child name + profile line
  ctx.fillStyle = '#1B4332';
  ctx.font = `700 30px ${fontFamily}`;
  ctx.fillText(`${childDisplayName}의 졸업 기록`, innerX, cardY + 220);

  ctx.fillStyle = '#545B56';
  ctx.font = `500 24px ${fontFamily}`;
  ctx.fillText(
    `${sexLabel} ${Math.round(child.ageMonths)}개월 · ${child.heightCm}cm · ${child.weightKg}kg`,
    innerX,
    cardY + 266
  );

  // (c) Product brand & name
  ctx.fillStyle = '#6E746F';
  ctx.font = `600 24px ${fontFamily}`;
  ctx.fillText(
    result.item.rank !== null
      ? `${result.spec.brand} · GenRank AI #${result.item.rank}`
      : result.spec.brand || 'KS K 0051 표준',
    innerX,
    cardY + 356
  );

  ctx.fillStyle = '#1F2421';
  ctx.font = `700 46px ${fontFamily}`;
  const titleLines = wrapKoreanText(ctx, result.spec.name, innerW, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, innerX, cardY + 398 + idx * 58);
  });

  // (d) Massive Graduation Headline
  const verdictY = cardY + 558;
  const accentColor = !isRegistered
    ? '#545B56'
    : isExpired
      ? '#9B2C2C'
      : isSoon
        ? '#C85A32'
        : '#1B4332';

  const bigHeadline = !isRegistered
    ? '공식 한도 미등록'
    : isExpired
      ? '사용 한도 도달'
      : result.graduationDate
        ? `${formatShortDate(result.graduationDate)} 졸업`
        : '계산 확인 필요';

  // Soft paper band behind primary verdict (strictly palette ivory/forest tint)
  ctx.fillStyle = isExpired ? '#F8ECEC' : '#FBF8F3';
  ctx.fillRect(innerX - 24, verdictY - 26, innerW + 48, 250);
  ctx.strokeStyle = isExpired ? '#E4C2C2' : '#E5DFD3';
  ctx.lineWidth = 2;
  ctx.strokeRect(innerX - 24, verdictY - 26, innerW + 48, 250);

  ctx.fillStyle = '#545B56';
  ctx.font = `600 24px ${fontFamily}`;
  ctx.fillText('예상 졸업 시점', innerX + 8, verdictY + 10);

  ctx.fillStyle = accentColor;
  ctx.font = `700 78px ${fontFamily}`;
  ctx.fillText(bigHeadline, innerX + 8, verdictY + 54);

  // (e) Remaining months & daily cost line
  const remPart = !isRegistered
    ? '남은 기간 미등록'
    : isExpired
      ? '이미 한도 초과'
      : result.remainingMonths !== null
        ? `남은 ${Math.round(result.remainingMonths)}개월`
        : '남은 기간 미등록';

  const costPart =
    result.dailyCostKrw !== null
      ? `하루 ${formatKrw(result.dailyCostKrw)}`
      : result.spec.categoryKey === 'products-baby-clothing'
        ? '표준 호수 기준'
        : '하루 비용 미등록';

  ctx.fillStyle = '#1F2421';
  ctx.font = `600 34px ${fontFamily}`;
  ctx.fillText(`${remPart} · ${costPart}`, innerX + 8, verdictY + 158);

  // Signature horizontal ruler graphic
  const rulerY = cardY + 868;
  const rulerW = innerW;
  ctx.strokeStyle = '#C9BFA9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, rulerY);
  ctx.lineTo(innerX + rulerW, rulerY);
  ctx.stroke();

  const totalTicks = 40;
  let ratio = 0.65;
  if (result.limitingFactor === 'height' && result.spec.maxHeightCm) {
    ratio = Math.max(0.08, Math.min(1, child.heightCm / result.spec.maxHeightCm));
  } else if (result.limitingFactor === 'weight' && result.spec.maxWeightKg) {
    ratio = Math.max(0.08, Math.min(1, child.weightKg / result.spec.maxWeightKg));
  } else if (result.limitingFactor === 'age' && result.spec.maxMonths) {
    ratio = Math.max(0.08, Math.min(1, child.ageMonths / result.spec.maxMonths));
  } else if (!isRegistered) {
    ratio = 0;
  }

  for (let i = 0; i <= totalTicks; i++) {
    const x = innerX + (rulerW * i) / totalTicks;
    const major = i % 5 === 0;
    ctx.strokeStyle = major ? '#8A806C' : '#C9BFA9';
    ctx.lineWidth = major ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(x, rulerY);
    ctx.lineTo(x, rulerY + (major ? 22 : 11));
    ctx.stroke();
  }

  if (ratio > 0) {
    ctx.fillStyle = accentColor;
    ctx.fillRect(innerX, rulerY - 12, rulerW * ratio, 12);
    ctx.beginPath();
    ctx.arc(innerX + rulerW * ratio, rulerY - 6, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#545B56';
  ctx.font = `500 22px ${fontFamily}`;
  ctx.fillText(
    isRegistered
      ? result.limitingFactor === 'height' && result.spec.maxHeightCm
        ? `현재 ${child.heightCm}cm → 한도 ${result.spec.maxHeightCm}cm`
        : result.limitingFactor === 'weight' && result.spec.maxWeightKg
          ? `현재 ${child.weightKg}kg → 한도 ${result.spec.maxWeightKg}kg`
          : `현재 ${Math.round(child.ageMonths)}개월 → 한도 ${result.spec.maxMonths ?? '미등록'}개월`
      : '제조사 공식 사용 한도 미등록',
    innerX,
    rulerY + 38
  );

  // (f) Basis description line
  const limitSummary = isRegistered
    ? result.limitingDetail.replace(' 먼저 도달', '').replace(' 기준 도달', '')
    : '공식 한도 미등록';
  ctx.fillStyle = '#1F2421';
  ctx.font = `600 25px ${fontFamily}`;
  ctx.fillText('계산 기준', innerX, cardY + 986);

  ctx.fillStyle = '#545B56';
  ctx.font = `500 24px ${fontFamily}`;
  ctx.fillText(
    `질병관리청 2017 성장도표 ${activePct}백분위 · ${limitSummary}`,
    innerX,
    cardY + 1026
  );

  // (g) Dashed footer line + URL + measurement week
  const footerY = cardY + cardH - 118;
  ctx.save();
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = '#C9BFA9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, footerY);
  ctx.lineTo(innerX + innerW, footerY);
  ctx.stroke();
  ctx.restore();

  const weekOnly = measurementWeekLabel.match(/\d{4}-W\d{1,2}|\d{4}-\d{2}-\d{2}/)?.[0] || measurementWeekLabel;

  ctx.fillStyle = '#1B4332';
  ctx.font = `700 24px ${fontFamily}`;
  ctx.fillText('growth-clock-xivw.vercel.app', innerX, footerY + 36);

  ctx.fillStyle = '#6E746F';
  ctx.font = `500 22px ${fontFamily}`;
  const rightText = `측정 주 ${weekOnly}`;
  const rightW = ctx.measureText(rightText).width;
  ctx.fillText(rightText, innerX + innerW - rightW, footerY + 38);
}

export function GraduationShareCard({
  open,
  onClose,
  result,
  child,
  kdca,
  measurementWeekLabel,
  onNotify,
}: GraduationShareCardProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !result || !canvasRef.current) return;
    drawShareCardCanvas(canvasRef.current, result, child, kdca, measurementWeekLabel);
  }, [open, result, child, kdca, measurementWeekLabel]);

  if (!open || !result) return null;

  const getPngBlob = async (): Promise<Blob | null> => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
  };

  const triggerDownload = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `graduation-card-${result.item.slug}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownload = async () => {
    setBusy(true);
    try {
      const blob = await getPngBlob();
      if (!blob) {
        onNotify('이미지 생성에 실패했습니다.');
        return;
      }
      triggerDownload(blob);
      onNotify('졸업 카드 이미지(1080×1350 PNG)를 저장했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    setBusy(true);
    try {
      const blob = await getPngBlob();
      if (!blob) {
        onNotify('이미지 생성에 실패했습니다.');
        return;
      }
      const file = new File([blob], `graduation-card-${result.item.slug}.png`, {
        type: 'image/png',
      });
      const canShareFiles =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] });

      if (canShareFiles) {
        try {
          await navigator.share({
            title: `${result.spec.name} 졸업 카드`,
            text: `${child.name?.trim() || '우리 아이'} · ${result.spec.name} 졸업 결과`,
            files: [file],
          });
          return;
        } catch {
          // 사용자가 공유 창을 닫았거나 미지원 환경일 때 다운로드로 폴백
        }
      }

      triggerDownload(blob);
      onNotify('이 기기는 직접 파일 공유를 지원하지 않아 PNG로 저장했습니다.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="졸업 카드 미리보기"
      className="fixed inset-0 z-50 bg-[#1F2421]/60 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#FBF8F3] border border-[#D2C9B8] rounded-xl w-full max-w-sm max-h-[92vh] overflow-y-auto p-4 space-y-3.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#1F2421]">졸업 카드 미리보기</h2>
            <p className="text-[11px] text-[#545B56] tabular-nums">1080 × 1350 세로 PNG</p>
          </div>
          <button
            type="button"
            aria-label="닫기"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-[#E5DFD3] bg-[#FFFFFF] text-[#1F2421] hover:bg-[#F4EFE6] cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.8} />
          </button>
        </div>

        <div className="w-full rounded-lg overflow-hidden border border-[#E5DFD3] bg-[#FFFFFF]">
          <canvas
            ref={canvasRef}
            className="w-full h-auto block aspect-[4/5]"
            aria-label={`${child.name?.trim() || '우리 아이'}의 ${result.spec.name} 졸업 결과 공유 카드`}
          />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleDownload()}
            className="inline-flex items-center justify-center gap-1 min-h-[44px] px-2 rounded-lg bg-[#1B4332] hover:bg-[#143326] text-[#FFFFFF] text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
            <span>이미지 저장</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleShare()}
            className="inline-flex items-center justify-center gap-1 min-h-[44px] px-2 rounded-lg bg-[#FFFFFF] border border-[#D2C9B8] hover:bg-[#F4EFE6] text-[#1B4332] text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-60"
          >
            <Share2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
            <span>공유하기</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center min-h-[44px] px-2 rounded-lg bg-[#F4EFE6] hover:bg-[#EAE3D5] text-[#1F2421] text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
