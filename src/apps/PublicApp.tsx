import { Suspense, useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { ErrorBoundary } from '../components/feedback/ErrorBoundary';
import { LoadingState } from '../components/feedback/LoadingState';
import { ToastContainer } from '../components/feedback/Toast';
import { createPublicRouter } from '../routes/public.routes';
import { useAppStore } from '../stores/app.store';

const publicRouter = createPublicRouter();

interface GasPublicRun {
  withSuccessHandler: (cb: (data: Record<string, unknown> | null) => void) => GasPublicRun;
  withFailureHandler: (cb: () => void) => GasPublicRun;
  getSyncStatus?: (options?: { checkDrive?: boolean }) => void;
  getPublicInitialData: () => void;
}

function hydrateFromGasServer(checkDrive = false): void {
  try {
    if (useAppStore.getState().isMutating) return;
    const g = (globalThis as { google?: { script?: { run?: GasPublicRun } } }).google;
    const run = g?.script?.run;
    if (!run || typeof run.getPublicInitialData !== 'function') return;

    const fetchFull = () => {
      if (useAppStore.getState().isMutating) return;
      run
        .withSuccessHandler((data) => {
          if (!data || useAppStore.getState().isMutating) return;
          useAppStore.getState().hydrateFromServer(data);
        })
        .withFailureHandler(() => {
          // Keep current state on transient GAS error
        })
        .getPublicInitialData();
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

export function PublicApp() {
  useEffect(() => {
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
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return (
    <ErrorBoundary>
      <Suspense fallback={<LoadingState />}>
        <RouterProvider router={publicRouter} />
      </Suspense>
      <ToastContainer />
    </ErrorBoundary>
  );
}

export default PublicApp;
