import { useMemo, useState } from 'react';
import { EvidencePreviewModal } from '../../components/dialogs/EvidencePreviewModal';
import { EmptyState } from '../../components/feedback/EmptyState';
import { SkeletonTable } from '../../components/feedback/LoadingState';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { AttendanceStatusBadge } from '../../components/ui/StatusBadge';
import { UI } from '../../constants';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { EvidenceSubmission } from '../../types/domain.types';
import {
  buildHistoryCsvContent,
  buildHistoryExcelBytes,
  triggerFileDownload,
} from '../../utils/export';
import {
  formatTimeDisplay,
  getAttendanceStatusLabel,
  getCurrentDateTimeText,
  getTodayIsoDate,
} from '../../utils/format';

export function TeacherHistoryPage() {
  const currentUser = useAuthStore((state) => state.currentUser);
  const classrooms = useAppStore((state) => state.classrooms);
  const students = useAppStore((state) => state.students);
  const settings = useAppStore((state) => state.settings);
  const attendanceRecords = useAppStore((state) => state.attendanceRecords);
  const evidenceSubmissions = useAppStore((state) => state.evidenceSubmissions);
  const isHydrated = useAppStore((state) => state.isHydrated);
  const showToast = useUiStore((state) => state.showToast);

  const assignedClassrooms = useMemo(() => {
    return classrooms.filter((c) => c.teacherId === currentUser?.id);
  }, [classrooms, currentUser]);

  const [classroomFilter, setClassroomFilter] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [previewEvidence, setPreviewEvidence] = useState<EvidenceSubmission | null>(
    null
  );

  const filteredRecords = useMemo(() => {
    const allowedIds = new Set(assignedClassrooms.map((c) => c.id));
    return attendanceRecords
      .filter((r) => allowedIds.has(r.classroomId))
      .filter((r) => (!classroomFilter ? true : r.classroomId === classroomFilter))
      .filter((r) => (!dateFilter ? true : r.date === dateFilter))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [attendanceRecords, assignedClassrooms, classroomFilter, dateFilter]);

  const buildExportData = () => {
    const rows = filteredRecords.map((record) => {
      const student = students.find((s) => s.id === record.studentId);
      const classroom = classrooms.find((c) => c.id === record.classroomId);
      return {
        date: record.date,
        classroomName: classroom?.name ?? UI.common.dashPlaceholder,
        studentName: student?.fullName ?? UI.common.dashPlaceholder,
        statusLabel: getAttendanceStatusLabel(record.status),
        checkInTime: formatTimeDisplay(record.checkInTime),
        note: record.note || UI.common.dashPlaceholder,
      };
    });
    const headers = {
      reportTitle: `${UI.system.name} - ${UI.teacherHistory.pageTitle}`,
      reportMeta: `${settings.systemOwner} | ${UI.common.academicYearLabel} ${settings.academicYear} ${UI.common.slashSeparator} ${UI.common.semesterLabel} ${settings.semester} | ${getCurrentDateTimeText()}`,
      totalLabel: UI.adminOverview.excelTotalLabel,
      sheetName: UI.teacherHistory.pageTitle,
      date: UI.teacherHistory.colDate,
      classroom: UI.teacherHistory.colClassroom,
      studentName: UI.teacherHistory.colStudentName,
      status: UI.teacherHistory.colStatus,
      checkInTime: UI.teacherHistory.colCheckInTime,
      note: UI.teacherHistory.colNote,
    };
    return { rows, headers };
  };

  const handleExportCsv = () => {
    const { rows, headers } = buildExportData();
    triggerFileDownload(
      buildHistoryCsvContent(rows, headers),
      `attendance-history-${getTodayIsoDate()}.csv`,
      'text/csv;charset=utf-8;'
    );
    showToast(UI.adminOverview.exportSuccess, 'success');
  };

  const handleExportExcel = () => {
    const { rows, headers } = buildExportData();
    triggerFileDownload(
      buildHistoryExcelBytes(rows, headers) as unknown as BlobPart,
      `attendance-history-${getTodayIsoDate()}.xlsx`,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    showToast(UI.adminOverview.exportSuccess, 'success');
  };

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-end gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {UI.teacherHistory.classroomFilterLabel}
              </label>
              <select
                value={classroomFilter}
                onChange={(e) => setClassroomFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">{UI.common.all}</option>
                {assignedClassrooms.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {UI.teacherHistory.dateFilterLabel}
              </label>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>
            {(classroomFilter || dateFilter) && (
              <Button
                variant="secondary"
                onClick={() => {
                  setClassroomFilter('');
                  setDateFilter('');
                }}
              >
                {UI.common.reset}
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              disabled={filteredRecords.length === 0}
              onClick={handleExportCsv}
            >
              {UI.adminOverview.exportCsvButton}
            </Button>
            <Button
              disabled={filteredRecords.length === 0}
              onClick={handleExportExcel}
            >
              {UI.adminOverview.exportExcelButton}
            </Button>
          </div>
        </div>
      </Card>

      {!isHydrated ? (
        <SkeletonTable />
      ) : (
        <Card className="overflow-hidden">
          {filteredRecords.length === 0 ? (
            <EmptyState />
          ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">{UI.teacherHistory.colDate}</th>
                <th className="px-4 py-3">{UI.teacherHistory.colClassroom}</th>
                <th className="px-4 py-3">{UI.teacherHistory.colStudentName}</th>
                <th className="px-4 py-3">{UI.teacherHistory.colStatus}</th>
                <th className="px-4 py-3">{UI.teacherHistory.colCheckInTime}</th>
                <th className="px-4 py-3">{UI.teacherHistory.colNote}</th>
                <th className="px-4 py-3">{UI.teacherHistory.colEvidence}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredRecords.map((record) => {
                const student = students.find((s) => s.id === record.studentId);
                const classroom = classrooms.find(
                  (c) => c.id === record.classroomId
                );
                const evidence = record.evidenceId
                  ? evidenceSubmissions.find((e) => e.id === record.evidenceId)
                  : undefined;

                return (
                  <tr key={record.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-700">{record.date}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {classroom?.name ?? UI.common.dashPlaceholder}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {student?.fullName ?? UI.common.dashPlaceholder}
                    </td>
                    <td className="px-4 py-3">
                      <AttendanceStatusBadge status={record.status} />
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatTimeDisplay(record.checkInTime)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {record.note || UI.common.dashPlaceholder}
                    </td>
                    <td className="px-4 py-3">
                      {evidence ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setPreviewEvidence(evidence)}
                        >
                          {UI.common.viewEvidence}
                        </Button>
                      ) : (
                        <span className="text-slate-400">
                          {UI.common.dashPlaceholder}
                        </span>
                      )}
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
