import type {
  AttendanceRecord,
  Classroom,
  DailySummaryRow,
  EvidenceSubmission,
  EvidenceSummaryRow,
  ReportingSnapshot,
  Student,
  StudentAttendanceReportRow,
} from '../types/domain.types';

const VALID_ATTENDANCE_STATUSES = new Set([
  'present',
  'late',
  'absent',
  'leave',
]);

export interface ReportingFilterOptions {
  startDate?: string;
  endDate?: string;
  classroomId?: string;
}

export function buildReportingSnapshot(
  classrooms: Classroom[],
  students: Student[],
  attendanceRecords: AttendanceRecord[],
  evidenceSubmissions: EvidenceSubmission[],
  timestampIso: string
): ReportingSnapshot {
  const classroomMap = new Map(classrooms.map((c) => [c.id, c]));
  const studentMap = new Map(students.map((s) => [s.id, s]));

  // Deduplicate attendance by (date, studentId) & validate referential integrity
  const validAttendanceMap = new Map<string, AttendanceRecord>();
  let invalidCount = 0;

  for (const rec of attendanceRecords) {
    if (
      !rec.id ||
      !rec.date ||
      !classroomMap.has(rec.classroomId) ||
      !studentMap.has(rec.studentId) ||
      !VALID_ATTENDANCE_STATUSES.has(rec.status)
    ) {
      invalidCount++;
      continue;
    }
    const dedupKey = `${rec.date}__${rec.studentId}`;
    validAttendanceMap.set(dedupKey, rec);
  }
  const validAttendance = Array.from(validAttendanceMap.values());

  // Validate evidence submissions
  const validEvidenceMap = new Map<string, EvidenceSubmission>();
  for (const ev of evidenceSubmissions) {
    if (
      !ev.id ||
      !classroomMap.has(ev.classroomId) ||
      !studentMap.has(ev.studentId)
    ) {
      invalidCount++;
      continue;
    }
    validEvidenceMap.set(ev.id, ev);
  }
  const validEvidence = Array.from(validEvidenceMap.values());

  // 1. DailySummary grouped by (date, classroomId)
  const dailyGroups = new Map<string, DailySummaryRow>();
  for (const rec of validAttendance) {
    const summaryKey = `${rec.date}__${rec.classroomId}`;
    let group = dailyGroups.get(summaryKey);
    if (!group) {
      const cls = classroomMap.get(rec.classroomId)!;
      const clsStudentCount = students.filter(
        (s) => s.classroomId === rec.classroomId
      ).length;
      group = {
        summaryKey,
        date: rec.date,
        classroomId: rec.classroomId,
        classroomName: cls.name,
        totalStudents: clsStudentCount,
        presentCount: 0,
        lateCount: 0,
        absentCount: 0,
        leaveCount: 0,
        attendanceRate: 0,
        updatedAt: timestampIso,
      };
      dailyGroups.set(summaryKey, group);
    }
    if (rec.status === 'present') group.presentCount++;
    else if (rec.status === 'late') group.lateCount++;
    else if (rec.status === 'absent') group.absentCount++;
    else if (rec.status === 'leave') group.leaveCount++;
  }

  const dailySummary: DailySummaryRow[] = [];
  for (const row of dailyGroups.values()) {
    const recorded =
      row.presentCount + row.lateCount + row.absentCount + row.leaveCount;
    row.attendanceRate =
      recorded > 0
        ? Math.round(((row.presentCount + row.lateCount) / recorded) * 100)
        : 0;
    dailySummary.push(row);
  }
  dailySummary.sort((a, b) => b.date.localeCompare(a.date));

  // 2. EvidenceSummary per classroom
  const evidenceSummary: EvidenceSummaryRow[] = classrooms.map((cls) => {
    const clsEv = validEvidence.filter((e) => e.classroomId === cls.id);
    const pendingCount = clsEv.filter((e) => e.status === 'pending').length;
    const approvedCount = clsEv.filter((e) => e.status === 'approved').length;
    const rejectedCount = clsEv.filter((e) => e.status === 'rejected').length;
    const reviewed = approvedCount + rejectedCount;
    const approvalRate =
      reviewed > 0 ? Math.round((approvedCount / reviewed) * 100) : 0;
    return {
      classroomId: cls.id,
      classroomName: cls.name,
      totalSubmissions: clsEv.length,
      pendingCount,
      approvedCount,
      rejectedCount,
      approvalRate,
      updatedAt: timestampIso,
    };
  });

  // 3. StudentAttendanceReport per student
  const studentReport: StudentAttendanceReportRow[] = students.map((stu) => {
    const cls = classroomMap.get(stu.classroomId);
    const stuAtt = validAttendance.filter((a) => a.studentId === stu.id);
    const presentCount = stuAtt.filter((a) => a.status === 'present').length;
    const lateCount = stuAtt.filter((a) => a.status === 'late').length;
    const absentCount = stuAtt.filter((a) => a.status === 'absent').length;
    const leaveCount = stuAtt.filter((a) => a.status === 'leave').length;
    const totalRecorded = stuAtt.length;
    const attendanceRate =
      totalRecorded > 0
        ? Math.round(((presentCount + lateCount) / totalRecorded) * 100)
        : 0;
    const evidenceCount = validEvidence.filter(
      (e) => e.studentId === stu.id
    ).length;

    return {
      studentId: stu.id,
      studentCode: stu.studentCode,
      studentName: stu.fullName,
      classroomId: stu.classroomId,
      classroomName: cls?.name ?? '',
      totalRecorded,
      presentCount,
      lateCount,
      absentCount,
      leaveCount,
      attendanceRate,
      evidenceCount,
      updatedAt: timestampIso,
    };
  });

  // 4. Reconciliation verification
  const targetAttendanceTotal = dailySummary.reduce(
    (sum, r) =>
      sum + r.presentCount + r.lateCount + r.absentCount + r.leaveCount,
    0
  );
  const reconciled = targetAttendanceTotal === validAttendance.length;

  return {
    dailySummary,
    evidenceSummary,
    studentReport,
    checkpoint: {
      jobId: 'sync-reporting-main',
      mode: 'INCREMENTAL',
      lastSyncAt: timestampIso,
      sourceRecordCount: validAttendance.length + validEvidence.length,
      targetRecordCount:
        targetAttendanceTotal +
        evidenceSummary.reduce((s, e) => s + e.totalSubmissions, 0),
      reconciled,
      invalidRecordCount: invalidCount,
      status: reconciled ? 'SUCCESS' : 'MISMATCH',
      errorMessage: '',
    },
  };
}

export function filterDailySummary(
  rows: DailySummaryRow[],
  filters: ReportingFilterOptions
): DailySummaryRow[] {
  return rows.filter((row) => {
    if (filters.classroomId && row.classroomId !== filters.classroomId) {
      return false;
    }
    if (filters.startDate && row.date < filters.startDate) {
      return false;
    }
    if (filters.endDate && row.date > filters.endDate) {
      return false;
    }
    return true;
  });
}

export function filterStudentReport(
  rows: StudentAttendanceReportRow[],
  classroomId?: string
): StudentAttendanceReportRow[] {
  if (!classroomId) return rows;
  return rows.filter((r) => r.classroomId === classroomId);
}
