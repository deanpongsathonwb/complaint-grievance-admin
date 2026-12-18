import ui from '../../constants/ui.json';
import { useUiStore, type ToastVariant } from '../../stores/ui.store';
import { AppIcon } from '../common/AppIcon';

const TOAST_CLASSES: Record<ToastVariant, string> = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  error: 'border-rose-200 bg-rose-50 text-rose-900',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  info: 'border-blue-200 bg-blue-50 text-blue-900',
};

export function ToastContainer() {
  const toasts = useUiStore((s) => s.toasts);
  const removeToast = useUiStore((s) => s.removeToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 inset-x-4 z-50 flex flex-col gap-2 sm:left-auto sm:right-4 sm:w-full sm:max-w-sm"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg ${TOAST_CLASSES[toast.variant]}`}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => removeToast(toast.id)}
            aria-label={ui.common.actions.close}
            className="rounded p-1 hover:bg-black/5"
          >
            <AppIcon name="x" className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
