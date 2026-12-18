import { Suspense } from 'react';
import { RouterProvider } from 'react-router-dom';
import { ErrorBoundary } from './components/feedback/ErrorBoundary';
import { LoadingState } from './components/feedback/LoadingState';
import { ToastContainer } from './components/feedback/Toast';
import { router } from './routes';

export function App() {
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
