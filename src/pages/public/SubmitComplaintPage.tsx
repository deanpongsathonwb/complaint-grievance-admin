import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type ChangeEvent } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { useUiStore } from '../../stores/ui.store';
import type { ComplaintPriority, ContactChannel } from '../../types/common.types';
import {
  createLocalPreviewAttachment,
  revokeLocalPreview,
  uploadPendingAttachmentsOnSubmit,
  type PendingAttachment,
} from '../../utils/fileUpload';
import { formatFileSize } from '../../utils/format';
import { segmentThaiText } from '../../utils/textWrap';
import {
  complaintSubmissionSchema,
  type ComplaintSubmissionFormValues,
} from '../../validations/schemas';
import { AppIcon } from '../../components/common/AppIcon';
import { ConfirmDialog } from '../../components/dialogs/ConfirmDialog';
import { Alert } from '../../components/feedback/Alert';

export default function SubmitComplaintPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedCategory = searchParams.get('category') ?? '';

  const categories = useAppStore((s) => s.categories).filter((c) => c.isActive);
  const departments = useAppStore((s) => s.departments).filter((d) => d.isActive);
  const settings = useAppStore((s) => s.settings);
  const submitComplaint = useAppStore((s) => s.submitComplaint);
  const addToast = useUiStore((s) => s.addToast);

  const [step, setStep] = useState(0);
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [fileError, setFileError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    trigger,
    getValues,
    formState: { errors },
  } = useForm<ComplaintSubmissionFormValues>({
    resolver: zodResolver(complaintSubmissionSchema),
    defaultValues: {
      isAnonymous: false,
      reporterName: '',
      reporterPhone: '',
      reporterEmail: '',
      reporterAddress: '',
      preferredContact: 'phone',
      title: '',
      categoryId: preselectedCategory,
      priority: 'medium',
      incidentDate: new Date().toISOString().slice(0, 10),
      incidentLocation: '',
      province: '',
      district: '',
      subdistrict: '',
      departmentId: '',
      description: '',
      acceptPrivacy: false,
      confirmAccuracy: false,
    },
  });

  const isAnonymous = watch('isAnonymous');
  const selectedCategoryId = watch('categoryId');

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFileError('');
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    if (pendingAttachments.length + files.length > settings.maxAttachments) {
      setFileError(`${ui.submitPage.fileLimitError} (${settings.maxAttachments})`);
      return;
    }

    const maxBytes = settings.maxFileSizeMb * 1024 * 1024;
    const nextItems: PendingAttachment[] = [];

    for (const file of files) {
      if (!settings.allowedFileTypes.includes(file.type)) {
        setFileError(ui.submitPage.fileTypeError);
        return;
      }
      if (file.size > maxBytes) {
        setFileError(`${ui.submitPage.fileSizeError} (${settings.maxFileSizeMb} ${ui.common.labels.mbUnit})`);
        return;
      }
      nextItems.push(createLocalPreviewAttachment(file));
    }

    setPendingAttachments((prev) => [...prev, ...nextItems]);
    e.target.value = '';
  };

  const removeAttachment = (id: string) => {
    setPendingAttachments((prev) => {
      const target = prev.find((p) => p.item.id === id);
      if (target?.previewUrl) revokeLocalPreview(target.previewUrl);
      return prev.filter((p) => p.item.id !== id);
    });
  };

  const handleNextStep = async () => {
    if (step === 0) {
      const valid = await trigger(['reporterName', 'reporterPhone', 'reporterEmail']);
      if (!valid) return;
    } else if (step === 1) {
      const valid = await trigger([
        'title',
        'categoryId',
        'incidentDate',
        'incidentLocation',
        'province',
        'district',
        'subdistrict',
        'description',
      ]);
      if (!valid) return;
    }
    setStep((prev) => Math.min(prev + 1, 3));
  };

  const onValidSubmit = () => {
    setConfirmOpen(true);
  };

  const handleConfirmedSubmit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const uploadedAttachments = await uploadPendingAttachmentsOnSubmit(
        pendingAttachments,
        'complaints.evidence',
        (pct) => setUploadProgress(pct),
        `pending-${Date.now()}`
      );
      pendingAttachments.forEach((p) => revokeLocalPreview(p.previewUrl));

      const values = getValues();
      const created = submitComplaint(
        {
          ...values,
          departmentId: values.departmentId || null,
          attachments: uploadedAttachments,
        },
        ui.statuses.pending_intake.citizenDescription,
        ui.submitPage.stepLabels[3],
        ui.statuses.pending_intake.label
      );
      setConfirmOpen(false);
      addToast(ui.submitPage.submitSuccessToast, 'success');
      navigate(`${ROUTES.PUBLIC.CONFIRMATION}?tracking=${encodeURIComponent(created.trackingNumber)}`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'ไม่สามารถส่งข้อมูลได้ กรุณาลองใหม่อีกครั้ง', 'error');
    } finally {
      setIsSubmitting(false);
      setUploadProgress(null);
    }
  };

  const values = getValues();
  const matchedCategory = categories.find((c) => c.id === selectedCategoryId);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{ui.submitPage.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{ui.submitPage.subtitle}</p>
      </div>

      {/* Stepper */}
      <nav className="mt-8 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label={ui.submitPage.title}>
        {ui.submitPage.stepLabels.map((label, index) => {
          const isCurrent = step === index;
          const isCompleted = step > index;
          const content = (
            <>
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  isCurrent
                    ? 'bg-blue-700 text-white'
                    : isCompleted
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                }`}
              >
                {index + 1}
              </span>
              <span className="text-balance leading-snug">{segmentThaiText(label)}</span>
            </>
          );

          if (isCompleted) {
            return (
              <button
                key={label}
                type="button"
                onClick={() => setStep(index)}
                className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-left text-xs font-medium text-emerald-800 hover:bg-emerald-100"
              >
                {content}
              </button>
            );
          }

          return (
            <div
              key={label}
              aria-current={isCurrent ? 'step' : undefined}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium ${
                isCurrent
                  ? 'border-blue-700 bg-blue-50 text-blue-900'
                  : 'border-slate-200 bg-white text-slate-500'
              }`}
            >
              {content}
            </div>
          );
        })}
      </nav>

      <form
        onSubmit={handleSubmit(onValidSubmit)}
        autoComplete="off"
        className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
      >
        {/* Step 1: Reporter Information */}
        {step === 0 && (
          <div className="space-y-5">
            {settings.allowAnonymous && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold text-slate-900">
                  <input
                    type="checkbox"
                    {...register('isAnonymous')}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span>{ui.submitPage.anonymousToggle}</span>
                </label>
                {isAnonymous && (
                  <Alert variant="info" className="mt-3">
                    {ui.submitPage.anonymousNotice}
                  </Alert>
                )}
              </div>
            )}

            {!isAnonymous && (
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700">
                    {ui.submitPage.fields.reporterName}{' '}
                    <span className="text-rose-600">{ui.common.labels.requiredMark}</span>
                  </label>
                  <input
                    type="text"
                    autoComplete="off"
                    aria-invalid={Boolean(errors.reporterName)}
                    aria-describedby={errors.reporterName ? 'err-reporterName' : undefined}
                    {...register('reporterName')}
                    placeholder={ui.submitPage.fields.reporterNamePlaceholder}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                  {errors.reporterName && (
                    <p id="err-reporterName" className="mt-1 text-xs text-rose-600">
                      {errors.reporterName.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    {ui.submitPage.fields.reporterPhone}{' '}
                    <span className="text-rose-600">{ui.common.labels.requiredMark}</span>
                  </label>
                  <input
                    type="tel"
                    autoComplete="off"
                    aria-invalid={Boolean(errors.reporterPhone)}
                    aria-describedby={errors.reporterPhone ? 'err-reporterPhone' : undefined}
                    {...register('reporterPhone')}
                    placeholder={ui.submitPage.fields.reporterPhonePlaceholder}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                  {errors.reporterPhone && (
                    <p id="err-reporterPhone" className="mt-1 text-xs text-rose-600">
                      {errors.reporterPhone.message}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    {ui.submitPage.fields.reporterEmail}
                  </label>
                  <input
                    type="email"
                    autoComplete="off"
                    aria-invalid={Boolean(errors.reporterEmail)}
                    aria-describedby={errors.reporterEmail ? 'err-reporterEmail' : undefined}
                    {...register('reporterEmail')}
                    placeholder={ui.submitPage.fields.reporterEmailPlaceholder}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                  {errors.reporterEmail && (
                    <p id="err-reporterEmail" className="mt-1 text-xs text-rose-600">
                      {errors.reporterEmail.message}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700">
                    {ui.submitPage.fields.reporterAddress}
                  </label>
                  <input
                    type="text"
                    autoComplete="off"
                    {...register('reporterAddress')}
                    placeholder={ui.submitPage.fields.reporterAddressPlaceholder}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700">
                    {ui.submitPage.fields.preferredContact}
                  </label>
                  <select
                    {...register('preferredContact')}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  >
                    {(Object.keys(ui.contactChannels) as ContactChannel[]).map((ch) => (
                      <option key={ch} value={ch}>
                        {ui.contactChannels[ch]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 2: Complaint Details */}
        {step === 1 && (
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">
                {ui.submitPage.fields.title}{' '}
                <span className="text-rose-600">{ui.common.labels.requiredMark}</span>
              </label>
              <input
                type="text"
                autoComplete="off"
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? 'err-title' : undefined}
                {...register('title')}
                placeholder={ui.submitPage.fields.titlePlaceholder}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
              {errors.title && (
                <p id="err-title" className="mt-1 text-xs text-rose-600">
                  {errors.title.message}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                {ui.submitPage.fields.categoryId}{' '}
                <span className="text-rose-600">{ui.common.labels.requiredMark}</span>
              </label>
              <select
                {...register('categoryId')}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
              >
                <option value="">{ui.submitPage.fields.categoryPlaceholder}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.typeName} - {c.name}
                  </option>
                ))}
              </select>
              {errors.categoryId && (
                <p className="mt-1 text-xs text-rose-600">{errors.categoryId.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                {ui.submitPage.fields.priority}
              </label>
              <select
                {...register('priority')}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
              >
                {(Object.keys(ui.priorities) as ComplaintPriority[]).map((p) => (
                  <option key={p} value={p}>
                    {ui.priorities[p]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                {ui.submitPage.fields.incidentDate}{' '}
                <span className="text-rose-600">{ui.common.labels.requiredMark}</span>
              </label>
              <input
                type="date"
                min="1900-01-01"
                max={new Date().toISOString().slice(0, 10)}
                {...register('incidentDate')}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
              {errors.incidentDate && (
                <p className="mt-1 text-xs text-rose-600">{errors.incidentDate.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                {ui.submitPage.fields.departmentId}
              </label>
              <select
                {...register('departmentId')}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
              >
                <option value="">{ui.submitPage.fields.departmentPlaceholder}</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">
                {ui.submitPage.fields.incidentLocation}{' '}
                <span className="text-rose-600">{ui.common.labels.requiredMark}</span>
              </label>
              <input
                type="text"
                {...register('incidentLocation')}
                placeholder={ui.submitPage.fields.incidentLocationPlaceholder}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
              />
              {errors.incidentLocation && (
                <p className="mt-1 text-xs text-rose-600">{errors.incidentLocation.message}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                {ui.submitPage.fields.province}{' '}
                <span className="text-rose-600">{ui.common.labels.requiredMark}</span>
              </label>
              <input
                type="text"
                {...register('province')}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
              />
              {errors.province && (
                <p className="mt-1 text-xs text-rose-600">{errors.province.message}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {ui.submitPage.fields.district}{' '}
                  <span className="text-rose-600">{ui.common.labels.requiredMark}</span>
                </label>
                <input
                  type="text"
                  {...register('district')}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
                {errors.district && (
                  <p className="mt-1 text-xs text-rose-600">{errors.district.message}</p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  {ui.submitPage.fields.subdistrict}{' '}
                  <span className="text-rose-600">{ui.common.labels.requiredMark}</span>
                </label>
                <input
                  type="text"
                  {...register('subdistrict')}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
                {errors.subdistrict && (
                  <p className="mt-1 text-xs text-rose-600">{errors.subdistrict.message}</p>
                )}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">
                {ui.submitPage.fields.description}{' '}
                <span className="text-rose-600">{ui.common.labels.requiredMark}</span>
              </label>
              <textarea
                rows={4}
                autoComplete="off"
                aria-invalid={Boolean(errors.description)}
                aria-describedby={errors.description ? 'err-description' : undefined}
                {...register('description')}
                placeholder={ui.submitPage.fields.descriptionPlaceholder}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
              {errors.description && (
                <p id="err-description" className="mt-1 text-xs text-rose-600">
                  {errors.description.message}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Step 3: Attachments */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center">
              <AppIcon name="upload" className="mx-auto h-10 w-10 text-blue-700" />
              <p className="mt-3 text-sm font-semibold text-slate-900">
                {ui.submitPage.fields.attachments}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {ui.submitPage.fields.attachmentsHint} {settings.maxAttachments}{' '}
                {ui.common.labels.items}, {ui.submitPage.fields.attachmentsSizeHint}{' '}
                {settings.maxFileSizeMb} {ui.common.labels.mbUnit}
              </p>
              <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-800 px-4 py-2 text-sm font-medium text-white hover:bg-blue-900">
                <AppIcon name="paperclip" className="h-4 w-4" />
                <span>{ui.submitPage.uploadButton}</span>
                <input
                  type="file"
                  multiple
                  accept={settings.allowedFileTypes.join(',')}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            {fileError && <Alert variant="error">{fileError}</Alert>}

            {pendingAttachments.length > 0 && (
              <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                {pendingAttachments.map((pending) => {
                  const file = pending.item;
                  return (
                    <li key={file.id} className="flex items-center justify-between gap-3 px-4 py-3">
                      <div className="flex min-w-0 items-center gap-3">
                        {pending.previewUrl ? (
                          <img
                            src={pending.previewUrl}
                            alt={file.name}
                            className="h-10 w-10 shrink-0 rounded border border-slate-200 object-cover"
                          />
                        ) : (
                          <AppIcon name="fileText" className="h-5 w-5 shrink-0 text-blue-700" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">{file.name}</p>
                          <p className="text-xs text-slate-500">{formatFileSize(file.sizeBytes)}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeAttachment(file.id)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                      >
                        <AppIcon name="trash" className="h-4 w-4" />
                        <span>{ui.common.actions.removeFile}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {uploadProgress !== null && (
              <div className="mt-3 space-y-1.5" role="status" aria-live="polite">
                <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                  <span>{ui.loading.uploadingFiles}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={uploadProgress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
                >
                  <div
                    className="h-full bg-blue-700 transition-all"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 4: Review & Confirm */}
        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {ui.submitPage.reviewSectionTitle}
              </h2>
              <dl className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-slate-500">{ui.submitPage.fields.reporterName}</dt>
                  <dd className="font-medium text-slate-900">
                    {values.isAnonymous ? ui.common.labels.anonymousLabel : values.reporterName}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">{ui.submitPage.fields.categoryId}</dt>
                  <dd className="font-medium text-slate-900">
                    {matchedCategory?.name ?? ui.common.labels.none}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">{ui.submitPage.fields.title}</dt>
                  <dd className="font-medium text-slate-900">{values.title}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">
                    {ui.submitPage.fields.incidentLocation}
                  </dt>
                  <dd className="font-medium text-slate-900">
                    {values.incidentLocation} {values.subdistrict} {values.district}{' '}
                    {values.province}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-slate-500">{ui.submitPage.fields.description}</dt>
                  <dd className="text-slate-700">{values.description}</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
              {ui.submitPage.sensitiveDataWarning}
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
              <p>{settings.privacyPolicyText}</p>
              <p className="border-t border-slate-200 pt-2 text-[11px] text-slate-500">
                {ui.submitPage.localStorageNotice}
              </p>
            </div>

            <div className="space-y-3">
              <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-800">
                <input
                  type="checkbox"
                  {...register('acceptPrivacy')}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                <span>{ui.submitPage.fields.acceptPrivacy}</span>
              </label>
              {errors.acceptPrivacy && (
                <p className="text-xs text-rose-600">{errors.acceptPrivacy.message}</p>
              )}

              <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-800">
                <input
                  type="checkbox"
                  {...register('confirmAccuracy')}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                <span>{ui.submitPage.fields.confirmAccuracy}</span>
              </label>
              {errors.confirmAccuracy && (
                <p className="text-xs text-rose-600">{errors.confirmAccuracy.message}</p>
              )}
            </div>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-6">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((prev) => Math.max(prev - 1, 0))}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <AppIcon name="arrowLeft" className="h-4 w-4" />
            <span>{ui.common.actions.previous}</span>
          </button>

          {step < 3 ? (
            <button
              type="button"
              onClick={handleNextStep}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-900"
            >
              <span>{ui.common.actions.next}</span>
              <AppIcon name="arrowRight" className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              <AppIcon name="send" className="h-4 w-4" />
              <span>{ui.common.actions.submit}</span>
            </button>
          )}
        </div>
      </form>

      <ConfirmDialog
        isOpen={confirmOpen}
        title={ui.submitPage.confirmSubmitTitle}
        message={ui.submitPage.confirmSubmitMessage}
        isLoading={isSubmitting}
        loadingLabel={uploadProgress !== null ? ui.loading.uploadingFiles : ui.loading.submitting}
        onConfirm={handleConfirmedSubmit}
        onCancel={() => {
          if (!isSubmitting) setConfirmOpen(false);
        }}
      />
    </div>
  );
}
