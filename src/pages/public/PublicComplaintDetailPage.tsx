import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { useUiStore } from '../../stores/ui.store';
import { formatThaiDateTime } from '../../utils/date';
import { AppIcon } from '../../components/common/AppIcon';
import { ProgressTimeline } from '../../components/common/ProgressTimeline';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Alert } from '../../components/feedback/Alert';
import { EmptyState } from '../../components/feedback/EmptyState';

export default function PublicComplaintDetailPage() {
  const { trackingNumber } = useParams<{ trackingNumber: string }>();
  const complaints = useAppStore((s) => s.complaints);
  const categories = useAppStore((s) => s.categories);
  const departments = useAppStore((s) => s.departments);
  const histories = useAppStore((s) => s.histories);
  const ratings = useAppStore((s) => s.ratings);
  const submitSatisfactionRating = useAppStore((s) => s.submitSatisfactionRating);
  const addToast = useUiStore((s) => s.addToast);

  const complaint = complaints.find(
    (c) => c.trackingNumber.toUpperCase() === decodeURIComponent(trackingNumber ?? '').toUpperCase()
  );

  const [serviceScore, setServiceScore] = useState(5);
  const [speedScore, setSpeedScore] = useState(5);
  const [communicationScore, setCommunicationScore] = useState(5);
  const [resolutionScore, setResolutionScore] = useState(5);
  const [comment, setComment] = useState('');

  if (!complaint) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          title={ui.trackPage.notFoundMessage}
          action={
            <Link
              to={ROUTES.PUBLIC.TRACK}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2 text-sm font-medium text-white"
            >
              <AppIcon name="arrowLeft" className="h-4 w-4" />
              <span>{ui.common.actions.back}</span>
            </Link>
          }
        />
      </div>
    );
  }

  const category = categories.find((c) => c.id === complaint.categoryId);
  const department = departments.find((d) => d.id === complaint.departmentId);
  const citizenTimeline = histories.filter(
    (h) => h.complaintId === complaint.id && h.isVisibleToCitizen
  );
  const existingRating = ratings.find((r) => r.complaintId === complaint.id);

  const handleRatingSubmit = (e: FormEvent) => {
    e.preventDefault();
    submitSatisfactionRating({
      complaintId: complaint.id,
      trackingNumber: complaint.trackingNumber,
      serviceScore,
      speedScore,
      communicationScore,
      resolutionScore,
      comment: comment.trim(),
    });
    addToast(ui.trackPage.satisfaction.submittedToast, 'success');
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        to={ROUTES.PUBLIC.TRACK}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:underline"
      >
        <AppIcon name="arrowLeft" className="h-4 w-4" />
        <span>{ui.common.actions.back}</span>
      </Link>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <p className="cursor-text select-all text-xs font-semibold text-blue-700">
              {complaint.trackingNumber}
            </p>
            <h1 className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">
              {complaint.title}
            </h1>
          </div>
          <StatusBadge status={complaint.status} />
        </div>

        <Alert variant="info" className="mt-5">
          {ui.statuses[complaint.status].citizenDescription}
        </Alert>

        <dl className="mt-6 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-slate-500">{ui.trackPage.detail.submittedAt}</dt>
            <dd className="font-medium text-slate-900">{formatThaiDateTime(complaint.createdAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">{ui.trackPage.detail.updatedAt}</dt>
            <dd className="font-medium text-slate-900">{formatThaiDateTime(complaint.updatedAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">{ui.trackPage.detail.category}</dt>
            <dd className="font-medium text-slate-900">
              {category ? `${category.typeName} - ${category.name}` : ui.common.labels.none}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">{ui.trackPage.detail.department}</dt>
            <dd className="font-medium text-slate-900">
              {department?.name ?? ui.trackPage.detail.unassignedDepartment}
            </dd>
          </div>
        </dl>

        {complaint.isPublicResolution && complaint.resolutionSummary && (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <h2 className="text-sm font-bold text-emerald-900">
              {ui.trackPage.detail.resolutionTitle}
            </h2>
            <p className="mt-1 text-sm text-emerald-800">{complaint.resolutionSummary}</p>
          </div>
        )}

        {(complaint.status === 'rejected' || complaint.status === 'closed') &&
          complaint.rejectionOrCloseReason && (
            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h2 className="text-sm font-bold text-slate-900">{ui.trackPage.detail.reasonTitle}</h2>
              <p className="mt-1 text-sm text-slate-700">{complaint.rejectionOrCloseReason}</p>
            </div>
          )}

        <div className="mt-8">
          <h2 className="mb-4 text-base font-bold text-slate-900">
            {ui.trackPage.detail.timelineTitle}
          </h2>
          <ProgressTimeline items={citizenTimeline} showInternalFields={false} />
        </div>

        <p className="mt-6 text-xs text-slate-500">{ui.trackPage.detail.privacyNote}</p>
      </div>

      {/* Satisfaction Evaluation when completed */}
      {complaint.status === 'completed' && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          {existingRating ? (
            <div className="flex items-center gap-3 text-emerald-800">
              <AppIcon name="award" className="h-6 w-6 shrink-0" />
              <div>
                <h2 className="text-base font-bold">{ui.trackPage.satisfaction.submittedTitle}</h2>
                <p className="text-sm text-slate-600">{existingRating.comment}</p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleRatingSubmit} className="space-y-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {ui.trackPage.satisfaction.title}
                </h2>
                <p className="text-sm text-slate-600">{ui.trackPage.satisfaction.subtitle}</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  {
                    label: ui.trackPage.satisfaction.serviceScore,
                    value: serviceScore,
                    setter: setServiceScore,
                  },
                  {
                    label: ui.trackPage.satisfaction.speedScore,
                    value: speedScore,
                    setter: setSpeedScore,
                  },
                  {
                    label: ui.trackPage.satisfaction.communicationScore,
                    value: communicationScore,
                    setter: setCommunicationScore,
                  },
                  {
                    label: ui.trackPage.satisfaction.resolutionScore,
                    value: resolutionScore,
                    setter: setResolutionScore,
                  },
                ].map((item) => (
                  <div key={item.label} className="rounded-xl border border-slate-200 p-3.5">
                    <p className="text-xs font-medium text-slate-700">{item.label}</p>
                    <div
                      role="group"
                      aria-label={item.label}
                      className="mt-2 flex items-center gap-1.5"
                    >
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          aria-label={`${star} ${ui.common.labels.scoreOutOfFive}`}
                          aria-pressed={star <= item.value}
                          onClick={() => item.setter(star)}
                          className={`rounded p-1 ${
                            star <= item.value ? 'text-amber-500' : 'text-slate-400'
                          }`}
                        >
                          <AppIcon name="star" className="h-5 w-5" />
                        </button>
                      ))}
                      <span className="ml-2 text-xs font-semibold text-slate-700">
                        {item.value} {ui.common.labels.scoreOutOfFive}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {ui.trackPage.satisfaction.commentLabel}
                </label>
                <textarea
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={ui.trackPage.satisfaction.commentPlaceholder}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"
              >
                <AppIcon name="send" className="h-4 w-4" />
                <span>{ui.trackPage.satisfaction.submitButton}</span>
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
