import { Suspense, useEffect, useMemo, useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { ErrorBoundary } from '../components/feedback/ErrorBoundary';
import { LoadingState } from '../components/feedback/LoadingState';
import { ToastContainer } from '../components/feedback/Toast';
import { createAdminRouter } from '../routes/admin.routes';
import { useAppStore } from '../stores/app.store';
import { useAuthStore } from '../stores/auth.store';
import type { UserRecord } from '../types/common.types';
import { isGasEnvironment } from '../utils/runtimeEnv';

interface GasAdminRun {
  withSuccessHandler: (
    cb: (
      data:
        | (Record<string, unknown> & {
            unauthenticated?: boolean;
            users?: UserRecord[];
            activeSessionIds?: string[];
          })
        | null
    ) => void
  ) => GasAdminRun;
  withFailureHandler: (cb: () => void) => GasAdminRun;
  getSyncStatus?: (options?: { checkDrive?: boolean }) => void;
  getPublicBootstrapData?: () => void;
  getInitialData: (sessionId?: string | null) => void;
}

function hydrateFromGasServer(checkDrive = false): void {
  try {
    if (useAppStore.getState().isMutating) return;
    const g = (globalThis as { google?: { script?: { run?: GasAdminRun } } }).google;
    const run = g?.script?.run;
    if (!run || typeof run.getInitialData !== 'function') return;

    const sessionId = useAuthStore.getState().sessionId;
    if (!sessionId) {
      if (typeof run.getPublicBootstrapData === 'function') {
        run
          .withSuccessHandler((boot) => {
            if (!boot) return;
            useAppStore.getState().hydrateFromServer(boot);
          })
          .withFailureHandler(() => {})
          .getPublicBootstrapData?.();
      }
      return;
    }

    const fetchFull = () => {
      if (useAppStore.getState().isMutating) return;
      run
        .withSuccessHandler((data) => {
          if (!data || useAppStore.getState().isMutating) return;
          if (data.unauthenticated) {
            useAuthStore.getState().logout();
            return;
          }
          useAppStore.getState().hydrateFromServer(data);
          const liveUsers = Array.isArray(data.users) ? data.users : [];
          const activeSessionIds = Array.isArray(data.activeSessionIds) ? data.activeSessionIds : undefined;
          useAuthStore.getState().refreshUserFromStore(liveUsers, activeSessionIds);
        })
        .withFailureHandler(() => {
          // Keep current state on transient GAS error
        })
        .getInitialData(sessionId);
    };

    if (typeof run.getSyncStatus === 'function') {
      run
        .withSuccessHandler((statusRes) => {
          if (!statusRes || useAppStore.getState().isMutating) return;
          const status = statusRes as { ok?: boolean; revision?: number; fingerprint?: string };
          const state = useAppStore.getState();
          if (
            status.ok &&
            state.serverFingerprint &&
            status.fingerprint === state.serverFingerprint &&
            status.revision === state.serverRevision
          ) {
            return;
          }
          fetchFull();
        })
        .withFailureHandler(() => {
          fetchFull();
        })
        .getSyncStatus?.({ checkDrive });
    } else {
      fetchFull();
    }
  } catch {
    // Ignore outside GAS
  }
}

export function AdminApp() {
  const [routerReady, setRouterReady] = useState(() => !isGasEnvironment());

  useEffect(() => {
    let resolved = false;
    let fallbackTimer: number | undefined;

    const markReady = () => {
      if (resolved) return;
      resolved = true;
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
      setRouterReady(true);
    };

    if (isGasEnvironment()) {
      fallbackTimer = window.setTimeout(markReady, 400);
      try {
        const g = (
          globalThis as {
            google?: {
              script?: {
                url?: {
                  getLocation?: (
                    cb: (loc: { hash?: string; parameter?: Record<string, string> }) => void
                  ) => void;
                };
              };
            };
          }
        ).google;
        if (g?.script?.url?.getLocation) {
          g.script.url.getLocation((loc) => {
            const rawHash = String(loc?.hash || '').replace(/^#/, '').trim();
            if (rawHash) {
              const target = rawHash.startsWith('/') ? rawHash : `/${rawHash}`;
              window.location.hash = `#${target}`;
            }
            markReady();
          });
        } else {
          markReady();
        }
      } catch {
        markReady();
      }
    }

    hydrateFromGasServer(true);
    const handleFocus = () => {
      hydrateFromGasServer(true);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        hydrateFromGasServer(true);
      }
    };
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        hydrateFromGasServer(false);
      }
    }, 12000);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const router = useMemo(() => (routerReady ? createAdminRouter() : null), [routerReady]);

  if (!router) {
    return <LoadingState />;
  }

  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingState />}>
        <RouterProvider router={router} />
      </Suspense>
      <ToastContainer />
    </ErrorBoundary>
  );
}

export default AdminApp;
