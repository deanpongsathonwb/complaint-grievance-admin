import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { AppIcon } from '../../components/common/AppIcon';
import { Alert } from '../../components/feedback/Alert';

export default function TrackComplaintPage() {
  const navigate = useNavigate();
  const complaints = useAppStore((s) => s.complaints);

  const [trackingNumber, setTrackingNumber] = useState('');
  const [verifyContact, setVerifyContact] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const normalized = trackingNumber.trim().toUpperCase();
    if (!normalized) {
      setError(ui.validation.required);
      return;
    }

    const found = complaints.find((c) => c.trackingNumber.toUpperCase() === normalized);
    if (!found) {
      setError(ui.trackPage.notFoundMessage);
      return;
    }

    if (!found.isAnonymous && verifyContact.trim()) {
      const contactInput = verifyContact.trim().toLowerCase();
      const phoneMatch = found.reporterPhone.toLowerCase() === contactInput;
      const emailMatch = found.reporterEmail.toLowerCase() === contactInput;
      if (!phoneMatch && !emailMatch) {
        setError(ui.trackPage.notFoundMessage);
        return;
      }
    }

    navigate(`/track/${encodeURIComponent(found.trackingNumber)}`);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-800">
            <AppIcon name="search" className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-slate-900">{ui.trackPage.title}</h1>
          <p className="mt-2 text-sm text-slate-600">{ui.trackPage.subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} autoComplete="off" className="mt-8 space-y-5">
          {error && <Alert variant="error">{error}</Alert>}

          <div>
            <label htmlFor="track-number" className="block text-sm font-medium text-slate-700">
              {ui.trackPage.trackingInputLabel}{' '}
              <span className="text-rose-600">{ui.common.labels.requiredMark}</span>
            </label>
            <input
              id="track-number"
              type="text"
              autoComplete="off"
              aria-invalid={Boolean(error)}
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              placeholder={ui.trackPage.trackingInputPlaceholder}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm uppercase focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label htmlFor="track-contact" className="block text-sm font-medium text-slate-700">
              {ui.trackPage.verifyContactLabel}
            </label>
            <input
              id="track-contact"
              type="text"
              autoComplete="off"
              value={verifyContact}
              onChange={(e) => setVerifyContact(e.target.value)}
              placeholder={ui.trackPage.verifyContactPlaceholder}
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-800 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-900"
          >
            <AppIcon name="search" className="h-4 w-4" />
            <span>{ui.trackPage.searchButton}</span>
          </button>
        </form>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-4 border-t border-slate-100 pt-5 text-xs font-medium text-blue-700">
          <Link to={ROUTES.PUBLIC.FAQ} className="hover:underline">
            {ui.publicNav.faq}
          </Link>
          <Link to={ROUTES.PUBLIC.CONTACT} className="hover:underline">
            {ui.publicNav.contact}
          </Link>
        </div>
      </div>
    </div>
  );
}
