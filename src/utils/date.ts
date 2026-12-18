import ui from '../constants/ui.json';

const BANGKOK_TZ = 'Asia/Bangkok';

export function formatThaiDate(isoString: string | null | undefined): string {
  if (!isoString) return ui.common.labels.none;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return ui.common.labels.none;

  return new Intl.DateTimeFormat('th-TH', {
    timeZone: BANGKOK_TZ,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatThaiDateTime(isoString: string | null | undefined): string {
  if (!isoString) return ui.common.labels.none;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return ui.common.labels.none;

  return new Intl.DateTimeFormat('th-TH', {
    timeZone: BANGKOK_TZ,
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getBangkokYearMonth(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BANGKOK_TZ,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(date);
  const year = Number(parts.find((p) => p.type === 'year')?.value ?? 0) + 543;
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  return `${month}/${year}`;
}

export function isOverdue(dueDateIso: string | null, status: string): boolean {
  if (!dueDateIso) return false;
  if (status === 'completed' || status === 'rejected' || status === 'closed') return false;
  return new Date(dueDateIso).getTime() < Date.now();
}

export function getDiffDays(startIso: string, endIso: string): number {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.max(0, Math.round((end - start) / 86400000));
}
