import { useEffect, useMemo, useRef, useState } from 'react';
import { EvidencePreviewModal } from '../../components/dialogs/EvidencePreviewModal';
import { Alert } from '../../components/feedback/Alert';
import { EmptyState } from '../../components/feedback/EmptyState';
import { SkeletonTable } from '../../components/feedback/LoadingState';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { UI } from '../../constants';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type {
  AttendanceStatus,
  EvidenceSubmission,
} from '../../types/domain.types';
import {
  getAttendanceStatusLabel,
  getCurrentDateTimeText,
  getTodayIsoDate,
  isCheckInLate,
} from '../../utils/format';
import { prepareFileForPreview } from '../../utils/upload';

interface DraftRow {
  studentId: string;
  status: AttendanceStatus;
  checkInTime: string;
  note: string;
  evidenceId?: string;
}

const STATUS_OPTIONS: AttendanceStatus[] = ['present', 'late', 'absent', 'leave'];

export function TeacherAttendancePage() {
  const currentUser = useAuthStore((state) => state.currentUser);
  const classrooms = useAppStore((state) => state.classrooms);
  const students = useAppStore((state) => state.students);
  const attendanceRecords = useAppStore((state) => state.attendanceRecords);
  const evidenceSubmissions = useAppStore((state) => state.evidenceSubmissions);
  const settings = useAppStore((state) => state.settings);
  const isHydrated = useAppStore((state) => state.isHydrated);
  const saveAttendanceBatch = useAppStore((state) => state.saveAttendanceBatch);
  const submitEvidence = useAppStore((state) => state.submitEvidence);
  const showToast = useUiStore((state) => state.showToast);
  const [isSaving, setIsSaving] = useState(false);

  const assignedClassrooms = useMemo(() => {
    return classrooms.filter((c) => c.teacherId === currentUser?.id);
  }, [classrooms, currentUser]);

  const [selectedClassroomId, setSelectedClassroomId] = useState<string>(
    assignedClassrooms[0]?.id ?? ''
  );
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIsoDate());
  const [drafts, setDrafts] = useState<Record<string, DraftRow>>({});
  const [previewEvidence, setPreviewEvidence] = useState<EvidenceSubmission | null>(
    null
  );
  const [uploadTargetStudentId, setUploadTargetStudentId] = useState<string | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const classroomStudents = useMemo(
    () => students.filter((s) => s.classroomId === selectedClassroomId),
    [students, selectedClassroomId]
  );

  const isRetroactiveLocked =
    !settings.allowRetroactiveCheckIn && selectedDate < getTodayIsoDate();

  useEffect(() => {
    const nextDrafts: Record<string, DraftRow> = {};
    for (const student of classroomStudents) {
      const existing = attendanceRecords.find(
        (r) =>
          r.classroomId === selectedClassroomId &&
          r.date === selectedDate &&
          r.studentId === student.id
      );
      nextDrafts[student.id] = {
        studentId: student.id,
        status: existing?.status ?? 'present',
        checkInTime: existing?.checkInTime ?? settings.schoolStartTime,
        note: existing?.note ?? '',
        evidenceId: existing?.evidenceId,
      };
    }
    setDrafts(nextDrafts);
  }, [
    classroomStudents,
    attendanceRecords,
    selectedClassroomId,
    selectedDate,
    settings.schoolStartTime,
  ]);

  const summary = useMemo(() => {
    const rows = Object.values(drafts);
    return {
      present: rows.filter((r) => r.status === 'present').length,
      late: rows.filter((r) => r.status === 'late').length,
      absent: rows.filter((r) => r.status === 'absent').length,
      leave: rows.filter((r) => r.status === 'leave').length,
    };
  }, [drafts]);

  const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
    setDrafts((prev) => {
      const current = prev[studentId];
      if (!current) return prev;
      return {
        ...prev,
        [studentId]: {
          ...current,
          status,
          checkInTime:
            status === 'present' || status === 'late'
              ? current.checkInTime || settings.schoolStartTime
              : '',
        },
      };
    });
  };

  const handleFieldChange = (
    studentId: string,
    field: 'checkInTime' | 'note',
    value: string
  ) => {
    setDrafts((prev) => {
      const current = prev[studentId];
      if (!current) return prev;
      let nextStatus = current.status;
      if (
        field === 'checkInTime' &&
        (current.status === 'present' || current.status === 'late')
      ) {
        nextStatus = isCheckInLate(
          value,
          settings.schoolStartTime,
          settings.lateThresholdMinutes
        )
          ? 'late'
          : 'present';
      }
      return {
        ...prev,
        [studentId]: { ...current, [field]: value, status: nextStatus },
      };
    });
  };

  const handleMarkAllPresent = () => {
    setDrafts((prev) => {
      const next: Record<string, DraftRow> = {};
      for (const [id, row] of Object.entries(prev)) {
        next[id] = {
          ...row,
          status: 'present',
          checkInTime: settings.schoolStartTime,
        };
      }
      return next;
    });
  };

  const handleTriggerUpload = (studentId: string) => {
    setUploadTargetStudentId(studentId);
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    const targetStudentId = uploadTargetStudentId;
    event.target.value = '';
    if (!file || !targetStudentId) return;

    const maxBytes = settings.maxEvidenceFileSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      showToast(UI.studentSubmitEvidence.fileTooLargeError, 'error');
      return;
    }

    const isAllowed =
      file.type.startsWith('image/') || file.type === 'application/pdf';
    if (!isAllowed) {
      showToast(UI.studentSubmitEvidence.unsupportedFileError, 'error');
      return;
    }

    try {
      const processed = await prepareFileForPreview(file);
      const created = await submitEvidence({
        studentId: targetStudentId,
        classroomId: selectedClassroomId,
        targetDate: selectedDate,
        submittedAt: getCurrentDateTimeText(),
        leaveType: 'sick',
        reason: drafts[targetStudentId]?.note || UI.attendanceStatus.leave,
        fileName: processed.fileName,
        fileType: processed.fileType,
        fileSizeKb: processed.fileSizeKb,
        fileDataUrl: processed.fileDataUrl,
      });
      setDrafts((prev) => {
        const row = prev[targetStudentId];
        if (!row) return prev;
        return {
          ...prev,
          [targetStudentId]: {
            ...row,
            evidenceId: created.id,
          },
        };
      });
    } catch {
      showToast(UI.studentSubmitEvidence.unsupportedFileError, 'error');
    }
  };

  const handleSave = async () => {
    const rows = Object.values(drafts);
    if (settings.requireEvidenceForLeave) {
      const missingEvidence = rows.some(
        (r) => r.status === 'leave' && !r.evidenceId
      );
      if (missingEvidence) {
        showToast(UI.teacherAttendance.evidenceRequiredNotice, 'error');
        return;
      }
    }
    setIsSaving(true);
    try {
      await saveAttendanceBatch(selectedClassroomId, selectedDate, rows);
      showToast(UI.teacherAttendance.savedSuccess, 'success');
    } catch {
      showToast(UI.errors.boundaryMessage, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,application/pdf"
        className="hidden"
        onChange={handleFileSelected}
      />

      <Card className="p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-end gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {UI.teacherAttendance.classroomLabel}
              </label>
              <select
                value={selectedClassroomId}
                onChange={(e) => setSelectedClassroomId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                {assignedClassrooms.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {UI.teacherAttendance.dateLabel}
              </label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              onClick={handleMarkAllPresent}
              disabled={isRetroactiveLocked || classroomStudents.length === 0}
            >
              {UI.teacherAttendance.markAllPresent}
            </Button>
            <Button
              onClick={handleSave}
              isLoading={isSaving}
              loadingText={UI.loading.savingAttendance}
              disabled={isRetroactiveLocked || classroomStudents.length === 0}
            >
              {UI.teacherAttendance.saveAttendance}
            </Button>
          </div>
        </div>
      </Card>

      {isRetroactiveLocked && (
        <Alert tone="warning">{UI.teacherAttendance.retroactiveDisabledNotice}</Alert>
      )}

      <div className="grid grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="text-xs text-slate-500">{UI.teacherAttendance.summaryPresent}</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">
            {summary.present} {UI.common.peopleUnit}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">{UI.teacherAttendance.summaryLate}</div>
          <div className="mt-1 text-2xl font-bold text-amber-600">
            {summary.late} {UI.common.peopleUnit}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">{UI.teacherAttendance.summaryAbsent}</div>
          <div className="mt-1 text-2xl font-bold text-red-600">
            {summary.absent} {UI.common.peopleUnit}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">{UI.teacherAttendance.summaryLeave}</div>
          <div className="mt-1 text-2xl font-bold text-blue-700">
            {summary.leave} {UI.common.peopleUnit}
          </div>
        </Card>
      </div>

      {!isHydrated ? (
        <SkeletonTable />
      ) : (
        <Card className="overflow-hidden">
          {classroomStudents.length === 0 ? (
            <EmptyState />
          ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">{UI.teacherAttendance.colStudentCode}</th>
                <th className="px-4 py-3">{UI.teacherAttendance.colStudentName}</th>
                <th className="px-4 py-3">{UI.teacherAttendance.colStatus}</th>
                <th className="px-4 py-3">{UI.teacherAttendance.colCheckInTime}</th>
                <th className="px-4 py-3">{UI.teacherAttendance.colNote}</th>
                <th className="px-4 py-3">{UI.teacherAttendance.colEvidence}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {classroomStudents.map((student) => {
                const row = drafts[student.id];
                if (!row) return null;
                const linkedEvidence = row.evidenceId
                  ? evidenceSubmissions.find((e) => e.id === row.evidenceId)
                  : undefined;

                return (
                  <tr key={student.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-700">
                      {student.studentCode}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {student.fullName}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={row.status}
                        disabled={isRetroactiveLocked}
                        onChange={(e) =>
                          handleStatusChange(
                            student.id,
                            e.target.value as AttendanceStatus
                          )
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
                      >
                        {STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {getAttendanceStatusLabel(status)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="time"
                        value={row.checkInTime}
                        disabled={
                          isRetroactiveLocked ||
                          row.status === 'absent' ||
                          row.status === 'leave'
                        }
                        onChange={(e) =>
                          handleFieldChange(
                            student.id,
                            'checkInTime',
                            e.target.value
                          )
                        }
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 disabled:bg-slate-100"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        value={row.note}
                        disabled={isRetroactiveLocked}
                        placeholder={UI.teacherAttendance.notePlaceholder}
                        onChange={(e) =>
                          handleFieldChange(student.id, 'note', e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {linkedEvidence ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setPreviewEvidence(linkedEvidence)}
                          >
                            {UI.common.viewEvidence}
                          </Button>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={isRetroactiveLocked}
                            onClick={() => handleTriggerUpload(student.id)}
                          >
                            {UI.teacherAttendance.uploadEvidenceButton}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        </Card>
      )}

      <EvidencePreviewModal
        evidence={previewEvidence}
        title={UI.teacherEvidence.modalTitle}
        onClose={() => setPreviewEvidence(null)}
      />
    </div>
  );
}
