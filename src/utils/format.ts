import ui from '../constants/ui.json';

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} ${ui.common.labels.bytesUnit}`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} ${ui.common.labels.kbUnit}`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} ${ui.common.labels.mbUnit}`;
}

export function normalizeIdentifier(value: string): string {
  return String(value ?? '').trim().toLowerCase();
}

export function normalizeCode(value: string): string {
  return String(value ?? '').trim().toUpperCase();
}

export function normalizePhoneNumber(value: string): string {
  return String(value ?? '').replace(/[\s-]/g, '');
}

export function normalizeText(value: string): string {
  return String(value ?? '').trim();
}

export function formatPhoneDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 9) {
    return `${digits.slice(0, 2)}-${digits.slice(2, 5)}-${digits.slice(5)}`;
  }
  return phone || ui.common.labels.none;
}
