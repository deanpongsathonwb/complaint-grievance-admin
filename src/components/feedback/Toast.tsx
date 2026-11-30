import { UI } from '../../constants';
import { useUiStore, type ToastVariant } from '../../stores/ui.store';
import { cn } from '../../utils/cn';

const variantStyles: Record<ToastVariant, string> = {
  success: 'bg-emerald-700 text-white border-emerald-800',
  error: 'bg-red-700 text-white border-red-800',
  info: 'bg-slate-800 text-white border-slate-900',
};

export function ToastContainer() {
  const toasts = useUiStore((state) => state.toasts);
  const dismissToast = useUiStore((state) => state.dismissToast);

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={cn(
            'flex items-center justify-between gap-4 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg min-w-[280px]',
            variantStyles[toast.variant]
          )}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label={UI.common.close}
            className="text-xs opacity-80 hover:opacity-100 cursor-pointer"
          >
            {UI.common.close}
          </button>
        </div>
      ))}
    </div>
  );
}
