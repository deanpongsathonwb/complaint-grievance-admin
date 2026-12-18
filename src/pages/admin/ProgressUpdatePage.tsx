import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { ComplaintStatus } from '../../types/common.types';
import { AppIcon } from '../../components/common/AppIcon';
import { EmptyState } from '../../components/feedback/EmptyState';

export default function ProgressUpdatePage() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const complaints = useAppStore((s) => s.complaints);
  const addProgressUpdate = useAppStore((s) => s.addProgressUpdate);
  const addToast = useUiStore((s) => s.addToast);

  const activeTasks = complaints.filter(
    (c) =>
      c.assignedOfficerId === currentUser?.id &&
      !['completed', 'rejected', 'closed'].includes(c.status)
  );

  const [selectedComplaintId, setSelectedComplaintId] = useState(activeTasks[0]?.id ?? '');
  const [detail, setDetail] = useState('');
  const [stepCompleted, setStepCompleted] = useState('');
  const [inspectionResult, setInspectionResult] = useState('');
  const [obstacles, setObstacles] = useState('');
  const [nextStep, setNextStep] = useState('');
  const [nextScheduleDate, setNextScheduleDate] = useState('');
  const [newStatus, setNewStatus] = useState<ComplaintStatus>('in_progress');
  const [isVisibleToCitizen, setIsVisibleToCitizen] = useState(true);

  if (activeTasks.length === 0) {
    return <EmptyState />;
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!currentUser || !selectedComplaintId || !detail.trim()) return;
    addProgressUpdate(
      selectedComplaintId,
      {
        detail: detail.trim(),
        stepCompleted: stepCompleted.trim(),
        inspectionResult: inspectionResult.trim(),
        obstacles: obstacles.trim(),
        nextStep: nextStep.trim(),
        nextScheduleDate: nextScheduleDate || null,
        isVisibleToCitizen,
        newStatus,
      },
      {
        id: currentUser.id,
        fullName: currentUser.fullName,
        role: currentUser.role,
      }
    );
    addToast(ui.complaintDetailPage.modals.progressSuccess, 'success');
    setDetail('');
    setStepCompleted('');
    setInspectionResult('');
    setObstacles('');
    setNextStep('');
    setNextScheduleDate('');
  };

  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <h2 className="text-lg font-bold text-slate-900">
        {ui.complaintDetailPage.modals.progressTitle}
      </h2>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <label className="block text-sm font-medium text-slate-700">
              {ui.complaintsPage.columns.trackingNumber}
            </label>
            {selectedComplaintId && (
              <Link
                to={`/admin/complaints/${selectedComplaintId}`}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                {ui.common.actions.viewDetail}
              </Link>
            )}
          </div>
          <select
            value={selectedComplaintId}
            onChange={(e) => setSelectedComplaintId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            {activeTasks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.trackingNumber} - {t.title}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">
              {ui.complaintDetailPage.modals.newStatusLabel}
            </label>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as ComplaintStatus)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {(['investigating', 'awaiting_info', 'in_progress', 'proposed_closure'] as ComplaintStatus[]).map(
                (st) => (
                  <option key={st} value={st}>
                    {ui.statuses[st].label}
                  </option>
                )
              )}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              {ui.complaintDetailPage.modals.nextScheduleLabel}
            </label>
            <input
              type="date"
              min="1900-01-01"
              max="9999-12-31"
              value={nextScheduleDate}
              onChange={(e) => setNextScheduleDate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700">
            {ui.complaintDetailPage.modals.progressDetailLabel}
          </label>
          <textarea
            rows={3}
            required
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">
              {ui.complaintDetailPage.modals.stepCompletedLabel}
            </label>
            <input
              type="text"
              value={stepCompleted}
              onChange={(e) => setStepCompleted(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              {ui.complaintDetailPage.modals.inspectionResultLabel}
            </label>
            <input
              type="text"
              value={inspectionResult}
              onChange={(e) => setInspectionResult(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              {ui.complaintDetailPage.modals.obstaclesLabel}
            </label>
            <input
              type="text"
              value={obstacles}
              onChange={(e) => setObstacles(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              {ui.complaintDetailPage.modals.nextStepLabel}
            </label>
            <input
              type="text"
              value={nextStep}
              onChange={(e) => setNextStep(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={isVisibleToCitizen}
            onChange={(e) => setIsVisibleToCitizen(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-700"
          />
          <span>{ui.complaintDetailPage.modals.visibleToCitizenLabel}</span>
        </label>

        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"
        >
          <AppIcon name="clipboardCheck" className="h-4 w-4" />
          <span>{ui.common.actions.save}</span>
        </button>
      </form>
    </div>
  );
}
