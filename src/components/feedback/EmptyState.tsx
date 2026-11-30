import { UI } from '../../constants';

interface EmptyStateProps {
  message?: string;
}

export function EmptyState({ message }: EmptyStateProps) {
  return (
    <div className="flex items-center justify-center py-12 text-sm text-slate-500">
      <span>{message ?? UI.common.noData}</span>
    </div>
  );
}
