import { Suspense, useEffect } from 'react';
import { RouterProvider } from 'react-router-dom';
import { ErrorBoundary } from './components/feedback/ErrorBoundary';
import { LoadingState } from './components/feedback/LoadingState';
import { ToastContainer } from './components/feedback/Toast';
import { router } from './routes';
import { useAppStore } from './stores/app.store';
import { useAuthStore } from './stores/auth.store';
import type { UserRecord } from './types/common.types';

interface GasInitialRun {
  withSuccessHandler: (
    cb: (data: (Record<string, unknown> & { users?: UserRecord[]; activeSessionIds?: string[] }) | null) => void
  ) => GasInitialRun;
  withFailureHandler: (cb: () => void) => GasInitialRun;
  getSyncStatus?: (options?: { checkDrive?: boolean }) => void;
  getInitialData: () => void;
}

function hydrateFromGasServer(checkDrive = false): void {
  try {
    if (useAppStore.getState().isMutating) return;
    const g = (globalThis as { google?: { script?: { run?: GasInitialRun } } }).google;
    const run = g?.script?.run;
    if (!run || typeof run.getInitialData !== 'function') return;

    const fetchFull = () => {
      if (useAppStore.getState().isMutating) return;
      run
        .withSuccessHandler((data) => {
          if (!data || useAppStore.getState().isMutating) return;
          useAppStore.getState().hydrateFromServer(data);
          const liveUsers = Array.isArray(data.users) ? data.users : [];
          const activeSessionIds = Array.isArray(data.activeSessionIds) ? data.activeSessionIds : undefined;
          useAuthStore.getState().refreshUserFromStore(liveUsers, activeSessionIds);
        })
        .withFailureHandler(() => {
          // Keep existing local/seed state on transient GAS error
        })
        .getInitialData();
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
    // Ignore outside GAS environment
  }
}

export function App() {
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
        <RouterProvider router={router} />
      </Suspense>
      <ToastContainer />
    </ErrorBoundary>
  );
}

export default App;
