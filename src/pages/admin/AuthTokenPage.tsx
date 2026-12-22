import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import ui from '../../constants/ui.json';
import { useUiStore } from '../../stores/ui.store';
import { getLogoDataUri } from '../../utils/logo';
import { validatePasswordStrength } from '../../utils/passwordPolicy';
import { AppIcon } from '../../components/common/AppIcon';
import { Alert } from '../../components/feedback/Alert';

function clearGasHistoryHash(): void {
  try {
    const g = (
      globalThis as {
        google?: {
          script?: {
            history?: {
              replace?: (state: unknown, params: Record<string, string>, hash: string) => void;
            };
          };
        };
      }
    ).google;
    g?.script?.history?.replace?.({}, {}, '');
  } catch {
    // Ignore outside GAS
  }
}

export default function AuthTokenPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const addToast = useUiStore((s) => s.addToast);

  const [token, setToken] = useState(() => searchParams.get('token') ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const urlTok = searchParams.get('token');
    if (urlTok) {
      setToken(urlTok);
      setSearchParams({}, { replace: true });
      clearGasHistoryHash();
    }
    return () => {
      clearGasHistoryHash();
    };
  }, [searchParams, setSearchParams]);

  const strength = validatePasswordStrength(password);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');

    if (!token) {
      setError(ui.authDelivery.invalidOrExpiredToken);
      return;
    }
    if (!strength.valid) {
      setError(ui.accountSetup.policyTitle);
      return;
    }
    if (password !== confirmPassword) {
      setError(ui.accountSetup.passwordMismatch);
      return;
    }

    setIsSubmitting(true);
    try {
      const g = (
        globalThis as {
          google?: {
            script?: {
              run?: {
                withSuccessHandler: (cb: (res: { ok?: boolean; error?: string } | null) => void) => {
                  withFailureHandler: (cb: () => void) => {
                    completeAuthTokenAction?: (t: string, p: string) => void;
                  };
                };
              };
            };
          };
        }
      ).google;
      const res = await new Promise<{ ok?: boolean; reason?: string; error?: string } | null>((resolve) => {
        g?.script?.run
          ?.withSuccessHandler(resolve)
          .withFailureHandler(() => resolve({ ok: false }))
          .completeAuthTokenAction?.(token, password);
      });

      if (!res?.ok) {
        setError(
          res?.reason === 'rate_limited'
            ? ui.accountSecurity.tokenRateLimited
            : ui.authDelivery.invalidOrExpiredToken
        );
        return;
      }

      addToast(ui.authDelivery.tokenCompletedToast, 'success');
      navigate(ROUTES.ADMIN.LOGIN, { replace: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 text-center">
          <img
            src={getLogoDataUri()}
            alt={ui.system.logoAlt}
            className="mx-auto h-12 w-12 rounded-xl shadow-xs"
          />
          <h1 className="mt-3 text-xl font-bold text-slate-900">{ui.authDelivery.tokenPageTitle}</h1>
          <p className="mt-1.5 text-xs text-slate-600">{ui.authDelivery.tokenPageSubtitle}</p>
        </div>

        {error && (
          <div className="mb-4">
            <Alert variant="error">{error}</Alert>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-800">
              {ui.accountSecurity.newPasswordLabel}
            </label>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
            <div className="mt-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              <p className="font-medium text-slate-700">{ui.accountSetup.policyTitle}</p>
              <ul className="mt-1 space-y-0.5">
                <li className={strength.checks.minLength ? 'text-emerald-700' : 'text-slate-500'}>
                  {strength.checks.minLength ? '✓ ' : '• '}
                  {ui.accountSetup.ruleMinLength}
                </li>
                <li className={strength.checks.hasUpper ? 'text-emerald-700' : 'text-slate-500'}>
                  {strength.checks.hasUpper ? '✓ ' : '• '}
                  {ui.accountSetup.ruleUpper}
                </li>
                <li className={strength.checks.hasLower ? 'text-emerald-700' : 'text-slate-500'}>
                  {strength.checks.hasLower ? '✓ ' : '• '}
                  {ui.accountSetup.ruleLower}
                </li>
                <li className={strength.checks.hasDigit ? 'text-emerald-700' : 'text-slate-500'}>
                  {strength.checks.hasDigit ? '✓ ' : '• '}
                  {ui.accountSetup.ruleDigit}
                </li>
              </ul>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-800">
              {ui.accountSecurity.confirmNewPasswordLabel}
            </label>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
          >
            <AppIcon
              name={isSubmitting ? 'refresh' : 'checkCircle'}
              className={`h-4 w-4 ${isSubmitting ? 'animate-spin' : ''}`}
            />
            <span>{isSubmitting ? ui.loading.saving : ui.accountSecurity.changePasswordButton}</span>
          </button>
        </form>

        <div className="mt-5 text-center">
          <Link to={ROUTES.ADMIN.LOGIN} className="text-xs font-medium text-blue-700 hover:underline">
            {ui.authDelivery.backToLogin}
          </Link>
        </div>
      </div>
    </div>
  );
}
