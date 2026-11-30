import { UI } from '../constants';
import type {
  AttendanceStatus,
  EvidenceStatus,
  LeaveType,
  UserRole,
} from '../types/domain.types';

export function getRoleLabel(role: UserRole): string {
  return UI.roles[role];
}

export function getAttendanceStatusLabel(status: AttendanceStatus): string {
  return UI.attendanceStatus[status];
}

export function getEvidenceStatusLabel(status: EvidenceStatus): string {
  return UI.evidenceStatus[status];
}

export function getLeaveTypeLabel(leaveType: LeaveType): string {
  return UI.leaveType[leaveType];
}

export function formatTimeDisplay(time: string): string {
  if (!time) {
    return UI.common.dashPlaceholder;
  }
  return `${time} ${UI.common.timeUnit}`;
}

export function formatFileSize(sizeKb: number): string {
  const sizeMb = sizeKb / 1024;
  return `${sizeMb.toFixed(2)} ${UI.common.megabyteUnit}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getCurrentDateTimeText(): string {
  const now = new Date();
  const datePart = getTodayIsoDate();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `${datePart} ${hours}:${minutes}`;
}

export function isCheckInLate(
  checkInTime: string,
  schoolStartTime: string,
  lateThresholdMinutes: number
): boolean {
  const [inH, inM] = checkInTime.split(':').map(Number);
  const [startH, startM] = schoolStartTime.split(':').map(Number);
  if (
    Number.isNaN(inH) ||
    Number.isNaN(inM) ||
    Number.isNaN(startH) ||
    Number.isNaN(startM)
  ) {
    return false;
  }
  const inMinutes = inH * 60 + inM;
  const thresholdMinutes = startH * 60 + startM + lateThresholdMinutes;
  return inMinutes > thresholdMinutes;
}
