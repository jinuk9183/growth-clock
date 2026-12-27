import type { ProductGraduationResult } from '../types';
import { resolveGenRankUrl } from './genrankLinks';

function formatIcsDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function escapeIcsText(text: string): string {
  return text
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replaceAll('\n', '\\n');
}

function buildEventBlock(params: {
  uid: string;
  stamp: Date;
  startDate: Date;
  title: string;
  description: string;
  url: string;
}): string[] {
  const endDate = new Date(params.startDate.getTime() + 24 * 60 * 60 * 1000);
  return [
    'BEGIN:VEVENT',
    `UID:${params.uid}`,
    `DTSTAMP:${formatIcsDate(params.stamp)}T000000Z`,
    `DTSTART;VALUE=DATE:${formatIcsDate(params.startDate)}`,
    `DTEND;VALUE=DATE:${formatIcsDate(endDate)}`,
    `SUMMARY:${escapeIcsText(params.title)}`,
    `DESCRIPTION:${escapeIcsText(params.description)}`,
    `URL:${params.url}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT9H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(params.title)}`,
    'END:VALARM',
    'END:VEVENT',
  ];
}

/**
 * Downloads an .ics calendar file containing 2 alerts:
 * 1) Graduation D-90 sell/hand-down preparation timing
 * 2) Graduation D-Day transition reminder
 */
export function downloadGraduationIcs(result: ProductGraduationResult): boolean {
  if (!result.graduationDate || result.remainingMonths === null) {
    return false;
  }

  const nowMs = Date.now();
  const stamp = new Date();
  const gradDate =
    result.graduationDate.getTime() > nowMs ? result.graduationDate : new Date(nowMs);
  const sellRaw = new Date(result.graduationDate.getTime() - 90 * 24 * 60 * 60 * 1000);
  const sellDate = sellRaw.getTime() > nowMs ? sellRaw : new Date(nowMs);

  const safeUrl = resolveGenRankUrl(result.spec.categoryKey, result.item.genrankUrl);

  const priceLine =
    result.spec.priceKrw > 0
      ? `참고 정가: ${result.spec.priceKrw.toLocaleString('ko-KR')}원`
      : '기준: KS K 0051 표준 호수';

  const sellEvent = buildEventBlock({
    uid: `${result.item.slug}-d90-${formatIcsDate(sellDate)}@baby-graduation-clock`,
    stamp,
    startDate: sellDate,
    title: `[판매 타이밍 D-90] ${result.spec.name} 당근·물려주기 준비`,
    description: [
      `예상 졸업 약 90일 전입니다. 당근 판매 글 정리 또는 가족 물려주기 계획을 세워 보세요.`,
      `예상 졸업 월령: 약 ${result.graduationAgeMonths}개월 (${result.limitingDetail})`,
      priceLine,
      `출처: 몇 달 더 쓰나요? (질병관리청 2017 성장도표 × GenRank.com)`,
    ].join('\n'),
    url: safeUrl,
  });

  const gradEvent = buildEventBlock({
    uid: `${result.item.slug}-dday-${formatIcsDate(gradDate)}@baby-graduation-clock`,
    stamp,
    startDate: gradDate,
    title: `[졸업 D-Day] ${result.spec.name} 사용 종료 · 다음 단계 전환`,
    description: [
      `예상 졸업 월령: 약 ${result.graduationAgeMonths}개월 (${result.limitingDetail})`,
      priceLine,
      `실제 아이 신장·체중을 다시 재서 교체 시점을 확인하세요.`,
      `출처: 몇 달 더 쓰나요? (질병관리청 2017 성장도표 × GenRank.com)`,
    ].join('\n'),
    url: safeUrl,
  });

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Baby Graduation Clock//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...sellEvent,
    ...gradEvent,
    'END:VCALENDAR',
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `graduation-alert-${result.item.slug}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}
