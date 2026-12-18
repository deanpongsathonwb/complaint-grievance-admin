import { Component, type ErrorInfo, type ReactNode } from 'react';
import ui from '../../constants/ui.json';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error captured by boundary
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50 p-8 text-center">
          <h2 className="text-lg font-semibold text-rose-900">
            {ui.common.labels.errorTitle}
          </h2>
          <p className="mt-2 text-sm text-rose-700">
            {ui.common.labels.errorDescription}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="mt-4 rounded-lg bg-rose-700 px-4 py-2 text-sm font-medium text-white hover:bg-rose-800"
          >
            {ui.common.labels.retry}
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
