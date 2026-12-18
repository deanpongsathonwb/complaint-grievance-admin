import ui from '../../constants/ui.json';
import { AppIcon } from '../common/AppIcon';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export function Pagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: PaginationProps) {
  if (totalItems === 0) return null;

  const start = (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
      <div>
        {ui.common.labels.showing} <span className="font-medium text-slate-900">{start}</span>-
        <span className="font-medium text-slate-900">{end}</span> {ui.common.labels.of}{' '}
        <span className="font-medium text-slate-900">{totalItems}</span> {ui.common.labels.items}
      </div>
      <nav aria-label={ui.common.labels.showing} className="flex items-center gap-2">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          aria-label={ui.common.actions.previous}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <AppIcon name="chevronLeft" className="h-4 w-4" />
          <span>{ui.common.actions.previous}</span>
        </button>
        <span className="px-2 text-xs font-medium text-slate-700">
          {currentPage} / {Math.max(1, totalPages)}
        </span>
        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          aria-label={ui.common.actions.next}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span>{ui.common.actions.next}</span>
          <AppIcon name="chevronRight" className="h-4 w-4" />
        </button>
      </nav>
    </div>
  );
}
