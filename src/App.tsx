import { useEffect } from 'react';
import { RouterProvider } from 'react-router';
import { ErrorBoundary } from './components/feedback/ErrorBoundary';
import { ToastContainer } from './components/feedback/Toast';
import { appRouter } from './routes';
import { useAppStore } from './stores/app.store';
import { useAuthStore } from './stores/auth.store';

export function App() {
  const hydrateFromServer = useAppStore((state) => state.hydrateFromServer);
  const validateCurrentSession = useAuthStore(
    (state) => state.validateCurrentSession
  );

  useEffect(() => {
    const syncData = async () => {
      await hydrateFromServer();
      await validateCurrentSession();
    };

    void syncData();

    const handleFocus = () => {
      void syncData();
    };

    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
    };
  }, [hydrateFromServer, validateCurrentSession]);

  return (
    <ErrorBoundary>
      <RouterProvider router={appRouter} />
      <ToastContainer />
    </ErrorBoundary>
  );
}

export default App;
