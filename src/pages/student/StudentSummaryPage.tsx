import { useMemo, useState } from 'react';
import { EvidencePreviewModal } from '../../components/dialogs/EvidencePreviewModal';
import { EmptyState } from '../../components/feedback/EmptyState';
import {
  SkeletonCards,
  SkeletonTable,
} from '../../components/feedback/LoadingState';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { AttendanceStatusBadge } from '../../components/ui/StatusBadge';
import { UI } from '../../constants';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import type { EvidenceSubmission } from '../../types/domain.types';
import { formatTimeDisplay } from '../../utils/format';

export function StudentSummaryPage() {
  const currentUser = useAuthStore((state) => state.currentUser);
  const students = useAppStore((state) => state.students);
  const attendanceRecords = useAppStore((state) => state.attendanceRecords);
  const evidenceSubmissions = useAppStore((state) => state.evidenceSubmissions);
  const isHydrated = useAppStore((state) => state.isHydrated);
  const [previewEvidence, setPreviewEvidence] = useState<EvidenceSubmission | null>(
    null
  );

  const myRecords = useMemo(() => {
    const studentProfile = students.find((s) => s.userId === currentUser?.id);
    const studentId = studentProfile?.id ?? '';
    return attendanceRecords
      .filter((r) => r.studentId === studentId)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [attendanceRecords, students, currentUser]);

  const stats = useMemo(() => {
    const total = myRecords.length;
    const present = myRecords.filter((r) => r.status === 'present').length;
    const late = myRecords.filter((r) => r.status === 'late').length;
    const absentLeave = myRecords.filter(
      (r) => r.status === 'absent' || r.status === 'leave'
    ).length;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 0;
    return { present, late, absentLeave, rate };
  }, [myRecords]);

  if (!isHydrated) {
    return (
      <div className="space-y-6">
        <SkeletonCards />
        <SkeletonTable />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="text-xs text-slate-500">
            {UI.studentSummary.attendanceRateLabel}
          </div>
          <div className="mt-1 text-2xl font-bold text-blue-700">
            {stats.rate}{UI.common.percentUnit}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">
            {UI.studentSummary.totalPresentLabel}
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">
            {stats.present} {UI.common.itemUnit}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">
            {UI.studentSummary.totalLateLabel}
          </div>
          <div className="mt-1 text-2xl font-bold text-amber-600">
            {stats.late} {UI.common.itemUnit}
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-slate-500">
            {UI.studentSummary.totalAbsentLeaveLabel}
          </div>
          <div className="mt-1 text-2xl font-bold text-slate-700">
            {stats.absentLeave} {UI.common.itemUnit}
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            {UI.studentSummary.historyTitle}
          </h2>
        </div>

        {myRecords.length === 0 ? (
          <EmptyState />
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">{UI.studentSummary.colDate}</th>
                <th className="px-4 py-3">{UI.studentSummary.colStatus}</th>
                <th className="px-4 py-3">{UI.studentSummary.colCheckInTime}</th>
                <th className="px-4 py-3">{UI.studentSummary.colNote}</th>
                <th className="px-4 py-3">{UI.studentSummary.colEvidence}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {myRecords.map((record) => {
                const evidence = record.evidenceId
                  ? evidenceSubmissions.find((e) => e.id === record.evidenceId)
                  : undefined;

                if (!isHydrated) {
    return (
      <div className="space-y-6">
        <SkeletonCards />
        <SkeletonTable />
      </div>
    );
  }

  return (
                  <tr key={record.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-700">{record.date}</td>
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

      <EvidencePreviewModal
        evidence={previewEvidence}
        title={UI.studentEvidenceStatus.previewModalTitle}
        onClose={() => setPreviewEvidence(null)}
      />
    </div>
  );
}
