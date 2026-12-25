import type { ProductGraduationResult } from '../types';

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

export function downloadGraduationIcs(result: ProductGraduationResult): boolean {
  if (!result.graduationDate || result.remainingMonths === null) {
    return false;
  }

  const reminderDate = new Date(result.graduationDate.getTime() - 30 * 24 * 60 * 60 * 1000);
  const startDate = reminderDate.getTime() > Date.now() ? reminderDate : new Date();
  const endDate = new Date(startDate.getTime() + 24 * 60 * 60 * 1000);
  const stamp = new Date();
  const uid = `${result.item.slug}-${formatIcsDate(startDate)}@baby-graduation-clock`;

  const title = `[졸업 30일 전] ${result.spec.name} 교체·당근 시점 확인`;
  const description = [
    `예상 졸업 월령: 약 ${result.graduationAgeMonths}개월 (${result.limitingDetail})`,
    `참고가: ${result.spec.priceKrw.toLocaleString('ko-KR')}원`,
    `공식 사양 확인 후 다음 단계 제품이나 중고 판매 시기를 준비하세요.`,
    `출처: 몇 달 더 쓰나요? (질병관리청 2017 성장도표 × GenRank.com)`,
  ].join('\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Baby Graduation Clock//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${formatIcsDate(stamp)}T000000Z`,
    `DTSTART;VALUE=DATE:${formatIcsDate(startDate)}`,
    `DTEND;VALUE=DATE:${formatIcsDate(endDate)}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    `URL:${result.item.genrankUrl}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT9H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(title)}`,
    'END:VALARM',
    'END:VEVENT',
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
