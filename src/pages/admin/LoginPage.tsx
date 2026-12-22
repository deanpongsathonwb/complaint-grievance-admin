import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type KeyboardEvent } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import ui from '../../constants/ui.json';
import { getLogoDataUri } from '../../utils/logo';
import { isGasEnvironment } from '../../utils/runtimeEnv';
import { useAppStore } from '../../stores/app.store';
import { useAuthStore } from '../../stores/auth.store';
import { useUiStore } from '../../stores/ui.store';
import type { UserRecord } from '../../types/common.types';
import { segmentThaiText } from '../../utils/textWrap';
import { loginSchema, type LoginFormValues } from '../../validations/schemas';
import { AppIcon } from '../../components/common/AppIcon';
import { Modal } from '../../components/dialogs/Modal';
import { Alert } from '../../components/feedback/Alert';

export default function LoginPage() {
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const loginWithServerResult = useAuthStore((s) => s.loginWithServerResult);
  const users = useAppStore((s) => s.users);
  const settings = useAppStore((s) => s.settings);

  const hydrateFromServer = useAppStore((s) => s.hydrateFromServer);
  const addToast = useUiStore((s) => s.addToast);
  const [authError, setAuthError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [isSendingReset, setIsSendingReset] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: '',
      password: '',
    },
  });

  const fetchLiveUsersFromGas = (sid: string): Promise<void> => {
    return new Promise((resolve) => {
      const g = (
        globalThis as {
          google?: {
            script?: {
              run?: {
                withSuccessHandler: (cb: (data: Record<string, unknown> | null) => void) => {
                  withFailureHandler: (cb: () => void) => {
                    getInitialData?: (sessionId: string) => void;
                  };
                };
              };
            };
          };
        }
      ).google;
      const run = g?.script?.run;
      if (!run) {
        resolve();
        return;
      }
      run
        .withSuccessHandler((data) => {
          if (data) {
            hydrateFromServer(data);
          }
          resolve();
        })
        .withFailureHandler(() => {
          resolve();
        })
        .getInitialData?.(sid);
    });
  };

  const authenticateOnGasServer = (
    identifier: string,
    password: string
  ): Promise<{
    ok: boolean;
    reason?: 'invalid_credentials' | 'inactive_account' | 'rate_limited';
    sessionId?: string;
    user?: UserRecord;
  }> => {
    return new Promise((resolve) => {
      const g = (
        globalThis as {
          google?: {
            script?: {
              run?: {
                withSuccessHandler: (
                  cb: (
                    res: {
                      ok?: boolean;
                      reason?: 'invalid_credentials' | 'inactive_account' | 'rate_limited';
                      sessionId?: string;
                      user?: UserRecord;
                    } | null
                  ) => void
                ) => {
                  withFailureHandler: (cb: () => void) => {
                    loginUserSession?: (id: string, pwd: string) => void;
                  };
                };
              };
            };
          };
        }
      ).google;
      const run = g?.script?.run;
      if (!run) {
        resolve({ ok: false, reason: 'invalid_credentials' });
        return;
      }
      run
        .withSuccessHandler((res) => {
          if (res?.ok && res.user && res.sessionId) {
            resolve({ ok: true, sessionId: res.sessionId, user: res.user });
          } else {
            resolve({ ok: false, reason: res?.reason || 'invalid_credentials' });
          }
        })
        .withFailureHandler(() => {
          resolve({ ok: false, reason: 'invalid_credentials' });
        })
        .loginUserSession?.(identifier, password);
    });
  };

  const onSubmit = async (values: LoginFormValues) => {
    if (isLoggingIn) return;
    setIsLoggingIn(true);
    setAuthError('');
    try {
      if (isGasEnvironment()) {
        const serverAuth = await authenticateOnGasServer(values.identifier, values.password);
        if (!serverAuth.ok || !serverAuth.user || !serverAuth.sessionId) {
          setAuthError(
            serverAuth.reason === 'rate_limited'
              ? ui.accountSecurity.loginRateLimited
              : serverAuth.reason === 'inactive_account'
                ? ui.loginPage.inactiveAccount
                : ui.loginPage.invalidCredentials
          );
          return;
        }
        loginWithServerResult(serverAuth.user, serverAuth.sessionId);
        await fetchLiveUsersFromGas(serverAuth.sessionId);
        navigate(ROUTES.ADMIN.DASHBOARD, { replace: true });
        return;
      }

      const result = login(values.identifier, values.password, users);
      if (!result.ok) {
        setAuthError(
          result.reason === 'inactive_account'
            ? ui.loginPage.inactiveAccount
            : ui.loginPage.invalidCredentials
        );
        return;
      }
      navigate(ROUTES.ADMIN.DASHBOARD, { replace: true });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleTriggerLogin = () => {
    void handleSubmit(onSubmit)();
  };

  const handleContainerKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'BUTTON') {
      e.preventDefault();
      handleTriggerLogin();
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-100 px-4 py-10">
      {/* Brand Header */}
      <div className="mb-6 w-full max-w-md text-center">
        <img
          src={getLogoDataUri()}
          alt={ui.system.logoAlt}
          className="mx-auto h-14 w-14 rounded-xl shadow-xs"
        />
        <p className="mt-3 text-balance text-base font-bold leading-snug text-blue-950">
          {segmentThaiText(ui.system.name)}
        </p>
        <p className="mt-1 text-xs leading-snug text-slate-600">
          {segmentThaiText(settings.systemOwner)}
        </p>
      </div>

      {/* Login Form Card */}
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div>
          <h1 className="text-balance text-xl font-bold leading-snug text-slate-900">
            {segmentThaiText(ui.loginPage.title)}
          </h1>
          <p className="mt-1.5 text-sm leading-snug text-slate-600">
            {segmentThaiText(ui.loginPage.subtitle)}
          </p>
        </div>

        <div onKeyDown={handleContainerKeyDown} className="mt-6 space-y-5">
          {authError && <Alert variant="error">{authError}</Alert>}

          <div>
            <label htmlFor="login-identifier" className="block text-sm font-medium text-slate-700">
              {ui.loginPage.usernameLabel}
            </label>
            <input
              id="login-identifier"
              type="text"
              autoComplete="off"
              aria-invalid={Boolean(errors.identifier)}
              aria-describedby={errors.identifier ? 'login-identifier-error' : undefined}
              {...register('identifier')}
              placeholder={ui.loginPage.usernamePlaceholder}
              className={`mt-1.5 w-full rounded-lg border px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 ${
                errors.identifier
                  ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-500/20'
                  : 'border-slate-300 focus:border-blue-600 focus:ring-blue-600/20'
              }`}
            />
            {errors.identifier && (
              <p id="login-identifier-error" className="mt-1 text-xs text-rose-600">
                {errors.identifier.message}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
              {ui.loginPage.passwordLabel}
            </label>
            <div className="relative mt-1.5">
              <input
                id="login-password"
                type="text"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'login-password-error' : undefined}
                {...register('password')}
                placeholder={ui.loginPage.passwordPlaceholder}
                className={`w-full rounded-lg border py-2.5 pl-3.5 pr-10 text-sm focus:outline-none focus:ring-2 ${
                  showPassword ? '' : 'masked-password-input'
                } ${
                  errors.password
                    ? 'border-rose-500 focus:border-rose-600 focus:ring-rose-500/20'
                    : 'border-slate-300 focus:border-blue-600 focus:ring-blue-600/20'
                }`}
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword ? ui.loginPage.hidePasswordLabel : ui.loginPage.showPasswordLabel
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-600"
              >
                <AppIcon name={showPassword ? 'eyeOff' : 'eye'} className="h-4 w-4" />
              </button>
            </div>
            {errors.password && (
              <p id="login-password-error" className="mt-1 text-xs text-rose-600">
                {errors.password.message}
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={isLoggingIn}
            aria-busy={isLoggingIn}
            onClick={handleTriggerLogin}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-70"
          >
            <AppIcon
              name={isLoggingIn ? 'refresh' : 'login'}
              className={`h-4 w-4 ${isLoggingIn ? 'animate-spin' : ''}`}
            />
            <span>{isLoggingIn ? ui.loading.authenticating : ui.loginPage.submitButton}</span>
          </button>

          <div className="text-right">
            <button
              type="button"
              onClick={() => setForgotOpen(true)}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              {ui.authDelivery.forgotPasswordLink}
            </button>
          </div>
        </div>

        <Modal
          isOpen={forgotOpen}
          maxWidthClass="max-w-md"
          onClose={() => { if (!isSendingReset) setForgotOpen(false); }}
        >
          <h3 className="text-base font-bold text-slate-900">{ui.authDelivery.forgotPasswordTitle}</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{ui.authDelivery.forgotPasswordDesc}</p>
          <div className="mt-4">
            <label className="block text-xs font-medium text-slate-700">
              {ui.loginPage.usernameLabel}
            </label>
            <input
              type="text"
              value={forgotIdentifier}
              onChange={(e) => setForgotIdentifier(e.target.value)}
              placeholder={ui.loginPage.usernamePlaceholder}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              disabled={isSendingReset}
              onClick={() => setForgotOpen(false)}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {ui.common.actions.cancel}
            </button>
            <button
              type="button"
              disabled={isSendingReset || !forgotIdentifier.trim()}
              onClick={async () => {
                setIsSendingReset(true);
                try {
                  if (isGasEnvironment()) {
                    const g = (
                      globalThis as {
                        google?: {
                          script?: {
                            run?: {
                              withSuccessHandler: (cb: (res?: { ok?: boolean; reason?: string } | null) => void) => {
                                withFailureHandler: (cb: () => void) => {
                                  requestPasswordReset?: (id: string) => void;
                                };
                              };
                            };
                          };
                        };
                      }
                    ).google;
                    const res = await new Promise<{ ok?: boolean; reason?: string } | null>((resolve) => {
                      g?.script?.run
                        ?.withSuccessHandler((r) => resolve(r ?? null))
                        .withFailureHandler(() => resolve(null))
                        .requestPasswordReset?.(forgotIdentifier.trim());
                    });
                    if (res?.reason === 'rate_limited') {
                      addToast(ui.accountSecurity.resetRateLimited, 'error');
                      return;
                    }
                  }
                  addToast(ui.authDelivery.forgotPasswordSuccess, 'success');
                  setForgotOpen(false);
                  setForgotIdentifier('');
                } finally {
                  setIsSendingReset(false);
                }
              }}
              className="rounded-lg bg-blue-800 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-900 disabled:opacity-60"
            >
              {isSendingReset ? ui.loading.submitting : ui.authDelivery.forgotPasswordSubmit}
            </button>
          </div>
        </Modal>

        {!isGasEnvironment() && (
          <div className="mt-6 border-t border-slate-100 pt-5 text-center">
            <Link
              to={ROUTES.PUBLIC.HOME}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-800"
            >
              <AppIcon name="arrowLeft" className="h-3.5 w-3.5" />
              <span>{ui.loginPage.backToPublic}</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
