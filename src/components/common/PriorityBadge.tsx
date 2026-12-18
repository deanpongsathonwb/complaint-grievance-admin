import type { IconName } from '../../constants/icons';
import ui from '../../constants/ui.json';
import type { ComplaintPriority } from '../../types/common.types';
import { AppIcon } from './AppIcon';

const PRIORITY_STYLE_MAP: Record<ComplaintPriority, { classes: string; icon: IconName }> = {
  low: {
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    icon: 'chevronDown',
  },
  medium: {
    classes: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: 'info',
  },
  high: {
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: 'alertTriangle',
  },
  urgent: {
    classes: 'bg-red-50 text-red-700 border-red-200',
    icon: 'shieldAlert',
  },
};

interface PriorityBadgeProps {
  priority: ComplaintPriority;
}

export function PriorityBadge({ priority }: PriorityBadgeProps) {
  const config = PRIORITY_STYLE_MAP[priority] ?? PRIORITY_STYLE_MAP.medium;
  const label = ui.priorities[priority] ?? priority;

  return (
    <span
      className={`inline-flex cursor-default select-none items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${config.classes}`}
    >
      <AppIcon name={config.icon} className="h-3 w-3 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
