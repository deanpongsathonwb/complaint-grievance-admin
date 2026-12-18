import ui from '../../constants/ui.json';
import { AppIcon } from '../common/AppIcon';

export function LoadingState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-500">
      <AppIcon name="refresh" className="h-8 w-8 animate-spin text-blue-600" />
      <p className="mt-3 text-sm font-medium">{ui.common.labels.loading}</p>
    </div>
  );
}
