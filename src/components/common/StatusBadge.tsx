import type { IconName } from '../../constants/icons';
import ui from '../../constants/ui.json';
import type { ComplaintStatus } from '../../types/common.types';
import { AppIcon } from './AppIcon';

const STATUS_STYLE_MAP: Record<ComplaintStatus, { classes: string; icon: IconName }> = {
  pending_intake: {
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: 'clock',
  },
  accepted: {
    classes: 'bg-sky-50 text-sky-800 border-sky-200',
    icon: 'checkCircle',
  },
  investigating: {
    classes: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    icon: 'search',
  },
  awaiting_info: {
    classes: 'bg-orange-50 text-orange-800 border-orange-200',
    icon: 'alertCircle',
  },
  in_progress: {
    classes: 'bg-blue-50 text-blue-800 border-blue-200',
    icon: 'refresh',
  },
  proposed_closure: {
    classes: 'bg-teal-50 text-teal-800 border-teal-200',
    icon: 'clipboardCheck',
  },
  completed: {
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    icon: 'check',
  },
  rejected: {
    classes: 'bg-rose-50 text-rose-800 border-rose-200',
    icon: 'xCircle',
  },
  closed: {
    classes: 'bg-slate-100 text-slate-700 border-slate-300',
    icon: 'archive',
  },
};

interface StatusBadgeProps {
  status: ComplaintStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_STYLE_MAP[status] ?? STATUS_STYLE_MAP.pending_intake;
  const label = ui.statuses[status]?.label ?? status;

  return (
    <span
      className={`inline-flex cursor-default select-none items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${config.classes}`}
    >
      <AppIcon name={config.icon} className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
