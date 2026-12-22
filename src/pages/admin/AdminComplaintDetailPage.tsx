import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { AttachmentItem, ComplaintStatus } from '../../types/common.types';
import { formatThaiDate, formatThaiDateTime } from '../../utils/date';
import { formatFileSize, formatPhoneDisplay } from '../../utils/format';
import { fetchProtectedFileDataUrl, resolveImageById } from '../../utils/images';
import { AppIcon } from '../../components/common/AppIcon';
import { PriorityBadge } from '../../components/common/PriorityBadge';
import { ProgressTimeline } from '../../components/common/ProgressTimeline';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/dialogs/Modal';
import { ConfirmDialog } from '../../components/dialogs/ConfirmDialog';
import { EmptyState } from '../../components/feedback/EmptyState';
import { isGasEnvironment } from '../../utils/runtimeEnv';

export default function AdminComplaintDetailPage() {
  const { id } = useParams<{ id: string }>();
  const currentUser = useAuthStore((s) => s.currentUser);
  const sessionId = useAuthStore((s) => s.sessionId);
  const complaints = useAppStore((s) => s.complaints);
  const categories = useAppStore((s) => s.categories);
  const departments = useAppStore((s) => s.departments);
  const users = useAppStore((s) => s.users);
  const histories = useAppStore((s) => s.histories);
  const updateInternalNotes = useAppStore((s) => s.updateInternalNotes);
  const changeComplaintStatus = useAppStore((s) => s.changeComplaintStatus);
  const assignComplaint = useAppStore((s) => s.assignComplaint);
  const addProgressUpdate = useAppStore((s) => s.addProgressUpdate);
  const hydrateFromServer = useAppStore((s) => s.hydrateFromServer);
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
  const [previewAttachment, setPreviewAttachment] = useState<AttachmentItem | null>(null);
  const [anonymizeConfirmOpen, setAnonymizeConfirmOpen] = useState(false);
  const [isAnonymizing, setIsAnonymizing] = useState(false);
  const [attachmentPreviews, setAttachmentPreviews] = useState<
    Record<string, { status: 'loading' | 'ready' | 'error'; url?: string; mimeType?: string }>
  >({});

  useEffect(() => {
    if (!complaint?.attachments?.length) return;
    let active = true;

    complaint.attachments.forEach((att) => {
      const immediate = resolveImageById(att.url);
      if (immediate?.url) {
        setAttachmentPreviews((prev) => ({
          ...prev,
          [att.id]: { status: 'ready', url: immediate.url, mimeType: att.mimeType },
        }));
        return;
      }

      setAttachmentPreviews((prev) => {
        if (prev[att.id]?.status === 'ready') return prev;
        return { ...prev, [att.id]: { status: 'loading', mimeType: att.mimeType } };
      });

      void fetchProtectedFileDataUrl(att.url, sessionId).then((res) => {
        if (!active) return;
        if (res.ok && res.dataUrl) {
          setAttachmentPreviews((prev) => ({
            ...prev,
            [att.id]: {
              status: 'ready',
              url: res.dataUrl,
              mimeType: res.mimeType || att.mimeType,
            },
          }));
        } else {
          setAttachmentPreviews((prev) => ({
            ...prev,
            [att.id]: { status: 'error', mimeType: att.mimeType },
          }));
        }
      });
    });

    return () => {
      active = false;
    };
  }, [complaint?.id, complaint?.attachments, sessionId]);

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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  {ui.complaintDetailPage.attachmentsSection}
                </h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                  <AppIcon name="shield" className="h-3 w-3 text-blue-700" />
                  {ui.complaintDetailPage.attachmentViewer.protectedBadge}
                </span>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {complaint.attachments.map((att) => {
                  const preview = attachmentPreviews[att.id];
                  const resolved = preview?.url ? { url: preview.url, alt: att.name } : resolveImageById(att.url);
                  const isImage = (preview?.mimeType || att.mimeType || '').startsWith('image/');
                  const isLoading = preview?.status === 'loading';
                  const isError = preview?.status === 'error';

                  return (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() => setPreviewAttachment(att)}
                      aria-label={`${ui.complaintDetailPage.attachmentViewer.viewFile}: ${att.name}`}
                      className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-start transition hover:border-blue-400 hover:bg-blue-50/40 focus-visible:outline-2 focus-visible:outline-blue-600"
                    >
                      <div className="relative flex h-40 w-full items-center justify-center overflow-hidden bg-slate-100">
                        {isLoading ? (
                          <div className="flex flex-col items-center gap-2 text-slate-500">
                            <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-blue-700" />
                            <span className="text-[11px]">
                              {ui.complaintDetailPage.attachmentViewer.loadingPreview}
                            </span>
                          </div>
                        ) : isImage && resolved ? (
                          <img
                            src={resolved.url}
                            alt={resolved.alt || att.name}
                            className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.02]"
                          />
                        ) : isError ? (
                          <div className="flex flex-col items-center gap-1.5 px-3 text-center text-slate-400">
                            <AppIcon name="alertTriangle" className="h-7 w-7 text-amber-500" />
                            <span className="text-[11px] text-slate-500">
                              {ui.complaintDetailPage.attachmentViewer.previewLoadError}
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-1.5 text-slate-500">
                            <AppIcon name="fileText" className="h-8 w-8 text-blue-700" />
                            <span className="rounded bg-white px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600 shadow-2xs">
                              {(att.mimeType || 'FILE').split('/').pop()}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex w-full items-center justify-between gap-2 p-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-slate-900">{att.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {formatFileSize(att.sizeBytes)}
                          </p>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-blue-800 shadow-2xs transition group-hover:bg-blue-800 group-hover:text-white">
                          <AppIcon name="eye" className="h-3.5 w-3.5" />
                          {ui.complaintDetailPage.attachmentViewer.viewFile}
                        </span>
                      </div>
                    </button>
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
            {!complaint.isAnonymous &&
              (currentUser.role === 'admin' || currentUser.role === 'complaint_officer') &&
              isGasEnvironment() && (
                <button
                  type="button"
                  onClick={() => setAnonymizeConfirmOpen(true)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                >
                  <AppIcon name="shield" className="h-3.5 w-3.5" />
                  <span>{ui.complaintDetailPage.anonymizeButton}</span>
                </button>
              )}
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

      {/* Attachment Preview / Lightbox Modal */}
      <Modal
        isOpen={Boolean(previewAttachment)}
        maxWidthClass="max-w-3xl"
        onClose={() => setPreviewAttachment(null)}
      >
        {previewAttachment && (() => {
          const preview = attachmentPreviews[previewAttachment.id];
          const resolved = preview?.url
            ? { url: preview.url, alt: previewAttachment.name }
            : resolveImageById(previewAttachment.url);
          const effectiveMime = preview?.mimeType || previewAttachment.mimeType || '';
          const isImage = effectiveMime.startsWith('image/');
          const isLoading = preview?.status === 'loading';
          const isError = preview?.status === 'error';

          return (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                <div className="min-w-0">
                  <h3 className="truncate text-base font-bold text-slate-900">
                    {ui.complaintDetailPage.attachmentViewer.previewModalTitle}
                  </h3>
                  <p className="truncate text-xs text-slate-500">
                    {previewAttachment.name} ({formatFileSize(previewAttachment.sizeBytes)})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewAttachment(null)}
                  aria-label={ui.common.actions.close}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <AppIcon name="x" className="h-5 w-5" />
                </button>
              </div>

              <div className="flex min-h-[260px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-4">
                {isLoading ? (
                  <div className="flex flex-col items-center gap-3 text-slate-500" role="status">
                    <span className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-blue-700" />
                    <span className="text-sm">
                      {ui.complaintDetailPage.attachmentViewer.loadingPreview}
                    </span>
                  </div>
                ) : isError && !resolved ? (
                  <div className="flex flex-col items-center gap-2 text-center text-slate-500">
                    <AppIcon name="alertTriangle" className="h-10 w-10 text-amber-500" />
                    <p className="text-sm font-medium text-slate-700">
                      {ui.complaintDetailPage.attachmentViewer.previewLoadError}
                    </p>
                  </div>
                ) : isImage && resolved ? (
                  <img
                    src={resolved.url}
                    alt={resolved.alt || previewAttachment.name}
                    className="max-h-[65vh] w-auto rounded-lg object-contain shadow-xs"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-3 px-4 text-center text-slate-600">
                    <AppIcon name="fileText" className="h-12 w-12 text-blue-700" />
                    <p className="text-sm">
                      {ui.complaintDetailPage.attachmentViewer.nonImageFallback}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-3">
                {resolved?.url && (
                  <a
                    href={resolved.url}
                    download={previewAttachment.name}
                    className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-900"
                  >
                    <AppIcon name="download" className="h-4 w-4" />
                    {ui.complaintDetailPage.attachmentViewer.downloadFile}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewAttachment(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {ui.common.actions.close}
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      <ConfirmDialog
        isOpen={anonymizeConfirmOpen}
        variant="danger"
        title={ui.complaintDetailPage.anonymizeConfirmTitle}
        message={ui.complaintDetailPage.anonymizeConfirmMessage}
        isLoading={isAnonymizing}
        onConfirm={async () => {
          if (isAnonymizing) return;
          setIsAnonymizing(true);
          try {
            const g = (
              globalThis as {
                google?: {
                  script?: {
                    run?: {
                      withSuccessHandler: (
                        cb: (res: { ok?: boolean; latestData?: Record<string, unknown> } | null) => void
                      ) => {
                        withFailureHandler: (cb: () => void) => {
                          anonymizeComplaintPII?: (sid: string, cid: string) => void;
                        };
                      };
                    };
                  };
                };
              }
            ).google;
            const res = await new Promise<{ ok?: boolean; latestData?: Record<string, unknown> } | null>(
              (resolve) => {
                g?.script?.run
                  ?.withSuccessHandler(resolve)
                  .withFailureHandler(() => resolve(null))
                  .anonymizeComplaintPII?.(sessionId || '', complaint.id);
              }
            );
            if (res?.ok) {
              if (res.latestData) hydrateFromServer(res.latestData);
              addToast(ui.complaintDetailPage.anonymizeSuccess, 'success');
              setAnonymizeConfirmOpen(false);
            } else {
              addToast(ui.common.labels.errorDescription, 'error');
            }
          } finally {
            setIsAnonymizing(false);
          }
        }}
        onCancel={() => {
          if (!isAnonymizing) setAnonymizeConfirmOpen(false);
        }}
      />
    </div>
  );
}
