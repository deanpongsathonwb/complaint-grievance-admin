import type { ReactNode } from 'react';
import type { IconName } from '../../constants/icons';
import { AppIcon } from '../common/AppIcon';

type AlertVariant = 'info' | 'success' | 'warning' | 'error';

const ALERT_STYLES: Record<AlertVariant, { wrapper: string; icon: IconName }> = {
  info: {
    wrapper: 'border-blue-200 bg-blue-50 text-blue-900',
    icon: 'info',
  },
  success: {
    wrapper: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    icon: 'checkCircle',
  },
  warning: {
    wrapper: 'border-amber-200 bg-amber-50 text-amber-900',
    icon: 'alertTriangle',
  },
  error: {
    wrapper: 'border-rose-200 bg-rose-50 text-rose-900',
    icon: 'alertCircle',
  },
};

interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: ReactNode;
  className?: string;
}

export function Alert({ variant = 'info', title, children, className = '' }: AlertProps) {
  const style = ALERT_STYLES[variant];
  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-lg border p-4 text-sm ${style.wrapper} ${className}`}
    >
      <AppIcon name={style.icon} className="mt-0.5 h-5 w-5 shrink-0" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        <div className={title ? 'mt-1' : ''}>{children}</div>
      </div>
    </div>
  );
}
