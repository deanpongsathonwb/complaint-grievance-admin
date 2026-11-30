import { UI } from '../../constants';
import { Card } from '../ui/Card';

export function SkeletonCards({ count = 4 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={UI.common.loading}
      className="grid grid-cols-4 gap-4"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <Card key={idx} className="p-4 space-y-2 animate-pulse">
          <div className="h-3 w-24 rounded bg-slate-200" />
          <div className="h-7 w-20 rounded bg-slate-200" />
        </Card>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <Card className="overflow-hidden">
      <div
        role="status"
        aria-busy="true"
        aria-label={UI.common.loading}
        className="divide-y divide-slate-200 animate-pulse"
      >
        <div className="h-11 bg-slate-100" />
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="flex items-center gap-4 px-4 py-3.5">
            <div className="h-4 w-24 rounded bg-slate-200" />
            <div className="h-4 w-40 rounded bg-slate-200" />
            <div className="h-4 w-28 rounded bg-slate-200" />
            <div className="h-4 flex-1 rounded bg-slate-200" />
          </div>
        ))}
      </div>
    </Card>
  );
}

export function LinearProgressBar({
  progress,
  label,
}: {
  progress: number;
  label: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  return (
    <div className="space-y-1.5" role="status" aria-busy="true">
      <div className="flex items-center justify-between text-xs font-medium text-slate-700">
        <span>{label}</span>
        <span>
          {clamped}
          {UI.common.percentUnit}
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
        className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
      >
        <div
          className="h-full rounded-full bg-blue-700 transition-all duration-200"
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}

export function TopSyncBar({ visible }: { visible: boolean }) {
  if (!visible) {
    return null;
  }
  return (
    <div
      role="status"
      aria-busy="true"
      className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700"
    >
      <span
        aria-hidden="true"
        className="h-3 w-3 animate-spin rounded-full border-2 border-blue-700 border-t-transparent"
      />
      <span>{UI.loading.syncing}</span>
    </div>
  );
}
