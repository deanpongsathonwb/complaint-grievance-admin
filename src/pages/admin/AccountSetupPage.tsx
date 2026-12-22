import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import ui from '../../constants/ui.json';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { UserRecord } from '../../types/common.types';
import { getLogoDataUri } from '../../utils/logo';
import { validatePasswordStrength } from '../../utils/passwordPolicy';
import { isSetupRequired, markSetupCompletedInWindow } from '../../utils/runtimeEnv';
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

export default function AccountSetupPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const loginWithServerResult = useAuthStore((s) => s.loginWithServerResult);
  const hydrateFromServer = useAppStore((s) => s.hydrateFromServer);
  const addToast = useUiStore((s) => s.addToast);

  const [recoveryToken, setRecoveryToken] = useState<string>(() => searchParams.get('token') || '');
  const [tokenStatus, setTokenStatus] = useState<'idle' | 'verifying' | 'valid' | 'invalid' | 'rate_limited'>(
    () => (searchParams.get('token') ? 'verifying' : 'idle')
  );
  const [recoveryUser, setRecoveryUser] = useState<{ username: string; fullName: string } | null>(null);

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const urlTok = searchParams.get('token');
    if (urlTok) {
      setRecoveryToken(urlTok);
      setTokenStatus('verifying');
      setSearchParams({}, { replace: true });
      clearGasHistoryHash();
      return;
    }

    if (!recoveryToken) {
      try {
        const g = (
          globalThis as {
            google?: {
              script?: {
                url?: {
                  getLocation?: (
                    cb: (loc: { parameter?: Record<string, string>; hash?: string }) => void
                  ) => void;
                };
              };
            };
          }
        ).google;
        g?.script?.url?.getLocation?.((loc) => {
          let tok = loc?.parameter?.token || '';
          if (!tok && loc?.hash && loc.hash.includes('token=')) {
            const q = loc.hash.split('?')[1] || '';
            tok = new URLSearchParams(q).get('token') || '';
          }
          if (tok) {
            setRecoveryToken(tok);
            setTokenStatus('verifying');
            clearGasHistoryHash();
          }
        });
      } catch {
        // Ignore outside GAS
      }
    }
  }, [searchParams, setSearchParams, recoveryToken]);

  useEffect(() => {
    if (!recoveryToken) return;
    let active = true;
    setTokenStatus('verifying');

    const g = (
      globalThis as {
        google?: {
          script?: {
            run?: {
              withSuccessHandler: (
                cb: (res: { ok?: boolean; reason?: string; username?: string; fullName?: string } | null) => void
              ) => {
                withFailureHandler: (cb: () => void) => {
                  verifyPrimaryRecoveryToken?: (tok: string) => void;
                };
              };
            };
          };
        };
      }
    ).google;

    const run = g?.script?.run;
    if (!run) {
      setTokenStatus('invalid');
      return;
    }

    run
      .withSuccessHandler((res) => {
        if (!active) return;
        if (res?.ok) {
          setRecoveryUser({ username: res.username || '', fullName: res.fullName || '' });
          setTokenStatus('valid');
        } else {
          setTokenStatus(res?.reason === 'rate_limited' ? 'rate_limited' : 'invalid');
        }
      })
      .withFailureHandler(() => {
        if (active) setTokenStatus('invalid');
      })
      .verifyPrimaryRecoveryToken?.(recoveryToken);

    return () => {
      active = false;
    };
  }, [recoveryToken]);

  useEffect(() => {
    return () => {
      clearGasHistoryHash();
    };
  }, []);

  const isRecoveryMode = Boolean(recoveryToken);

  if (!isRecoveryMode && !isSetupRequired()) {
    clearGasHistoryHash();
    return <Navigate to={isAuthenticated ? ROUTES.ADMIN.DASHBOARD : ROUTES.ADMIN.LOGIN} replace />;
  }

  const strength = validatePasswordStrength(password);

  const handleGoToLogin = () => {
    clearGasHistoryHash();
    navigate(ROUTES.ADMIN.LOGIN, { replace: true });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setError('');

    if (!isRecoveryMode && (!username.trim() || !email.trim() || !fullName.trim())) {
      setError(ui.validation.required);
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
                withSuccessHandler: (
                  cb: (
                    res: {
                      ok?: boolean;
                      reason?: string;
                      error?: string;
                      sessionId?: string;
                      user?: UserRecord;
                    } | null
                  ) => void
                ) => {
                  withFailureHandler: (cb: (err: unknown) => void) => {
                    completePrimarySetup?: (payload: {
                      username: string;
                      email: string;
                      fullName: string;
                      password: string;
                    }) => void;
                    completePrimaryRecoveryPassword?: (tok: string, pwd: string) => void;
                  };
                };
              };
            };
          };
        }
      ).google;

      if (!g?.script?.run) {
        setError('Setup endpoint unavailable outside GAS');
        return;
      }

      if (isRecoveryMode) {
        const res = await new Promise<{ ok?: boolean; reason?: string; error?: string } | null>(
          (resolve, reject) => {
            g.script!.run!
              .withSuccessHandler(resolve)
              .withFailureHandler(reject)
              .completePrimaryRecoveryPassword?.(recoveryToken, password);
          }
        );

        if (!res?.ok) {
          setError(
            res?.reason === 'rate_limited'
              ? ui.accountSecurity.tokenRateLimited
              : res?.reason === 'weak_password'
                ? ui.accountSetup.policyTitle
                : ui.authDelivery.invalidRecoveryToken
          );
          return;
        }

        clearGasHistoryHash();
        addToast(ui.authDelivery.tokenCompletedToast, 'success');
        navigate(ROUTES.ADMIN.LOGIN, { replace: true });
        return;
      }

      const res = await new Promise<{ ok?: boolean; error?: string; sessionId?: string; user?: UserRecord } | null>(
        (resolve, reject) => {
          g.script!.run!
            .withSuccessHandler(resolve)
            .withFailureHandler(reject)
            .completePrimarySetup?.({
              username: username.trim(),
              email: email.trim(),
              fullName: fullName.trim(),
              password,
            });
        }
      );

      if (!res?.ok || !res.user || !res.sessionId) {
        setError(res?.error || ui.common.labels.errorDescription);
        return;
      }

      markSetupCompletedInWindow();
      clearGasHistoryHash();
      hydrateFromServer({ users: [res.user] });
      loginWithServerResult(res.user, res.sessionId);
      addToast(ui.accountSetup.successToast, 'success');
      navigate(ROUTES.ADMIN.DASHBOARD, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : ui.common.labels.errorDescription);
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
          <h1 className="mt-3 text-xl font-bold text-slate-900">
            {isRecoveryMode ? ui.authDelivery.primaryRecoveryTitle : ui.accountSetup.title}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            {isRecoveryMode ? ui.authDelivery.primaryRecoverySubtitle : ui.accountSetup.subtitle}
          </p>
        </div>

        {isRecoveryMode && tokenStatus === 'verifying' ? (
          <div className="flex flex-col items-center gap-3 py-8 text-slate-600" role="status">
            <AppIcon name="refresh" className="h-6 w-6 animate-spin text-blue-700" />
            <p className="text-sm">{ui.authDelivery.verifyingRecoveryToken}</p>
          </div>
        ) : isRecoveryMode && (tokenStatus === 'invalid' || tokenStatus === 'rate_limited') ? (
          <div className="space-y-4">
            <Alert variant="error">
              {tokenStatus === 'rate_limited'
                ? ui.accountSecurity.tokenRateLimited
                : ui.authDelivery.invalidRecoveryToken}
            </Alert>
            <button
              type="button"
              onClick={handleGoToLogin}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900"
            >
              <AppIcon name="arrowLeft" className="h-4 w-4" />
              <span>{ui.authDelivery.backToLogin}</span>
            </button>
          </div>
        ) : (
          <>
            {error && (
              <div className="mb-4">
                <Alert variant="error">{error}</Alert>
              </div>
            )}

            {isRecoveryMode && recoveryUser && (
              <div className="mb-4 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">{recoveryUser.fullName}</p>
                <p className="text-slate-500">{recoveryUser.username}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {!isRecoveryMode && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-slate-800">
                      {ui.accountSetup.fullNameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-800">
                      {ui.accountSetup.usernameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-slate-800">
                      {ui.accountSetup.emailLabel}
                    </label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </>
              )}

          <div>
            <label className="block text-sm font-medium text-slate-800">
              {ui.accountSetup.passwordLabel}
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
              {ui.accountSetup.confirmPasswordLabel}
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
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-70"
          >
            <AppIcon
              name={isSubmitting ? 'refresh' : 'checkCircle'}
              className={`h-4 w-4 ${isSubmitting ? 'animate-spin' : ''}`}
            />
            <span>
              {isSubmitting
                ? ui.loading.submitting
                : isRecoveryMode
                  ? ui.accountSecurity.changePasswordButton
                  : ui.accountSetup.submitButton}
            </span>
          </button>
        </form>
          </>
        )}
      </div>
    </div>
  );
}
