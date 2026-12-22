import ui from '../../constants/ui.json';

export function LoadingState() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={ui.loading.initialPage}
      className="mx-auto w-full max-w-7xl animate-pulse space-y-6 px-4 py-8 sm:px-6 lg:px-8"
    >
      <span className="sr-only">{ui.loading.initialPage}</span>
      <div className="h-8 w-64 rounded-lg bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="h-24 rounded-xl border border-slate-200 bg-slate-100" />
        <div className="h-24 rounded-xl border border-slate-200 bg-slate-100" />
        <div className="h-24 rounded-xl border border-slate-200 bg-slate-100" />
        <div className="h-24 rounded-xl border border-slate-200 bg-slate-100" />
      </div>
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6">
        <div className="h-5 w-48 rounded bg-slate-200" />
        <div className="h-10 w-full rounded-lg bg-slate-100" />
        <div className="h-10 w-full rounded-lg bg-slate-100" />
        <div className="h-10 w-full rounded-lg bg-slate-100" />
      </div>
    </div>
  );
}
