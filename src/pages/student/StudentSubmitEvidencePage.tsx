import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';
import { Alert } from '../../components/feedback/Alert';
import { LinearProgressBar } from '../../components/feedback/LoadingState';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ROUTES, UI } from '../../constants';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { LeaveType } from '../../types/domain.types';
import {
  formatFileSize,
  getCurrentDateTimeText,
  getLeaveTypeLabel,
  getTodayIsoDate,
} from '../../utils/format';
import { prepareFileForPreview } from '../../utils/upload';
import {
  evidenceSubmissionSchema,
  type EvidenceFormValues,
} from '../../validations/forms/schemas';

const LEAVE_TYPE_OPTIONS: LeaveType[] = [
  'sick',
  'personal',
  'activity',
  'lateReason',
];

interface SelectedFileState {
  fileName: string;
  fileType: string;
  fileSizeKb: number;
  fileDataUrl: string;
}

export function StudentSubmitEvidencePage() {
  const currentUser = useAuthStore((state) => state.currentUser);
  const students = useAppStore((state) => state.students);
  const settings = useAppStore((state) => state.settings);
  const submitEvidence = useAppStore((state) => state.submitEvidence);
  const showToast = useUiStore((state) => state.showToast);
  const navigate = useNavigate();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<SelectedFileState | null>(null);
  const [fileError, setFileError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const studentProfile = students.find((s) => s.userId === currentUser?.id);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EvidenceFormValues>({
    resolver: zodResolver(evidenceSubmissionSchema),
    defaultValues: {
      targetDate: getTodayIsoDate(),
      leaveType: 'sick',
      reason: '',
    },
  });

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    setFileError('');
    const file = event.target.files?.[0];
    if (!file) return;

    const maxBytes = settings.maxEvidenceFileSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      setFileError(UI.studentSubmitEvidence.fileTooLargeError);
      setSelectedFile(null);
      return;
    }

    const isAllowed =
      file.type.startsWith('image/') || file.type === 'application/pdf';
    if (!isAllowed) {
      setFileError(UI.studentSubmitEvidence.unsupportedFileError);
      setSelectedFile(null);
      return;
    }

    try {
      const processed = await prepareFileForPreview(file);
      setSelectedFile(processed);
    } catch {
      setFileError(UI.studentSubmitEvidence.unsupportedFileError);
      setSelectedFile(null);
    }
  };

  const onSubmit = async (values: EvidenceFormValues) => {
    if (!selectedFile) {
      setFileError(UI.validation.fileRequired);
      return;
    }
    if (!studentProfile) {
      return;
    }

    setIsSubmitting(true);
    setUploadProgress(5);
    try {
      await submitEvidence(
        {
          studentId: studentProfile.id,
          classroomId: studentProfile.classroomId,
          targetDate: values.targetDate,
          submittedAt: getCurrentDateTimeText(),
          leaveType: values.leaveType,
          reason: values.reason,
          fileName: selectedFile.fileName,
          fileType: selectedFile.fileType,
          fileSizeKb: selectedFile.fileSizeKb,
          fileDataUrl: selectedFile.fileDataUrl,
        },
        (percent) => setUploadProgress(percent)
      );
      showToast(UI.studentSubmitEvidence.submitSuccess, 'success');
      navigate(ROUTES.STUDENT_EVIDENCE_STATUS);
    } catch {
      showToast(UI.errors.boundaryMessage, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="max-w-2xl p-6">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {UI.studentSubmitEvidence.targetDateLabel}
            </label>
            <input
              type="date"
              {...register('targetDate')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
            {errors.targetDate && (
              <p className="mt-1 text-xs text-red-600">{errors.targetDate.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              {UI.studentSubmitEvidence.leaveTypeLabel}
            </label>
            <select
              {...register('leaveType')}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {LEAVE_TYPE_OPTIONS.map((type) => (
                <option key={type} value={type}>
                  {getLeaveTypeLabel(type)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            {UI.studentSubmitEvidence.reasonLabel}
          </label>
          <textarea
            rows={3}
            placeholder={UI.studentSubmitEvidence.reasonPlaceholder}
            {...register('reason')}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
          />
          {errors.reason && (
            <p className="mt-1 text-xs text-red-600">{errors.reason.message}</p>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            {UI.studentSubmitEvidence.fileLabel}
          </label>
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,application/pdf"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="flex items-center justify-between gap-4">
              <div className="text-xs text-slate-600">
                {UI.studentSubmitEvidence.fileHintPrefix}{' '}
                {settings.maxEvidenceFileSizeMb} {UI.common.megabyteUnit}
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                {UI.studentSubmitEvidence.selectFileButton}
              </Button>
            </div>

            {selectedFile && (
              <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700">
                <span className="font-semibold">
                  {UI.studentSubmitEvidence.selectedFileLabel}
                  {UI.common.colonSeparator}{' '}
                </span>
                <span>{selectedFile.fileName}</span>{' '}
                <span className="text-slate-500">
                  ({formatFileSize(selectedFile.fileSizeKb)})
                </span>
              </div>
            )}
          </div>
          {fileError && (
            <Alert tone="danger" className="mt-2">
              {fileError}
            </Alert>
          )}
        </div>

        {isSubmitting && (
          <LinearProgressBar
            progress={uploadProgress}
            label={UI.loading.uploadingEvidence}
          />
        )}

        <div className="flex justify-end">
          <Button
            type="submit"
            isLoading={isSubmitting}
            loadingText={UI.loading.uploadingEvidence}
          >
            {UI.studentSubmitEvidence.submitButton}
          </Button>
        </div>
      </form>
    </Card>
  );
}
