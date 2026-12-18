import ui from '../../constants/ui.json';
import type { ComplaintHistoryRecord } from '../../types/common.types';
import { formatThaiDate, formatThaiDateTime } from '../../utils/date';
import { AppIcon } from './AppIcon';
import { StatusBadge } from './StatusBadge';

interface ProgressTimelineProps {
  items: ComplaintHistoryRecord[];
  showInternalFields?: boolean;
}

export function ProgressTimeline({ items, showInternalFields = false }: ProgressTimelineProps) {
  if (items.length === 0) {
    return (
      <p className="py-4 text-sm text-slate-500">{ui.trackPage.detail.noTimeline}</p>
    );
  }

  const sorted = [...items].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return (
    <ol className="relative space-y-6 border-s-2 border-slate-200 ps-6">
      {sorted.map((item) => (
        <li key={item.id} className="relative">
          <span className="absolute -start-[33px] top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-blue-600 bg-white text-blue-600">
            <AppIcon name="clock" className="h-3.5 w-3.5" />
          </span>
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {item.toStatus && <StatusBadge status={item.toStatus} />}
                {item.actorName && (
                  <span className="text-xs font-medium text-slate-700">{item.actorName}</span>
                )}
              </div>
              <time className="text-xs text-slate-500">
                {formatThaiDateTime(item.createdAt)}
              </time>
            </div>
            <p className="mt-2 text-sm text-slate-800">{item.detail}</p>
            {showInternalFields && (
              <div className="mt-3 space-y-1 border-t border-slate-100 pt-2 text-xs text-slate-600">
                {item.stepCompleted && (
                  <p>
                    <span className="font-medium text-slate-700">
                      {ui.complaintDetailPage.modals.stepCompletedLabel}:{' '}
                    </span>
                    {item.stepCompleted}
                  </p>
                )}
                {item.inspectionResult && (
                  <p>
                    <span className="font-medium text-slate-700">
                      {ui.complaintDetailPage.modals.inspectionResultLabel}:{' '}
                    </span>
                    {item.inspectionResult}
                  </p>
                )}
                {item.obstacles && (
                  <p>
                    <span className="font-medium text-slate-700">
                      {ui.complaintDetailPage.modals.obstaclesLabel}:{' '}
                    </span>
                    {item.obstacles}
                  </p>
                )}
                {item.nextStep && (
                  <p>
                    <span className="font-medium text-slate-700">
                      {ui.complaintDetailPage.modals.nextStepLabel}:{' '}
                    </span>
                    {item.nextStep}
                  </p>
                )}
                {item.nextScheduleDate && (
                  <p>
                    <span className="font-medium text-slate-700">
                      {ui.complaintDetailPage.modals.nextScheduleLabel}:{' '}
                    </span>
                    {formatThaiDate(item.nextScheduleDate)}
                  </p>
                )}
              </div>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
