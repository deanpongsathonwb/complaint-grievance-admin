import type { ReactNode } from 'react';
import { cn } from '../../utils/cn';

type AlertTone = 'info' | 'warning' | 'danger' | 'success';

interface AlertProps {
  tone?: AlertTone;
  children: ReactNode;
  className?: string;
}

const toneClasses: Record<AlertTone, string> = {
  info: 'bg-blue-50 border-blue-200 text-blue-800',
  warning: 'bg-amber-50 border-amber-200 text-amber-800',
  danger: 'bg-red-50 border-red-200 text-red-800',
  success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
};

export function Alert({ tone = 'info', children, className }: AlertProps) {
  return (
    <div
      role="alert"
      className={cn(
        'rounded-lg border px-4 py-3 text-sm font-medium',
        toneClasses[tone],
        className
      )}
    >
      {children}
    </div>
  );
}
