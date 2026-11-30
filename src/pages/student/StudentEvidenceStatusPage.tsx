import { useMemo, useState } from 'react';
import { EvidencePreviewModal } from '../../components/dialogs/EvidencePreviewModal';
import { EmptyState } from '../../components/feedback/EmptyState';
import { SkeletonTable } from '../../components/feedback/LoadingState';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EvidenceStatusBadge } from '../../components/ui/StatusBadge';
import { UI } from '../../constants';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import type { EvidenceSubmission } from '../../types/domain.types';
import { getLeaveTypeLabel } from '../../utils/format';

export function StudentEvidenceStatusPage() {
  const currentUser = useAuthStore((state) => state.currentUser);
  const students = useAppStore((state) => state.students);
  const evidenceSubmissions = useAppStore((state) => state.evidenceSubmissions);
  const isHydrated = useAppStore((state) => state.isHydrated);
  const [previewEvidence, setPreviewEvidence] = useState<EvidenceSubmission | null>(
    null
  );

  const mySubmissions = useMemo(() => {
    const studentProfile = students.find((s) => s.userId === currentUser?.id);
    const studentId = studentProfile?.id ?? '';
    return evidenceSubmissions.filter((e) => e.studentId === studentId);
  }, [evidenceSubmissions, students, currentUser]);

  return (
    <div className="space-y-6">
      {!isHydrated ? (
        <SkeletonTable />
      ) : (
        <Card className="overflow-hidden">
          {mySubmissions.length === 0 ? (
            <EmptyState />
          ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">
                  {UI.studentEvidenceStatus.colSubmittedAt}
                </th>
                <th className="px-4 py-3">
                  {UI.studentEvidenceStatus.colTargetDate}
                </th>
                <th className="px-4 py-3">
                  {UI.studentEvidenceStatus.colLeaveType}
                </th>
                <th className="px-4 py-3">{UI.studentEvidenceStatus.colReason}</th>
                <th className="px-4 py-3">
                  {UI.studentEvidenceStatus.colAttachment}
                </th>
                <th className="px-4 py-3">{UI.studentEvidenceStatus.colStatus}</th>
                <th className="px-4 py-3">
                  {UI.studentEvidenceStatus.colTeacherNote}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {mySubmissions.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-700">{item.submittedAt}</td>
                  <td className="px-4 py-3 text-slate-700">{item.targetDate}</td>
                  <td className="px-4 py-3 text-slate-700">
                    {getLeaveTypeLabel(item.leaveType)}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{item.reason}</td>
                  <td className="px-4 py-3">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setPreviewEvidence(item)}
                    >
                      {UI.common.viewEvidence}
                    </Button>
                  </td>
                  <td className="px-4 py-3">
                    <EvidenceStatusBadge status={item.status} />
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {item.teacherNote || UI.common.dashPlaceholder}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          )}
        </Card>
      )}

      <EvidencePreviewModal
        evidence={previewEvidence}
        title={UI.studentEvidenceStatus.previewModalTitle}
        onClose={() => setPreviewEvidence(null)}
      />
    </div>
  );
}
