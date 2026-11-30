import { UI } from '../../constants';
import type { EvidenceSubmission } from '../../types/domain.types';
import { formatFileSize, getLeaveTypeLabel } from '../../utils/format';
import { getEvidencePreviewUrl } from '../../utils/images';
import { Modal } from './Modal';

interface EvidencePreviewModalProps {
  evidence: EvidenceSubmission | null;
  title: string;
  onClose: () => void;
}

export function EvidencePreviewModal({
  evidence,
  title,
  onClose,
}: EvidencePreviewModalProps) {
  if (!evidence) {
    return null;
  }

  const previewUrl = getEvidencePreviewUrl(evidence);
  const isPdf = evidence.fileType.includes('pdf');

  return (
    <Modal isOpen={Boolean(evidence)} title={title} onClose={onClose}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4 rounded-lg bg-slate-50 p-4 text-sm">
          <div>
            <span className="text-slate-500">
              {UI.teacherEvidence.fileNameLabel}{UI.common.colonSeparator}{' '}
            </span>
            <span className="font-medium text-slate-900">{evidence.fileName}</span>
          </div>
          <div>
            <span className="text-slate-500">
              {UI.teacherEvidence.fileSizeLabel}{UI.common.colonSeparator}{' '}
            </span>
            <span className="font-medium text-slate-900">
              {formatFileSize(evidence.fileSizeKb)}
            </span>
          </div>
          <div>
            <span className="text-slate-500">
              {UI.teacherEvidence.colLeaveType}{UI.common.colonSeparator}{' '}
            </span>
            <span className="font-medium text-slate-900">
              {getLeaveTypeLabel(evidence.leaveType)}
            </span>
          </div>
          <div>
            <span className="text-slate-500">
              {UI.teacherEvidence.colTargetDate}{UI.common.colonSeparator}{' '}
            </span>
            <span className="font-medium text-slate-900">{evidence.targetDate}</span>
          </div>
          <div className="col-span-2">
            <span className="text-slate-500">
              {UI.teacherEvidence.colReason}{UI.common.colonSeparator}{' '}
            </span>
            <span className="font-medium text-slate-900">{evidence.reason}</span>
          </div>
        </div>

        {previewUrl && (
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100 p-3 flex justify-center">
            {isPdf ? (
              <iframe
                src={previewUrl}
                title={evidence.fileName}
                className="h-96 w-full rounded bg-white"
              />
            ) : (
              <img
                src={previewUrl}
                alt={evidence.fileName}
                className="max-h-96 w-auto rounded object-contain"
              />
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
