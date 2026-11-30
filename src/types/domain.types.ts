export type UserRole = 'teacher' | 'student' | 'admin';

export type AccountStatus = 'active' | 'inactive';

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'leave';

export type EvidenceStatus = 'pending' | 'approved' | 'rejected';

export type LeaveType = 'sick' | 'personal' | 'activity' | 'lateReason';

export interface SystemSettings {
  systemOwner: string;
  academicYear: string;
  semester: string;
  schoolStartTime: string;
  lateThresholdMinutes: number;
  maxEvidenceFileSizeMb: number;
  requireEvidenceForLeave: boolean;
  allowRetroactiveCheckIn: boolean;
}

export interface UserAccount {
  id: string;
  username: string;
  password: string;
  fullName: string;
  role: UserRole;
  status: AccountStatus;
  createdAt: string;
  mustSetPassword: boolean;
  isPrimaryAccount: boolean;
  avatarKey: string;
  avatarUrl?: string;
}

export interface Classroom {
  id: string;
  name: string;
  gradeLevel: string;
  teacherId: string;
}

export interface Student {
  id: string;
  userId?: string;
  studentCode: string;
  fullName: string;
  classroomId: string;
  guardianPhone: string;
  avatarKey: string;
  avatarUrl?: string;
}

export interface AttendanceRecord {
  id: string;
  date: string;
  classroomId: string;
  studentId: string;
  status: AttendanceStatus;
  checkInTime: string;
  note: string;
  evidenceId?: string;
}

export interface EvidenceSubmission {
  id: string;
  studentId: string;
  classroomId: string;
  targetDate: string;
  submittedAt: string;
  leaveType: LeaveType;
  reason: string;
  fileName: string;
  fileType: string;
  fileSizeKb: number;
  fileDataUrl: string;
  imageKey?: string;
  status: EvidenceStatus;
  teacherNote: string;
}

export interface DailySummaryRow {
  summaryKey: string;
  date: string;
  classroomId: string;
  classroomName: string;
  totalStudents: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  leaveCount: number;
  attendanceRate: number;
  updatedAt: string;
}

export interface EvidenceSummaryRow {
  classroomId: string;
  classroomName: string;
  totalSubmissions: number;
  pendingCount: number;
  approvedCount: number;
  rejectedCount: number;
  approvalRate: number;
  updatedAt: string;
}

export interface StudentAttendanceReportRow {
  studentId: string;
  studentCode: string;
  studentName: string;
  classroomId: string;
  classroomName: string;
  totalRecorded: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  leaveCount: number;
  attendanceRate: number;
  evidenceCount: number;
  updatedAt: string;
}

export interface SyncCheckpointInfo {
  jobId: string;
  mode: string;
  lastSyncAt: string;
  sourceRecordCount: number;
  targetRecordCount: number;
  reconciled: boolean;
  invalidRecordCount: number;
  status: string;
  errorMessage: string;
}

export interface ReportingSnapshot {
  dailySummary: DailySummaryRow[];
  evidenceSummary: EvidenceSummaryRow[];
  studentReport: StudentAttendanceReportRow[];
  checkpoint: SyncCheckpointInfo;
}
