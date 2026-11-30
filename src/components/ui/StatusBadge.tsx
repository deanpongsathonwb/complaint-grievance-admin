import type { AttendanceStatus, EvidenceStatus } from '../../types/domain.types';
import { getAttendanceStatusLabel, getEvidenceStatusLabel } from '../../utils/format';
import { Badge, type BadgeTone } from './Badge';

const ATTENDANCE_TONES: Record<AttendanceStatus, BadgeTone> = {
  present: 'success',
  late: 'warning',
  absent: 'danger',
  leave: 'info',
};

const EVIDENCE_TONES: Record<EvidenceStatus, BadgeTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
};

export function AttendanceStatusBadge({ status }: { status: AttendanceStatus }) {
  return (
    <Badge tone={ATTENDANCE_TONES[status]}>
      {getAttendanceStatusLabel(status)}
    </Badge>
  );
}

export function EvidenceStatusBadge({ status }: { status: EvidenceStatus }) {
  return (
    <Badge tone={EVIDENCE_TONES[status]}>
      {getEvidenceStatusLabel(status)}
    </Badge>
  );
}
