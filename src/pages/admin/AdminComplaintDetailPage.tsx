import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { ComplaintStatus } from '../../types/common.types';
import { formatThaiDate, formatThaiDateTime } from '../../utils/date';
import { formatFileSize, formatPhoneDisplay } from '../../utils/format';
import { resolveImageById } from '../../utils/images';
import { AppIcon } from '../../components/common/AppIcon';
import { PriorityBadge } from '../../components/common/PriorityBadge';
import { ProgressTimeline } from '../../components/common/ProgressTimeline';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/dialogs/Modal';
import { EmptyState } from '../../components/feedback/EmptyState';

export default function AdminComplaintDetailPage() {
  const { id } = useParams<{ id: string }>();
  const currentUser = useAuthStore((s) => s.currentUser);
  const complaints = useAppStore((s) => s.complaints);
  const categories = useAppStore((s) => s.categories);
  const departments = useAppStore((s) => s.departments);
  const users = useAppStore((s) => s.users);
  const histories = useAppStore((s) => s.histories);
  const updateInternalNotes = useAppStore((s) => s.updateInternalNotes);
  const changeComplaintStatus = useAppStore((s) => s.changeComplaintStatus);
  const assignComplaint = useAppStore((s) => s.assignComplaint);
  const addProgressUpdate = useAppStore((s) => s.addProgressUpdate);
  const addToast = useUiStore((s) => s.addToast);

  const complaint = complaints.find((c) => c.id === id);

  const [internalNotes, setInternalNotes] = useState(complaint?.internalNotes ?? '');
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [progressModalOpen, setProgressModalOpen] = useState(false);

  const [nextStatus, setNextStatus] = useState<ComplaintStatus>('accepted');
  const [statusReason, setStatusReason] = useState('');
  const [resolutionSummary, setResolutionSummary] = useState(complaint?.resolutionSummary ?? '');
  const [isPublicResolution, setIsPublicResolution] = useState(
    complaint?.isPublicResolution ?? true
  );

  const [assignDeptId, setAssignDeptId] = useState(
    complaint?.departmentId ?? departments[0]?.id ?? ''
  );
  const [assignOfficerId, setAssignOfficerId] = useState(complaint?.assignedOfficerId ?? '');
  const [assignDueDate, setAssignDueDate] = useState(complaint?.dueDate?.slice(0, 10) ?? '');
  const [assignNote, setAssignNote] = useState('');

  const [progDetail, setProgDetail] = useState('');
  const [progStep, setProgStep] = useState('');
  const [progResult, setProgResult] = useState('');
  const [progObstacles, setProgObstacles] = useState('');
  const [progNextStep, setProgNextStep] = useState('');
  const [progNextDate, setProgNextDate] = useState('');
  const [progVisible, setProgVisible] = useState(true);

  if (!complaint || !currentUser) {
    return (
      <EmptyState
        action={
          <Link
            to={ROUTES.ADMIN.DASHBOARD}
            className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-medium text-white"
          >
            {ui.common.actions.back}
          </Link>
        }
      />
    );
  }

  const category = categories.find((c) => c.id === complaint.categoryId);
  const department = departments.find((d) => d.id === complaint.departmentId);
  const assignedOfficer = users.find((u) => u.id === complaint.assignedOfficerId);
  const itemHistories = histories.filter((h) => h.complaintId === complaint.id);
  const actor = {
    id: currentUser.id,
    fullName: currentUser.fullName,
    role: currentUser.role,
  };

  const deptOfficers = users.filter(
    (u) =>
      u.role === 'assigned_officer' &&
      u.status === 'active' &&
      (!assignDeptId || u.departmentId === assignDeptId)
  );

  const handleSaveNotes = () => {
    updateInternalNotes(complaint.id, internalNotes, actor);
    addToast(ui.complaintDetailPage.notesSavedToast, 'success');
  };

  const requiresReason = nextStatus === 'rejected' || nextStatus === 'closed';
  const isReasonMissing = requiresReason && !statusReason.trim();

  const handleStatusSave = () => {
    if (isReasonMissing) return;
    changeComplaintStatus(
      complaint.id,
      nextStatus,
      statusReason.trim(),
      resolutionSummary.trim(),
      isPublicResolution,
      actor
    );
    addToast(ui.complaintDetailPage.modals.statusSuccess, 'success');
    setStatusModalOpen(false);
  };

  const handleAssignSave = () => {
    if (!assignDeptId || !assignOfficerId) return;
    assignComplaint(
      complaint.id,
      assignDeptId,
      assignOfficerId,
      assignDueDate ? new Date(assignDueDate).toISOString() : '',
      assignNote.trim(),
      actor
    );
    addToast(ui.complaintDetailPage.modals.assignSuccess, 'success');
    setAssignModalOpen(false);
  };

  const handleProgressSave = () => {
    if (!progDetail.trim()) return;
    addProgressUpdate(
      complaint.id,
      {
        detail: progDetail.trim(),
        stepCompleted: progStep.trim(),
        inspectionResult: progResult.trim(),
        obstacles: progObstacles.trim(),
        nextStep: progNextStep.trim(),
        nextScheduleDate: progNextDate || null,
        isVisibleToCitizen: progVisible,
      },
      actor
    );
    addToast(ui.complaintDetailPage.modals.progressSuccess, 'success');
    setProgressModalOpen(false);
    setProgDetail('');
  };

  const canManageIntakeOrAssign =
    currentUser.role === 'complaint_officer' || currentUser.role === 'admin';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={
            currentUser.role === 'assigned_officer'
              ? ROUTES.ADMIN.MY_TASKS
              : ROUTES.ADMIN.COMPLAINTS
          }
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:underline"
        >
          <AppIcon name="arrowLeft" className="h-4 w-4" />
          <span>{ui.common.actions.back}</span>
        </Link>

        <div className="flex flex-wrap gap-2">
          {canManageIntakeOrAssign && complaint.status === 'pending_intake' && (
            <button
              type="button"
              onClick={() => {
                changeComplaintStatus(
                  complaint.id,
                  'accepted',
                  ui.statuses.accepted.label,
                  '',
                  false,
                  actor
                );
                addToast(ui.complaintDetailPage.modals.statusSuccess, 'success');
              }}
              className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              {ui.complaintDetailPage.acceptButton}
            </button>
          )}
          {canManageIntakeOrAssign && (
            <button
              type="button"
              onClick={() => setAssignModalOpen(true)}
              className="rounded-lg bg-blue-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-900"
            >
              {ui.complaintDetailPage.assignButton}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setNextStatus(complaint.status);
              setStatusModalOpen(true);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {ui.complaintDetailPage.changeStatusButton}
          </button>
          <button
            type="button"
            onClick={() => setProgressModalOpen(true)}
            className="rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
          >
            {ui.complaintDetailPage.addProgressButton}
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Info */}
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-bold text-blue-800">{complaint.trackingNumber}</p>
                <h2 className="mt-1 text-xl font-bold text-slate-900">{complaint.title}</h2>
              </div>
              <div className="flex items-center gap-2">
                <PriorityBadge priority={complaint.priority} />
                <StatusBadge status={complaint.status} />
              </div>
            </div>

            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {complaint.description}
            </p>

            <dl className="mt-6 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-slate-500">{ui.complaintsPage.columns.category}</dt>
                <dd className="font-medium text-slate-900">
                  {category ? `${category.typeName} - ${category.name}` : ui.common.labels.none}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{ui.complaintsPage.columns.department}</dt>
                <dd className="font-medium text-slate-900">
                  {department?.name ?? ui.common.labels.none}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">
                  {ui.complaintsPage.columns.assignedOfficer}
                </dt>
                <dd className="font-medium text-slate-900">
                  {assignedOfficer?.fullName ?? ui.common.labels.none}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{ui.complaintsPage.columns.dueDate}</dt>
                <dd className="font-medium text-slate-900">
                  {formatThaiDate(complaint.dueDate)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{ui.submitPage.fields.incidentDate}</dt>
                <dd className="font-medium text-slate-900">
                  {formatThaiDate(complaint.incidentDate)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">{ui.submitPage.fields.incidentLocation}</dt>
                <dd className="font-medium text-slate-900">
                  {complaint.incidentLocation} {complaint.subdistrict} {complaint.district}{' '}
                  {complaint.province}
                </dd>
              </div>
            </dl>
          </div>

          {/* Attachments */}
          {complaint.attachments.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
              <h3 className="text-base font-bold text-slate-900">
                {ui.complaintDetailPage.attachmentsSection}
              </h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {complaint.attachments.map((att) => {
                  const resolved = resolveImageById(att.url);
                  return (
                    <div
                      key={att.id}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                    >
                      {resolved && (
                        <img
                          src={resolved.url}
                          alt={resolved.alt || att.name}
                          className="h-40 w-full object-cover"
                        />
                      )}
                      <div className="p-3">
                        <p className="truncate text-xs font-semibold text-slate-900">{att.name}</p>
                        <p className="text-[11px] text-slate-500">
                          {formatFileSize(att.sizeBytes)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Timeline */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h3 className="mb-4 text-base font-bold text-slate-900">
              {ui.complaintDetailPage.timelineSection}
            </h3>
            <ProgressTimeline items={itemHistories} showInternalFields={true} />
          </div>
        </div>

        {/* Sidebar Info */}
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-base font-bold text-slate-900">
              {ui.complaintDetailPage.reporterSection}
            </h3>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div>
                <dt className="text-xs text-slate-500">{ui.submitPage.fields.reporterName}</dt>
                <dd className="font-medium text-slate-900">
                  {complaint.isAnonymous
                    ? ui.common.labels.anonymousLabel
                    : complaint.reporterName}
                </dd>
              </div>
              {!complaint.isAnonymous && (
                <>
                  <div>
                    <dt className="text-xs text-slate-500">
                      {ui.submitPage.fields.reporterPhone}
                    </dt>
                    <dd className="font-medium text-slate-900">
                      {formatPhoneDisplay(complaint.reporterPhone)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">
                      {ui.submitPage.fields.reporterEmail}
                    </dt>
                    <dd className="font-medium text-slate-900">
                      {complaint.reporterEmail || ui.common.labels.none}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">
                      {ui.submitPage.fields.reporterAddress}
                    </dt>
                    <dd className="text-xs text-slate-700">
                      {complaint.reporterAddress || ui.common.labels.none}
                    </dd>
                  </div>
                </>
              )}
              <div>
                <dt className="text-xs text-slate-500">{ui.complaintsPage.columns.createdAt}</dt>
                <dd className="text-xs text-slate-700">
                  {formatThaiDateTime(complaint.createdAt)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-base font-bold text-slate-900">
              {ui.complaintDetailPage.internalNotesSection}
            </h3>
            <textarea
              rows={4}
              value={internalNotes}
              onChange={(e) => setInternalNotes(e.target.value)}
              className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSaveNotes}
              className="mt-3 w-full rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {ui.complaintDetailPage.saveNotesButton}
            </button>
          </div>
        </div>
      </div>

      {/* Status Modal */}
      <Modal isOpen={statusModalOpen} onClose={() => setStatusModalOpen(false)}>
        <h2 className="text-lg font-bold text-slate-900">
              {ui.complaintDetailPage.modals.statusTitle}
            </h2>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {ui.complaintDetailPage.modals.newStatusLabel}
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as ComplaintStatus)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {(Object.keys(ui.statuses) as ComplaintStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {ui.statuses[st].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {ui.complaintDetailPage.modals.reasonLabel}{' '}
                  {requiresReason && (
                    <span className="text-rose-600">{ui.common.labels.requiredMark}</span>
                  )}
                </label>
                <textarea
                  rows={3}
                  value={statusReason}
                  onChange={(e) => setStatusReason(e.target.value)}
                  aria-invalid={isReasonMissing}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
                {isReasonMissing && (
                  <p className="mt-1 text-xs text-rose-600">{ui.validation.reasonRequired}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {ui.complaintDetailPage.modals.resolutionLabel}
                </label>
                <textarea
                  rows={3}
                  value={resolutionSummary}
                  onChange={(e) => setResolutionSummary(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={isPublicResolution}
                  onChange={(e) => setIsPublicResolution(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                <span>{ui.complaintDetailPage.modals.publicResolutionLabel}</span>
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setStatusModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                {ui.common.actions.cancel}
              </button>
              <button
                type="button"
                disabled={isReasonMissing}
                onClick={handleStatusSave}
                className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {ui.common.actions.save}
              </button>
            </div>
      </Modal>

      {/* Assign Modal */}
      <Modal isOpen={assignModalOpen} onClose={() => setAssignModalOpen(false)}>
        <h2 className="text-lg font-bold text-slate-900">
              {ui.complaintDetailPage.modals.assignTitle}
            </h2>
            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {ui.complaintDetailPage.modals.departmentLabel}
                </label>
                <select
                  value={assignDeptId}
                  onChange={(e) => {
                    setAssignDeptId(e.target.value);
                    setAssignOfficerId('');
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {ui.complaintDetailPage.modals.officerLabel}
                </label>
                <select
                  value={assignOfficerId}
                  onChange={(e) => setAssignOfficerId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">{ui.common.labels.none}</option>
                  {deptOfficers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {ui.complaintDetailPage.modals.dueDateLabel}
                </label>
                <input
                  type="date"
                  min="1900-01-01"
                  max="9999-12-31"
                  value={assignDueDate}
                  onChange={(e) => setAssignDueDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {ui.complaintDetailPage.modals.assignNoteLabel}
                </label>
                <textarea
                  rows={2}
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                {ui.common.actions.cancel}
              </button>
              <button
                type="button"
                disabled={!assignDeptId || !assignOfficerId}
                onClick={handleAssignSave}
                className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {ui.common.actions.confirm}
              </button>
            </div>
      </Modal>

      {/* Progress Modal */}
      <Modal isOpen={progressModalOpen} onClose={() => setProgressModalOpen(false)}>
        <h2 className="text-lg font-bold text-slate-900">
              {ui.complaintDetailPage.modals.progressTitle}
            </h2>
            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {ui.complaintDetailPage.modals.progressDetailLabel}
                </label>
                <textarea
                  rows={3}
                  value={progDetail}
                  onChange={(e) => setProgDetail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {ui.complaintDetailPage.modals.stepCompletedLabel}
                  </label>
                  <input
                    type="text"
                    value={progStep}
                    onChange={(e) => setProgStep(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {ui.complaintDetailPage.modals.inspectionResultLabel}
                  </label>
                  <input
                    type="text"
                    value={progResult}
                    onChange={(e) => setProgResult(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {ui.complaintDetailPage.modals.obstaclesLabel}
                  </label>
                  <input
                    type="text"
                    value={progObstacles}
                    onChange={(e) => setProgObstacles(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    {ui.complaintDetailPage.modals.nextStepLabel}
                  </label>
                  <input
                    type="text"
                    value={progNextStep}
                    onChange={(e) => setProgNextStep(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {ui.complaintDetailPage.modals.nextScheduleLabel}
                </label>
                <input
                  type="date"
                  min="1900-01-01"
                  max="9999-12-31"
                  value={progNextDate}
                  onChange={(e) => setProgNextDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={progVisible}
                  onChange={(e) => setProgVisible(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                <span>{ui.complaintDetailPage.modals.visibleToCitizenLabel}</span>
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setProgressModalOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                {ui.common.actions.cancel}
              </button>
              <button
                type="button"
                disabled={!progDetail.trim()}
                onClick={handleProgressSave}
                className="rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {ui.common.actions.save}
              </button>
            </div>
      </Modal>
    </div>
  );
}
