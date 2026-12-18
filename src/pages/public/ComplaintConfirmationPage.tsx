import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { useUiStore } from '../../stores/ui.store';
import { AppIcon } from '../../components/common/AppIcon';
import { EmptyState } from '../../components/feedback/EmptyState';

export default function ComplaintConfirmationPage() {
  const [searchParams] = useSearchParams();
  const lastSubmitted = useAppStore((s) => s.lastSubmittedTrackingNumber);
  const addToast = useUiStore((s) => s.addToast);
  const [copied, setCopied] = useState(false);

  const trackingNumber = searchParams.get('tracking') || lastSubmitted;

  if (!trackingNumber) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <EmptyState
          title={ui.confirmationPage.missingRecordTitle}
          description={ui.confirmationPage.missingRecordDescription}
          action={
            <Link
              to={ROUTES.PUBLIC.TRACK}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-4 py-2 text-sm font-medium text-white hover:bg-blue-900"
            >
              <AppIcon name="search" className="h-4 w-4" />
              <span>{ui.confirmationPage.trackNowButton}</span>
            </Link>
          }
        />
      </div>
    );
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(trackingNumber);
      setCopied(true);
      addToast(ui.confirmationPage.copiedToast, 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <AppIcon name="checkCircle" className="h-9 w-9" />
        </div>
        <h1 className="mt-5 text-2xl font-bold text-slate-900">{ui.confirmationPage.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{ui.confirmationPage.subtitle}</p>

        <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50 p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-800">
            {ui.confirmationPage.trackingNumberLabel}
          </p>
          <p className="mt-2 cursor-text select-all text-3xl font-bold tracking-wide text-blue-950">
            {trackingNumber}
          </p>
          <button
            type="button"
            onClick={handleCopy}
            className={`mt-4 inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-semibold ${
              copied
                ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                : 'border-blue-300 bg-white text-blue-800 hover:bg-blue-100'
            }`}
          >
            <AppIcon name={copied ? 'check' : 'clipboardCheck'} className="h-4 w-4" />
            <span>{copied ? ui.confirmationPage.copiedToast : ui.confirmationPage.copyTracking}</span>
          </button>
        </div>

        <p className="mt-4 text-xs text-slate-500">{ui.confirmationPage.notificationSentNote}</p>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link
            to={`/track/${encodeURIComponent(trackingNumber)}`}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-800 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-900"
          >
            <AppIcon name="search" className="h-4 w-4" />
            <span>{ui.confirmationPage.trackNowButton}</span>
          </Link>
          <Link
            to={ROUTES.PUBLIC.SUBMIT}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <span>{ui.confirmationPage.submitAnotherButton}</span>
          </Link>
          <Link
            to={ROUTES.PUBLIC.HOME}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <span>{ui.confirmationPage.backHomeButton}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
