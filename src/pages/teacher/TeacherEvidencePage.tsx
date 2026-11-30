import { useMemo, useState } from 'react';
import { EvidencePreviewModal } from '../../components/dialogs/EvidencePreviewModal';
import { Modal } from '../../components/dialogs/Modal';
import { EmptyState } from '../../components/feedback/EmptyState';
import { SkeletonTable } from '../../components/feedback/LoadingState';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EvidenceStatusBadge } from '../../components/ui/StatusBadge';
import { UI } from '../../constants';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type {
  EvidenceStatus,
  EvidenceSubmission,
} from '../../types/domain.types';
import {
  getEvidenceStatusLabel,
  getLeaveTypeLabel,
} from '../../utils/format';

const STATUS_FILTER_OPTIONS: EvidenceStatus[] = [
  'pending',
  'approved',
  'rejected',
];

export function TeacherEvidencePage() {
  const currentUser = useAuthStore((state) => state.currentUser);
  const classrooms = useAppStore((state) => state.classrooms);
  const students = useAppStore((state) => state.students);
  const evidenceSubmissions = useAppStore((state) => state.evidenceSubmissions);
  const isHydrated = useAppStore((state) => state.isHydrated);
  const reviewEvidence = useAppStore((state) => state.reviewEvidence);
  const showToast = useUiStore((state) => state.showToast);
  const [isReviewing, setIsReviewing] = useState(false);

  const [statusFilter, setStatusFilter] = useState<string>('');
  const [previewEvidence, setPreviewEvidence] = useState<EvidenceSubmission | null>(
    null
  );
  const [reviewTarget, setReviewTarget] = useState<{
    evidence: EvidenceSubmission;
    decision: Exclude<EvidenceStatus, 'pending'>;
  } | null>(null);
  const [reviewNote, setReviewNote] = useState('');

  const filteredSubmissions = useMemo(() => {
    const allowedIds = new Set(
      classrooms
        .filter((c) => c.teacherId === currentUser?.id)
        .map((c) => c.id)
    );
    return evidenceSubmissions
      .filter((e) => allowedIds.has(e.classroomId))
      .filter((e) => (!statusFilter ? true : e.status === statusFilter));
  }, [evidenceSubmissions, classrooms, currentUser, statusFilter]);

  const handleConfirmReview = async () => {
    if (!reviewTarget) return;
    setIsReviewing(true);
    try {
      await reviewEvidence(
        reviewTarget.evidence.id,
        reviewTarget.decision,
        reviewNote
      );
      showToast(
        reviewTarget.decision === 'approved'
          ? UI.teacherEvidence.approveSuccess
          : UI.teacherEvidence.rejectSuccess,
        'success'
      );
      setReviewTarget(null);
      setReviewNote('');
    } catch {
      showToast(UI.errors.boundaryMessage, 'error');
    } finally {
      setIsReviewing(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="p-5">
        <div className="flex items-end gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {UI.teacherEvidence.statusFilterLabel}
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="">{UI.common.all}</option>
              {STATUS_FILTER_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {getEvidenceStatusLabel(status)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {!isHydrated ? (
        <SkeletonTable />
      ) : (
        <Card className="overflow-hidden">
          {filteredSubmissions.length === 0 ? (
            <EmptyState />
          ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-3">{UI.teacherEvidence.colSubmittedAt}</th>
                <th className="px-4 py-3">{UI.teacherEvidence.colStudentName}</th>
                <th className="px-4 py-3">{UI.teacherEvidence.colClassroom}</th>
                <th className="px-4 py-3">{UI.teacherEvidence.colLeaveType}</th>
                <th className="px-4 py-3">{UI.teacherEvidence.colTargetDate}</th>
                <th className="px-4 py-3">{UI.teacherEvidence.colAttachment}</th>
                <th className="px-4 py-3">{UI.teacherEvidence.colStatus}</th>
                <th className="px-4 py-3">{UI.teacherEvidence.colActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredSubmissions.map((item) => {
                const student = students.find((s) => s.id === item.studentId);
                const classroom = classrooms.find(
                  (c) => c.id === item.classroomId
                );

                return (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-700">{item.submittedAt}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {student?.fullName ?? UI.common.dashPlaceholder}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {classroom?.name ?? UI.common.dashPlaceholder}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {getLeaveTypeLabel(item.leaveType)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{item.targetDate}</td>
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
                    <td className="px-4 py-3">
                      {item.status === 'pending' ? (
                        <div className="flex items-center gap-2">
                          <Button
                            variant="success"
                            size="sm"
                            onClick={() => {
                              setReviewNote('');
                              setReviewTarget({
                                evidence: item,
                                decision: 'approved',
                              });
                            }}
                          >
                            {UI.common.approve}
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => {
                              setReviewNote('');
                              setReviewTarget({
                                evidence: item,
                                decision: 'rejected',
                              });
                            }}
                          >
                            {UI.common.reject}
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">
                          {item.teacherNote || UI.common.dashPlaceholder}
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

      <Modal
        isOpen={Boolean(reviewTarget)}
        title={
          reviewTarget?.decision === 'approved'
            ? UI.common.approve
            : UI.common.reject
        }
        onClose={() => setReviewTarget(null)}
        footer={
          <>
            <Button
              variant="secondary"
              disabled={isReviewing}
              onClick={() => setReviewTarget(null)}
            >
              {UI.common.cancel}
            </Button>
            <Button
              variant={
                reviewTarget?.decision === 'approved' ? 'success' : 'danger'
              }
              isLoading={isReviewing}
              loadingText={UI.loading.processingReview}
              onClick={handleConfirmReview}
            >
              {UI.common.confirm}
            </Button>
          </>
        }
      >
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            {UI.teacherEvidence.reviewNoteLabel}
          </label>
          <textarea
            rows={3}
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder={UI.teacherEvidence.reviewNotePlaceholder}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
        </div>
      </Modal>
    </div>
  );
}
