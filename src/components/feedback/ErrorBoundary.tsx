import { Component, type ErrorInfo, type ReactNode } from 'react';
import { UI } from '../../constants';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
  };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(_error: Error, _errorInfo: ErrorInfo): void {
    // Handled by fallback UI
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 p-8">
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm max-w-md w-full">
            <h1 className="text-lg font-semibold text-slate-900">
              {UI.errors.boundaryTitle}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {UI.errors.boundaryMessage}
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
