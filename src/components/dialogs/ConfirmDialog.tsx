import ui from '../../constants/ui.json';
import { AppIcon } from '../common/AppIcon';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  isOpen: boolean;
  title?: string;
  message: string;
  confirmLabel?: string;
  loadingLabel?: string;
  cancelLabel?: string;
  variant?: 'primary' | 'danger';
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  isOpen,
  title = ui.common.confirmDialog.defaultTitle,
  message,
  confirmLabel = ui.common.actions.confirm,
  loadingLabel = ui.loading.submitting,
  cancelLabel = ui.common.actions.cancel,
  variant = 'primary',
  isLoading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!isOpen) return null;

  const confirmBtnClass =
    variant === 'danger'
      ? 'bg-rose-600 text-white hover:bg-rose-700'
      : 'bg-blue-700 text-white hover:bg-blue-800';

  return (
    <Modal isOpen={isOpen} maxWidthClass="max-w-md" onClose={() => { if (!isLoading) onCancel(); }}>
      <div className="flex items-start gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
            variant === 'danger' ? 'bg-rose-100 text-rose-600' : 'bg-blue-100 text-blue-700'
          }`}
        >
          <AppIcon
            name={variant === 'danger' ? 'alertTriangle' : 'helpCircle'}
            className="h-5 w-5"
          />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <p className="mt-2 text-sm text-slate-600">{message}</p>
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-3">
        <button
          type="button"
          disabled={isLoading}
          onClick={onCancel}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={isLoading}
          aria-busy={isLoading}
          onClick={onConfirm}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-70 ${confirmBtnClass}`}
        >
          {isLoading && <AppIcon name="refresh" className="h-4 w-4 animate-spin" />}
          <span>{isLoading ? loadingLabel : confirmLabel}</span>
        </button>
      </div>
    </Modal>
  );
}
